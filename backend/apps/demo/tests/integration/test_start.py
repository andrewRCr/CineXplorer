"""a start makes a filled demo, signs its visitor in and ends the browser's other sign-in"""

from __future__ import annotations

import re
from datetime import date, timedelta
from http import HTTPStatus
from io import StringIO
from typing import TYPE_CHECKING, cast
from unittest import TestCase

import jwt
import pytest
from allauth.account.models import EmailAddress
from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.sessions.models import Session
from django.core.management import call_command
from django.test import Client, override_settings
from django.urls import get_resolver
from freezegun import freeze_time
from ninja_jwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from apps.authentication.tests.integration.test_github_email import (
    github_callback,
    google_callback,
)
from apps.core.tests.test_helpers import create_user, get_csrf_token, json_post
from apps.demo.tests.expected_sample import VIEWINGS
from apps.demo.tests.test_helpers import DEMO_URL, refusing_rows, start_demo, store_cards
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry
from apps.users.models import User

if TYPE_CHECKING:
    from django.core.mail import EmailMessage
    from django.db.models import Model
    from django.http import HttpResponse

pytestmark = pytest.mark.django_db

PASSWORD = "testpass123"
SESSION_URL = "/_allauth/browser/v1/auth/session"


def browser() -> Client:
    return Client(enforce_csrf_checks=True, raise_request_exception=False)


def send(client: Client, path: str, payload: dict[str, object] | None = None) -> HttpResponse:
    return json_post(client, path, payload or {}, HTTP_X_CSRFTOKEN=get_csrf_token(client))


def sign_in(client: Client, user: User) -> str:
    answer = send(client, "/api/token/", {"login": user.username, "password": PASSWORD})
    assert answer.status_code == HTTPStatus.OK
    return answer.json()["access_token"]


def profile(access: str) -> HttpResponse:
    """the profile a token alone gives, from a browser that holds nothing else"""
    return Client().get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access}")


def claims(token: str) -> dict[str, object]:
    return jwt.decode(token, options={"verify_signature": False})


def the_demo() -> User:
    return cast(User, User.objects.get(is_demo=True))


@pytest.fixture
def someone() -> User:
    return create_user(username="someone", email="someone@example.com", password=PASSWORD)


def test_a_start_signs_its_visitor_in_to_an_account_with_no_way_back_in() -> None:
    store_cards()
    client = browser()

    with TestCase().assertLogs("cinexplorer.auth", level="INFO") as logs:
        answer = start_demo(client)

    assert answer.status_code == HTTPStatus.OK
    demo = the_demo()
    body = answer.json()
    assert body == {
        "access_token": body["access_token"],
        "user_id": demo.pk,
        "username": demo.username,
        "first_name": None,
        "email_verified": False,
    }
    cookie = answer.cookies["refresh_token"]
    assert cookie["max-age"] == timedelta(days=14).total_seconds()
    assert cookie["httponly"]
    assert cookie["secure"]
    for token in (body["access_token"], cookie.value):
        assert claims(token)["demo"] is True
        assert claims(token)["remember_me"] is True

    assert re.fullmatch(r"demo-[0-9a-f]{16}", demo.username)
    assert (demo.email, demo.first_name, demo.last_name) == ("", "", "")
    assert not cast(AbstractBaseUser, demo).has_usable_password()
    assert not EmailAddress.objects.filter(user=demo).exists()
    assert any(f"Demo started | user_id={demo.pk} " in line for line in logs.output)


def test_every_page_of_a_demo_works_on_a_database_that_was_only_seeded() -> None:
    with override_settings(ENVIRONMENT="development"):
        call_command("seed_dev_data", stdout=StringIO())
    access = start_demo(browser()).json()["access_token"]

    def read(path: str) -> dict[str, object]:
        answer = Client().get(path, HTTP_AUTHORIZATION=f"Bearer {access}")
        assert answer.status_code == HTTPStatus.OK
        return answer.json()

    assert read("/api/profile/")["demo_ends_at"]
    lists = "/api/user-movie-data"
    assert read(f"{lists}/movies?watchlist=true&sort=queue")["total_results"] == 12
    assert read(f"{lists}/movies?next_up=true&sort=place")["total_results"] == 4
    assert read(f"{lists}/movies?favorite=true&sort=place")["total_results"] == 6
    assert read(f"{lists}/movies?watched=true")["total_results"] == 24
    assert read(f"{lists}/entries")["total_results"] == 15
    assert read(f"{lists}/history")["total_results"] == 21


def test_a_start_counts_its_days_from_the_visitors_own_date() -> None:
    store_cards()
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve(DEMO_URL)
    client = browser()
    with freeze_time("2026-12-28 05:00:00"):  # still the 27th in Honolulu
        answer = send(client, DEMO_URL, {"time_zone": "Pacific/Honolulu"})
    assert answer.status_code == HTTPStatus.OK

    newest_film, days_ago, _ = VIEWINGS[0]
    viewing = UserMovieEntry.objects.get(record__user=the_demo(), record__movie_id=newest_film)
    assert viewing.watched_on == date(2026, 12, 27) - timedelta(days=days_ago)


@pytest.mark.parametrize("payload", [{}, {"time_zone": "Mars/Olympus"}, {"time_zone": None}])
def test_a_start_needs_a_known_time_zone(payload: dict[str, object]) -> None:
    store_cards()
    answer = send(browser(), DEMO_URL, payload)
    assert answer.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert answer.json()["detail"]
    assert not User.objects.exists()


def test_a_start_ends_the_browsers_password_sign_in_and_no_other(someone: User) -> None:
    store_cards()
    client, elsewhere = browser(), browser()
    earlier, other = sign_in(client, someone), sign_in(elsewhere, someone)
    earlier_cookie = client.cookies["refresh_token"].value

    answer = start_demo(client)

    assert profile(earlier).status_code == HTTPStatus.UNAUTHORIZED
    assert profile(answer.json()["access_token"]).json()["id"] == the_demo().pk
    assert claims(answer.cookies["refresh_token"].value)["user_id"] == the_demo().pk
    assert claims(answer.json()["access_token"])["sid"] != claims(earlier)["sid"]
    assert send(client, "/api/auth/refresh").status_code == HTTPStatus.OK
    replay = browser()
    replay.cookies["refresh_token"] = earlier_cookie
    assert send(replay, "/api/auth/refresh").status_code == HTTPStatus.UNAUTHORIZED
    assert profile(other).status_code == HTTPStatus.OK


def test_a_start_ends_a_providers_session(someone: User) -> None:
    store_cards()
    client = browser()
    client.force_login(cast(AbstractBaseUser, someone))
    assert client.get("/api/profile/").json()["id"] == someone.pk

    answer = start_demo(client)

    assert answer.status_code == HTTPStatus.OK
    assert client.get(SESSION_URL).status_code == HTTPStatus.UNAUTHORIZED
    assert client.get("/api/profile/").status_code == HTTPStatus.UNAUTHORIZED
    assert not Session.objects.exists()
    assert claims(client.cookies["refresh_token"].value)["user_id"] == the_demo().pk


def test_a_start_over_another_demo_signs_in_to_the_new_one() -> None:
    store_cards()
    client = browser()
    first = start_demo(client).json()
    second = start_demo(client).json()

    assert first["user_id"] != second["user_id"]
    assert profile(first["access_token"]).status_code == HTTPStatus.UNAUTHORIZED
    assert profile(second["access_token"]).json()["id"] == second["user_id"]
    assert claims(first["access_token"])["sid"] != claims(second["access_token"])["sid"]
    assert claims(client.cookies["refresh_token"].value)["user_id"] == second["user_id"]


@pytest.mark.parametrize(
    ("model", "condition"),
    [(User, "NOT is_demo"), (UserMovieChange, "FALSE"), (OutstandingToken, "FALSE")],
    ids=["account", "sample", "tokens"],
)
def test_a_start_that_fails_makes_nothing_and_leaves_the_earlier_sign_in(
    someone: User, model: type[Model], condition: str
) -> None:
    store_cards()
    client = browser()
    earlier = sign_in(client, someone)
    client.force_login(cast(AbstractBaseUser, someone))
    cookie = client.cookies["refresh_token"].value

    with refusing_rows(model, condition):
        answer = start_demo(client)

    assert answer.status_code == HTTPStatus.INTERNAL_SERVER_ERROR
    assert "refresh_token" not in answer.cookies
    assert not User.objects.filter(is_demo=True).exists()
    assert not UserMovieData.objects.exists()
    assert client.cookies["refresh_token"].value == cookie
    assert profile(earlier).status_code == HTTPStatus.OK
    assert client.get(SESSION_URL).status_code == HTTPStatus.OK
    assert send(client, "/api/auth/refresh").status_code == HTTPStatus.OK


def test_a_demo_starts_even_when_the_earlier_sign_in_cannot_be_ended(someone: User) -> None:
    store_cards()
    client = browser()
    sign_in(client, someone)

    with (
        TestCase().assertLogs("cinexplorer.auth", level="ERROR") as logs,
        refusing_rows(BlacklistedToken),
    ):
        answer = start_demo(client)

    assert answer.status_code == HTTPStatus.OK
    assert profile(answer.json()["access_token"]).json()["id"] == the_demo().pk
    assert claims(client.cookies["refresh_token"].value)["user_id"] == the_demo().pk
    [record] = logs.records
    assert "error_type=IntegrityError" in record.getMessage()
    assert record.exc_info is None


def test_a_demo_cannot_be_signed_in_to_with_a_password() -> None:
    store_cards()
    start_demo(browser())
    demo = the_demo()

    def answer_to(login: str) -> tuple[int, dict[str, object]]:
        answer = send(browser(), "/api/token/", {"login": login, "password": PASSWORD})
        return answer.status_code, answer.json()

    refused = answer_to(demo.username)
    assert refused[0] == HTTPStatus.UNAUTHORIZED
    assert refused == answer_to("nobody-at-all")


def test_a_password_reset_never_reaches_a_demo(mailoutbox: list[EmailMessage]) -> None:
    store_cards()
    start_demo(browser())

    answer = send(
        browser(), "/_allauth/browser/v1/auth/password/request", {"email": the_demo().email}
    )

    assert answer.status_code == HTTPStatus.BAD_REQUEST
    assert not mailoutbox


@pytest.mark.parametrize("provider", ["google", "github"])
def test_a_first_provider_sign_in_makes_an_account_of_its_own(
    monkeypatch: pytest.MonkeyPatch, provider: str
) -> None:
    store_cards()
    start_demo(browser())
    demo = the_demo()
    visitor = Client()

    if provider == "google":
        google_callback(visitor, monkeypatch, "person@example.com", assume_verified=True)
    else:
        github_callback(
            visitor,
            monkeypatch,
            [{"email": "person@example.com", "primary": True, "verified": True}],
        )

    signed_in = visitor.get(SESSION_URL)
    assert signed_in.status_code == HTTPStatus.OK
    assert signed_in.json()["data"]["user"]["id"] != demo.pk
    assert User.objects.count() == 2


def test_a_username_that_looks_like_a_demos_makes_no_demo() -> None:
    client = browser()
    made = send(
        client,
        "/api/register/",
        {"username": "demo-visitor", "email": "visitor@example.com", "password": "TestPass123!"},
    )
    assert made.status_code == HTTPStatus.CREATED
    EmailAddress.objects.update(verified=True)
    access = send(
        client, "/api/token/", {"login": "demo-visitor", "password": "TestPass123!"}
    ).json()["access_token"]

    shown = profile(access).json()
    assert shown["username"] == "demo-visitor"
    assert shown["demo_ends_at"] is None
    assert "demo" not in claims(access)
