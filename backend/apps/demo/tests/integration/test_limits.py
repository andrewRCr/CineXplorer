"""a refused start makes nothing and leaves the browser's sign-in as it was"""

from __future__ import annotations

from datetime import UTC, datetime
from http import HTTPStatus

import pytest
from django.test import Client, override_settings

from apps.core.tests.test_helpers import create_user, login_and_get_tokens
from apps.demo.tests.expected_sample import PAST_LIVES
from apps.demo.tests.test_helpers import start_demo, store_cards
from apps.users.models import User

pytestmark = pytest.mark.django_db

BUSY = {"detail": "The demo is busy. Try again later."}


def store_demos(count: int) -> None:
    """demos that ended long ago, waiting for the nightly job"""
    ended = datetime(2026, 1, 1, tzinfo=UTC)
    User.objects.bulk_create(
        User(username=f"demo-{number}", is_demo=True, date_joined=ended) for number in range(count)
    )


def assert_refused_start_changes_nothing(status: HTTPStatus, body: dict[str, str]) -> None:
    client = Client()
    someone = create_user(username="someone", password="testpass123")
    access, _ = login_and_get_tokens(client, someone.username, "testpass123")
    accounts = User.objects.count()

    refused = start_demo(client)

    assert refused.status_code == status
    assert refused.json() == body
    assert "refresh_token" not in refused.cookies
    assert User.objects.count() == accounts
    profile = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access}")
    assert profile.status_code == HTTPStatus.OK
    renewed = client.post("/api/auth/refresh", content_type="application/json")
    assert renewed.status_code == HTTPStatus.OK


@pytest.mark.parametrize("limit", [0, 3])
def test_a_start_is_refused_once_the_site_holds_its_limit_of_demos(limit: int) -> None:
    store_cards()
    store_demos(limit)
    with override_settings(DEMO_LIMIT=limit):
        assert_refused_start_changes_nothing(HTTPStatus.TOO_MANY_REQUESTS, BUSY)


def test_only_demos_count_towards_the_limit() -> None:
    store_cards()
    store_demos(2)
    for number in range(3):
        create_user(username=f"demo-by-name-{number}")
    with override_settings(DEMO_LIMIT=3):
        assert start_demo(Client()).status_code == HTTPStatus.OK
        assert start_demo(Client()).status_code == HTTPStatus.TOO_MANY_REQUESTS


def test_a_start_is_refused_without_a_next_up_card() -> None:
    store_cards(PAST_LIVES)
    assert_refused_start_changes_nothing(
        HTTPStatus.SERVICE_UNAVAILABLE, {"detail": "The demo isn't ready. Try again later."}
    )
