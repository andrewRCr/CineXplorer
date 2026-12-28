"""a sign-out ends every password sign-in made in its browser, wherever its tokens are"""

from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest
from django.http import HttpResponse
from django.test import Client

from apps.authentication.tests.integration.test_rate_limiting import (
    REDIS_FAILURES,
    failing_redis,
)
from apps.authentication.tokens import SignInToken
from apps.core.tests.test_helpers import create_user, get_csrf_token, json_post

if TYPE_CHECKING:
    from apps.users.models import User


def sign_in(client: Client, user: User) -> str:
    answer = json_post(
        client,
        "/api/token/",
        {"login": user.username, "password": "testpass123", "remember_me": False},
        HTTP_X_CSRFTOKEN=get_csrf_token(client),
    )
    assert answer.status_code == HTTPStatus.OK
    return answer.json()["access_token"]


def send(client: Client, path: str) -> HttpResponse:
    return json_post(client, path, {}, HTTP_X_CSRFTOKEN=get_csrf_token(client))


def profile(access: str) -> int:
    return Client().get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access}").status_code


@pytest.mark.django_db
def test_a_sign_out_ends_the_browsers_password_sign_ins(verified_user: User) -> None:
    someone_else = create_user(
        username="someone-else", email="someone-else@example.com", password="testpass123"
    )
    browser, elsewhere = Client(enforce_csrf_checks=True), Client(enforce_csrf_checks=True)
    first, second = sign_in(browser, someone_else), sign_in(browser, verified_user)
    renewed = send(browser, "/api/auth/refresh").json()["access_token"]
    other = sign_in(elsewhere, verified_user)
    assert send(browser, "/api/logout/").status_code == HTTPStatus.OK
    assert [profile(token) for token in (first, second, renewed)] == [401, 401, 401]
    assert profile(other) == HTTPStatus.OK
    assert profile(sign_in(browser, verified_user)) == HTTPStatus.OK


@pytest.mark.django_db
def test_a_renewal_answered_just_before_the_sign_out_ends_too(verified_user: User) -> None:
    browser = Client(enforce_csrf_checks=True)
    sign_in(browser, verified_user)
    before = browser.cookies["refresh_token"].value
    access = send(browser, "/api/auth/refresh").json()["access_token"]
    late = browser.cookies["refresh_token"].value
    browser.cookies["refresh_token"] = before
    assert send(browser, "/api/logout/").status_code == HTTPStatus.OK
    browser.cookies["refresh_token"] = late
    assert send(browser, "/api/auth/refresh").status_code == HTTPStatus.UNAUTHORIZED
    assert profile(access) == HTTPStatus.UNAUTHORIZED
    # refused once, it stays refused without the record in Redis
    with failing_redis("refused"):
        assert send(browser, "/api/auth/refresh").status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_a_sign_in_that_had_no_id_gets_one_when_it_renews(verified_user: User) -> None:
    browser = Client(enforce_csrf_checks=True)
    sign_in(browser, verified_user)
    earlier = SignInToken(browser.cookies["refresh_token"].value)
    del earlier.payload["sid"]
    browser.cookies["refresh_token"] = str(earlier)
    access = send(browser, "/api/auth/refresh").json()["access_token"]
    assert profile(access) == HTTPStatus.OK
    assert send(browser, "/api/logout/").status_code == HTTPStatus.OK
    assert profile(access) == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
@pytest.mark.parametrize("failure", REDIS_FAILURES)
def test_signing_out_still_revokes_its_refresh_token_while_redis_is_unavailable(
    verified_user: User, failure: str
) -> None:
    browser = Client(enforce_csrf_checks=True)
    access = sign_in(browser, verified_user)
    copy = browser.cookies["refresh_token"].value
    with failing_redis(failure):
        assert profile(access) == HTTPStatus.OK
        assert send(browser, "/api/logout/").status_code == HTTPStatus.OK
    browser.cookies["refresh_token"] = copy
    assert send(browser, "/api/auth/refresh").status_code == HTTPStatus.UNAUTHORIZED
