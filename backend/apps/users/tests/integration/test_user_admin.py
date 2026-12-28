"""the admin's user list tells demos from people's accounts"""

from __future__ import annotations

import re
from datetime import UTC, datetime
from http import HTTPStatus

import pytest
from django.test import Client
from django.urls import reverse

from apps.core.tests.test_helpers import create_user
from apps.users.models import User

pytestmark = pytest.mark.django_db

USER_LIST = reverse("admin:users_user_changelist")


@pytest.fixture
def operator_client() -> Client:
    operator = create_user(username="operator", password="testpass123")
    operator.is_staff = True
    operator.is_superuser = True
    operator.save()
    client = Client()
    assert client.login(username="operator", password="testpass123")
    return client


def test_the_list_shows_which_accounts_are_demos_and_when_each_was_made(
    operator_client: Client,
) -> None:
    made = datetime(2026, 12, 25, 9, 41, tzinfo=UTC)
    User.objects.create(username="demo-1f", is_demo=True, date_joined=made)

    page = operator_client.get(USER_LIST, {"username": "demo-1f"})

    assert page.status_code == HTTPStatus.OK
    row = page.content.decode().split("<tbody>")[1].split("</tbody>")[0]
    assert row.count("<tr>") == 1
    assert 'class="field-is_demo"><img src="/static/admin/img/icon-yes.svg" alt="True">' in row
    assert "Dec. 25, 2026, 9:41 a.m." in row


@pytest.mark.parametrize(
    ("choice", "listed"),
    [("0", ["demo-by-name", "operator", "someone"]), ("1", ["demo-1f"])],
)
def test_the_filter_separates_demos_from_other_accounts(
    operator_client: Client, choice: str, listed: list[str]
) -> None:
    create_user(username="someone")
    create_user(username="demo-by-name")
    User.objects.create(username="demo-1f", is_demo=True)

    everyone = operator_client.get(USER_LIST)
    assert f'href="?is_demo__exact={choice}"' in everyone.content.decode()
    page = operator_client.get(USER_LIST, {"is_demo__exact": choice})

    names = re.findall(r'class="field-username"><a [^>]*>([^<]+)</a>', page.content.decode())
    assert sorted(names) == listed
