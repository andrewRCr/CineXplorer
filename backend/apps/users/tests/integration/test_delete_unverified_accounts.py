"""an account whose email address is never verified goes after 14 days, and no other does"""

from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from http import HTTPStatus
from io import StringIO
from typing import TYPE_CHECKING

import pytest
from allauth.account.models import EmailAddress
from allauth.socialaccount.models import SocialAccount
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import close_old_connections, connection, transaction
from django.test import Client
from django.urls import get_resolver
from freezegun import freeze_time

from apps.core.tests.test_helpers import json_post
from apps.demo.tests.integration.test_delete_demos import wait_for_blocked
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users import unverified_accounts
from apps.users.models import User
from apps.users.unverified_accounts import FIRST_SAID

if TYPE_CHECKING:
    from collections.abc import Callable

JOINED = datetime(2027, 3, 1, 9, tzinfo=UTC)
DUE = datetime(2027, 3, 15, 10, 30, tzinfo=UTC)
A_SECOND = timedelta(seconds=1)


@pytest.fixture(autouse=True)
def loaded_api() -> None:
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve("/api/register/")


def delete_unverified_accounts() -> str:
    output = StringIO()
    call_command("delete_unverified_accounts", stdout=output, stderr=output)
    return output.getvalue()


def add_account(name: str, pk: int | None = None, joined: datetime = JOINED) -> User:
    account = User(pk=pk, username=name, email=f"{name}@example.com", date_joined=joined)
    account.save()
    EmailAddress.objects.create(user=account, email=account.email, primary=True, verified=False)
    return account


def names() -> set[str]:
    return set(User.objects.values_list("username", flat=True))


@pytest.mark.django_db
def test_a_new_account_goes_after_14_days_and_frees_its_name_and_address() -> None:
    client = Client()
    details: dict[str, object] = {
        "username": "newcomer",
        "email": "newcomer@example.com",
        "password": "a-new-phrase-77",
    }
    with freeze_time(JOINED):
        assert json_post(client, "/api/register/", details).status_code == HTTPStatus.CREATED

    with freeze_time(DUE - A_SECOND):
        assert "Never-verified accounts deleted: 0" in delete_unverified_accounts()
        assert json_post(client, "/api/register/", details).status_code == HTTPStatus.CONFLICT

    with freeze_time(DUE):
        assert "Never-verified accounts deleted: 1" in delete_unverified_accounts()
        assert not EmailAddress.objects.exists()
        assert json_post(client, "/api/register/", details).status_code == HTTPStatus.CREATED


@pytest.mark.django_db
def test_an_account_from_before_the_policy_said_so_has_14_days_from_that_day() -> None:
    add_account("early", joined=FIRST_SAID - timedelta(days=60))
    run = (FIRST_SAID + timedelta(days=14)).replace(hour=10, minute=30)
    with freeze_time(run - A_SECOND):
        assert "Never-verified accounts deleted: 0" in delete_unverified_accounts()
    with freeze_time(run):
        assert "Never-verified accounts deleted: 1" in delete_unverified_accounts()


@pytest.mark.django_db
def test_a_run_by_hand_deletes_no_account_before_the_day_its_owner_was_told() -> None:
    # 14 days are up at 11:00 on the 15th, after that day's nightly job
    add_account("told-the-16th", joined=JOINED.replace(hour=11))
    with freeze_time(datetime(2027, 3, 15, 12, tzinfo=UTC)):
        assert "Never-verified accounts deleted: 0" in delete_unverified_accounts()
    with freeze_time(datetime(2027, 3, 16, 10, 30, tzinfo=UTC)):
        assert "Never-verified accounts deleted: 1" in delete_unverified_accounts()


def verify(account: User) -> None:
    EmailAddress.objects.filter(user=account).update(verified=True)


def verify_another_address(account: User) -> None:
    EmailAddress.objects.create(user=account, email="second@example.com", verified=True)


def link_google(account: User) -> None:
    SocialAccount.objects.create(user=account, provider="google", uid="google-person")


def save_a_film(account: User) -> None:
    create_user_movie_data(account, create_movie(550), user_watched=True)


def make_staff(account: User) -> None:
    User.objects.filter(pk=account.pk).update(is_staff=True)


def make_superuser(account: User) -> None:
    User.objects.filter(pk=account.pk).update(is_superuser=True)


def make_demo(account: User) -> None:
    User.objects.filter(pk=account.pk).update(is_demo=True, email="")


def drop_its_address(account: User) -> None:
    EmailAddress.objects.filter(user=account).delete()


@pytest.mark.django_db
@pytest.mark.parametrize(
    "change",
    [
        verify,
        verify_another_address,
        link_google,
        save_a_film,
        make_staff,
        make_superuser,
        make_demo,
        drop_its_address,
    ],
)
def test_an_account_that_differs_in_one_way_stays(change: Callable[[User], None]) -> None:
    add_account("unverified")
    change(add_account("other"))
    with freeze_time(DUE):
        assert "Never-verified accounts deleted: 1" in delete_unverified_accounts()
    assert names() == {"other"}


@pytest.mark.django_db
def test_an_account_that_cannot_be_deleted_is_counted_and_never_named(
    caplog: pytest.LogCaptureFixture,
) -> None:
    add_account("first")
    stuck = add_account("stuck", pk=987654321)
    add_account("last", pk=stuck.pk + 1)
    with connection.cursor() as cursor:
        cursor.execute("CREATE TABLE holds_a_user (user_id bigint REFERENCES users_user (id))")
        cursor.execute("INSERT INTO holds_a_user VALUES (%s)", [stuck.pk])
    output = StringIO()

    with caplog.at_level(logging.DEBUG), freeze_time(DUE), pytest.raises(CommandError) as failure:
        call_command("delete_unverified_accounts", stdout=output, stderr=output)

    assert names() == {"stuck"}
    assert EmailAddress.objects.get().user_id == stuck.pk
    assert "Never-verified accounts deleted: 2" in output.getvalue()
    assert str(failure.value) == "Never-verified accounts not deleted: 1 (IntegrityError)"
    said = output.getvalue() + str(failure.value) + caplog.text
    assert str(stuck.pk) not in said
    assert "stuck" not in said


@pytest.mark.django_db(transaction=True)
def test_an_address_being_verified_as_the_job_runs_keeps_its_account(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # the clock can't be frozen here, since the test waits on it
    monkeypatch.setattr(unverified_accounts, "FIRST_SAID", datetime(2026, 1, 1, tzinfo=UTC))
    account = add_account("just-in-time", joined=datetime(2026, 1, 1, tzinfo=UTC))

    def delete_in_a_thread() -> str:
        close_old_connections()
        try:
            return delete_unverified_accounts()
        finally:
            connection.close()

    with ThreadPoolExecutor(max_workers=1) as pool:
        with transaction.atomic():
            verify(account)
            deletion = pool.submit(delete_in_a_thread)
            wait_for_blocked(1)
        assert "Never-verified accounts deleted: 0" in deletion.result(timeout=20)
    assert names() == {"just-in-time"}
