"""the verification email says when an account that stays unverified is deleted"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest
from allauth.account.models import EmailAddress
from allauth.socialaccount.models import SocialAccount
from django.core import mail
from django.core.mail import EmailMultiAlternatives
from django.core.management import call_command
from django.test import Client
from django.urls import get_resolver
from freezegun import freeze_time

from apps.authentication.tests.fixtures import get_resend_token_from_login
from apps.core.tests.test_helpers import create_user, json_post
from apps.users.models import User
from apps.users.unverified_accounts import FIRST_SAID

if TYPE_CHECKING:
    from django.contrib.auth.models import AbstractUser

pytestmark = pytest.mark.django_db
PASSWORD = "a-new-phrase-77"
JOINED = datetime(2027, 3, 1, 9, tzinfo=UTC)
# 14 days after joining, and before that day's nightly job
SAID = "We'll delete the account on March 15, 2027 if its email address is still unverified."


@pytest.fixture(autouse=True)
def loaded_api() -> None:
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve("/api/register/")


def add_account(joined: datetime) -> AbstractUser:
    account = create_user(
        email_verified=False, username="newcomer", email="newcomer@example.com", password=PASSWORD
    )
    account.date_joined = joined
    account.save()
    EmailAddress.objects.create(user=account, email=account.email, primary=True, verified=False)
    return account


def sent_texts() -> list[str]:
    """the one email's plain text and its HTML, each with its line breaks as spaces"""
    [message] = mail.outbox
    assert isinstance(message, EmailMultiAlternatives)
    [(html, _)] = message.alternatives
    return [" ".join(str(text).split()) for text in (message.body, html)]


def ask_again(at: datetime) -> list[str]:
    """sign in as an unverified visitor does, ask for another email and return its texts"""
    client = Client()
    with freeze_time(at):
        token = get_resend_token_from_login(client, "newcomer", PASSWORD)
        asked = json_post(client, "/api/resend-verification/", {"resend_token": token})
    assert asked.status_code == HTTPStatus.OK
    return sent_texts()


def test_the_sign_up_email_gives_the_day() -> None:
    details: dict[str, object] = {
        "username": "newcomer",
        "email": "newcomer@example.com",
        "password": PASSWORD,
    }
    with freeze_time(JOINED):
        assert json_post(Client(), "/api/register/", details).status_code == HTTPStatus.CREATED
    for text in sent_texts():
        assert SAID in text


def test_one_sent_again_on_the_last_day_gives_the_same_day() -> None:
    add_account(JOINED)
    for text in ask_again(JOINED + timedelta(days=13)):
        assert SAID in text


def test_an_account_made_after_the_nightly_job_goes_on_the_next_day() -> None:
    add_account(JOINED.replace(hour=11))
    for text in ask_again(JOINED + timedelta(days=1)):
        assert "on March 16, 2027 if" in text


def test_an_account_that_a_late_job_can_still_delete_today_is_given_today() -> None:
    account = add_account(JOINED)
    # the job was due a minute ago, and hasn't come to this account yet
    for text in ask_again(datetime(2027, 3, 15, 10, 31, tzinfo=UTC)):
        assert SAID in text
    with freeze_time(datetime(2027, 3, 15, 10, 32, tzinfo=UTC)):
        call_command("delete_unverified_accounts")
    assert not User.objects.filter(pk=account.pk).exists()


def test_an_account_that_a_failed_job_left_is_given_the_day_it_asks() -> None:
    add_account(JOINED)
    for text in ask_again(datetime(2027, 3, 20, 12, tzinfo=UTC)):
        assert "on March 20, 2027 if" in text


def test_an_account_from_before_the_policy_said_so_is_given_its_later_day() -> None:
    add_account(FIRST_SAID - timedelta(days=60))
    day = FIRST_SAID + timedelta(days=14)
    for text in ask_again(FIRST_SAID + timedelta(days=1)):
        assert f"on {day:%B} {day.day}, {day.year} if" in text


def test_an_account_that_would_stay_is_given_no_day() -> None:
    account = add_account(JOINED)
    SocialAccount.objects.create(user=account, provider="google", uid="google-person")
    for text in ask_again(JOINED + timedelta(days=1)):
        assert "Welcome to CineXplorer!" in text
        assert "delete the account" not in text
