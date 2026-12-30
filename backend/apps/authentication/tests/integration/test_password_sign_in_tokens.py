"""a password sign-in renews only under the password it was made with"""

from __future__ import annotations

import re
from http import HTTPStatus
from typing import TYPE_CHECKING, cast

import jwt
import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.hashers import make_password
from django.core import mail
from django.http import HttpResponse
from django.test import Client
from ninja_jwt.exceptions import TokenError
from ninja_jwt.token_blacklist.models import OutstandingToken
from ninja_jwt.tokens import RefreshToken

from apps.authentication.tokens import SignInToken
from apps.core.tests.test_helpers import get_csrf_token, json_post
from apps.demo.tests.test_helpers import make_demo

if TYPE_CHECKING:
    from apps.users.models import User

RESET = "/_allauth/browser/v1/auth/password"


def sign_in(username: str, password: str) -> tuple[Client, str]:
    client = Client(enforce_csrf_checks=True)
    answer = json_post(
        client,
        "/api/token/",
        {"login": username, "password": password, "remember_me": True},
        HTTP_X_CSRFTOKEN=get_csrf_token(client),
    )
    assert answer.status_code == HTTPStatus.OK
    return client, answer.json()["access_token"]


def renew(client: Client) -> HttpResponse:
    return json_post(client, "/api/auth/refresh", {}, HTTP_X_CSRFTOKEN=get_csrf_token(client))


@pytest.mark.django_db
def test_a_password_reset_ends_every_password_sign_in(verified_user: User) -> None:
    first, _ = sign_in(verified_user.username, "testpass123")
    second, _ = sign_in(verified_user.username, "testpass123")
    assert renew(first).status_code == HTTPStatus.OK

    visitor = Client(enforce_csrf_checks=True)
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(visitor)}
    asked = json_post(visitor, f"{RESET}/request", {"email": verified_user.email}, **csrf)
    assert asked.status_code == HTTPStatus.OK
    message = mail.outbox[-1]
    text = str(message.body) + str(getattr(message, "alternatives", ""))
    key = re.search(r"reset=([\w:-]+)", text)
    assert key
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(visitor)}
    done = json_post(
        visitor, f"{RESET}/reset", {"key": key[1], "password": "a-new-Passphrase-42"}, **csrf
    )
    assert done.status_code in (HTTPStatus.OK, HTTPStatus.UNAUTHORIZED)

    assert renew(first).status_code == HTTPStatus.UNAUTHORIZED
    assert renew(second).status_code == HTTPStatus.UNAUTHORIZED
    fresh, _ = sign_in(verified_user.username, "a-new-Passphrase-42")
    assert renew(fresh).status_code == HTTPStatus.OK


@pytest.mark.django_db
def test_plain_refresh_tokens_and_these_are_not_interchangeable(verified_user: User) -> None:
    account = cast(AbstractBaseUser, verified_user)
    client = Client(enforce_csrf_checks=True)
    client.cookies["refresh_token"] = str(RefreshToken.for_user(account))
    assert renew(client).status_code == HTTPStatus.BAD_REQUEST
    with pytest.raises(TokenError, match="wrong type"):
        RefreshToken(str(SignInToken.for_user(account)))


@pytest.mark.django_db
def test_neither_the_database_nor_the_page_gets_what_renews(verified_user: User) -> None:
    client, access = sign_in(verified_user.username, "testpass123")
    renewed = renew(client)
    assert renewed.status_code == HTTPStatus.OK
    for token in (access, renewed.json()["access_token"]):
        claims = jwt.decode(token, options={"verify_signature": False})
        assert set(claims) == {"token_type", "exp", "iat", "jti", "user_id", "remember_me", "sid"}
    rows = OutstandingToken.objects.filter(user=verified_user)
    assert [row.token for row in rows] == ["", ""]


@pytest.mark.django_db
@pytest.mark.parametrize("change", ["set", "removed", "rehashed"])
def test_any_other_password_change_ends_the_sign_in(verified_user: User, change: str) -> None:
    client, _ = sign_in(verified_user.username, "testpass123")
    account = cast(AbstractBaseUser, verified_user)
    account.refresh_from_db()
    if change == "set":
        account.set_password("a-new-Passphrase-42")
    elif change == "removed":
        account.set_unusable_password()
    else:
        account.password = make_password("testpass123")
    account.save()
    assert renew(client).status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_an_unrelated_account_change_keeps_the_sign_in(verified_user: User) -> None:
    client, _ = sign_in(verified_user.username, "testpass123")
    verified_user.refresh_from_db()
    verified_user.first_name = "Robin"
    verified_user.save()
    assert renew(client).status_code == HTTPStatus.OK


@pytest.mark.django_db
def test_only_a_demos_tokens_are_marked(verified_user: User) -> None:
    refresh = SignInToken.for_user(cast(AbstractBaseUser, verified_user))
    assert "demo" not in refresh.payload
    assert "demo" not in refresh.access_token.payload

    refresh = SignInToken.for_user(cast(AbstractBaseUser, make_demo()))
    assert refresh.payload["demo"] is True
    assert refresh.access_token.payload["demo"] is True
