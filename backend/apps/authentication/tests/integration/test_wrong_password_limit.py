"""a username or email address takes ten wrong passwords in 15 minutes, wherever they come from"""

from __future__ import annotations

import re
from collections.abc import Generator
from datetime import timedelta
from http import HTTPStatus
from uuid import uuid4

import pytest
from allauth.account.models import EmailAddress
from django.conf import settings
from django.core import mail
from django.http import HttpResponse
from django.test import Client, override_settings
from freezegun import freeze_time

from apps.authentication.tests.integration.test_github_email import github_callback
from apps.core.tests.test_helpers import create_user, get_csrf_token, json_post
from config import settings as site_settings

RESET = "/_allauth/browser/v1/auth/password"


@pytest.fixture(autouse=True)
def counted() -> Generator[None]:
    cache = {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": uuid4().hex,
    }
    limits = {**settings.ACCOUNT_RATE_LIMITS, **site_settings.ACCOUNT_RATE_LIMITS}
    with override_settings(ACCOUNT_RATE_LIMITS=limits, CACHES={"default": cache}):
        yield


def sign_in(login: str, password: str, address: str = "192.0.2.1") -> HttpResponse:
    client = Client(REMOTE_ADDR=address)
    return json_post(client, "/api/token/", {"login": login, "password": password})


def reset_password(email: str) -> None:
    visitor = Client(enforce_csrf_checks=True)
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(visitor)}
    json_post(visitor, f"{RESET}/request", {"email": email}, **csrf)
    message = mail.outbox[-1]
    text = str(message.body) + str(getattr(message, "alternatives", ""))
    key = re.search(r"reset=([\w:-]+)", text)
    assert key
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(visitor)}
    json_post(visitor, f"{RESET}/reset", {"key": key[1], "password": "a-new-phrase-77"}, **csrf)


@pytest.mark.django_db
def test_a_name_refuses_every_password_after_ten_wrong_ones() -> None:
    user = create_user(username="limited", email="limited@example.com", password="testpass123")
    browser = Client(enforce_csrf_checks=True)
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(browser)}
    entry: dict[str, object] = {"login": user.username, "password": "testpass123"}
    assert json_post(browser, "/api/token/", entry, **csrf).status_code == HTTPStatus.OK

    for attempt in range(10):
        name = "LIMITED" if attempt % 2 else "limited"
        answer = sign_in(name, f"wrong-{attempt}", f"192.0.2.{attempt}")
        assert answer.status_code == HTTPStatus.UNAUTHORIZED

    assert sign_in("limited", "testpass123").status_code == HTTPStatus.TOO_MANY_REQUESTS
    # whoever typed those needn't know the email address, and a sign-in made before goes on
    assert sign_in("limited@example.com", "testpass123").status_code == HTTPStatus.OK
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(browser)}
    assert json_post(browser, "/api/auth/refresh", {}, **csrf).status_code == HTTPStatus.OK


@pytest.mark.django_db
def test_right_passwords_neither_count_nor_clear_the_wrong_ones() -> None:
    create_user(username="limited", email="limited@example.com", password="testpass123")
    for attempt in range(10):
        assert sign_in("limited", "testpass123").status_code == HTTPStatus.OK
        assert sign_in("limited", f"wrong-{attempt}").status_code == HTTPStatus.UNAUTHORIZED
    assert sign_in("limited", "testpass123").status_code == HTTPStatus.TOO_MANY_REQUESTS


@pytest.mark.django_db
def test_a_name_without_an_account_is_refused_alike() -> None:
    create_user(username="limited", email="limited@example.com", password="testpass123")
    refusals: list[HttpResponse] = []
    for name in ("limited", "nobody"):
        for attempt in range(10):
            assert sign_in(name, f"wrong-{attempt}").status_code == HTTPStatus.UNAUTHORIZED
        refusals.append(sign_in(name, "wrong"))
    assert {refusal.status_code for refusal in refusals} == {HTTPStatus.TOO_MANY_REQUESTS}
    assert refusals[0].content == refusals[1].content
    assert list(refusals[0].json()) == ["detail"]


@pytest.mark.django_db
def test_a_refused_name_is_taken_again_15_minutes_after_its_oldest_wrong_password() -> None:
    create_user(username="limited", email="limited@example.com", password="testpass123")
    with freeze_time() as clock:
        for attempt in range(10):
            sign_in("limited", f"wrong-{attempt}")
            clock.tick(timedelta(seconds=1))
        clock.tick(timedelta(minutes=15, seconds=-11))
        assert sign_in("limited", "testpass123").status_code == HTTPStatus.TOO_MANY_REQUESTS
        clock.tick(timedelta(seconds=1))
        assert sign_in("limited", "testpass123").status_code == HTTPStatus.OK


@pytest.mark.django_db
@pytest.mark.parametrize("verified", [True, False])
def test_a_password_reset_lets_the_owner_in_by_email_at_once(verified: bool) -> None:
    names = ("limited", "limited@example.com")
    user = create_user(
        username=names[0], email=names[1], password="testpass123", email_verified=False
    )
    address = EmailAddress.objects.create(
        user=user, email=names[1], primary=True, verified=verified
    )
    for name in names:
        for attempt in range(10):
            sign_in(name, f"wrong-{attempt}")
        assert sign_in(name, "testpass123").status_code == HTTPStatus.TOO_MANY_REQUESTS

    reset_password(names[1])
    address.verified = True
    address.save()
    assert sign_in(names[1], "a-new-phrase-77").status_code == HTTPStatus.OK
    assert sign_in(names[0], "a-new-phrase-77").status_code == HTTPStatus.TOO_MANY_REQUESTS


@pytest.mark.django_db
def test_a_provider_sign_in_is_not_counted(monkeypatch: pytest.MonkeyPatch) -> None:
    user = create_user(username="limited", email="limited@example.com", password="testpass123")
    for name in (user.username, user.email):
        for attempt in range(10):
            sign_in(name, f"wrong-{attempt}")
    browser = Client()
    github_callback(
        browser, monkeypatch, [{"email": user.email, "primary": True, "verified": True}]
    )
    session = browser.get("/_allauth/browser/v1/auth/session")
    assert session.status_code == HTTPStatus.OK
    assert session.json()["data"]["user"]["id"] == user.pk


@pytest.mark.django_db
def test_a_deactivated_account_is_refused_like_a_wrong_password() -> None:
    user = create_user(username="limited", email="limited@example.com", password="testpass123")
    user.is_active = False
    user.save()
    right, wrong = sign_in("limited", "testpass123"), sign_in("limited", "wrong")
    assert right.status_code == wrong.status_code == HTTPStatus.UNAUTHORIZED
    assert right.content == wrong.content
