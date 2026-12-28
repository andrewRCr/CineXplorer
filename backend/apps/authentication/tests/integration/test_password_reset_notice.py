"""an account's owner is told by email when a reset changes their password"""

from __future__ import annotations

import logging
import re
from http import HTTPStatus
from typing import TYPE_CHECKING
from unittest import TestCase

import pytest
from django.conf import settings
from django.core import mail
from django.core.mail import EmailMultiAlternatives
from django.test import Client, override_settings

from apps.authentication.tests.integration.test_github_email import github_callback
from apps.core.tests.email_transport import ERROR_RESPONSE_BODY, zeptomail_api_stand_in
from apps.core.tests.test_helpers import create_user, get_csrf_token, json_post

if TYPE_CHECKING:
    from django.contrib.auth.models import AbstractUser
    from django.http import HttpResponse

pytestmark = pytest.mark.django_db
RESET = "/_allauth/browser/v1/auth/password"
ADDRESS = "private.viewer@example.com"
NEW_PASSWORD = "a-new-phrase-77"
SUBJECT = "[CineXplorer] Your Password Was Changed"


@pytest.fixture
def owner() -> AbstractUser:
    return create_user(username="viewer", email=ADDRESS)


def ask_for_link(browser: Client) -> str:
    """ask for a reset link, and return its key"""
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(browser)}
    asked = json_post(browser, f"{RESET}/request", {"email": ADDRESS}, **csrf)
    assert asked.status_code == HTTPStatus.OK
    message = mail.outbox.pop()
    text = str(message.body) + str(getattr(message, "alternatives", ""))
    key = re.search(r"reset=([\w:-]+)", text)
    assert key
    return key[1]


def reset(browser: Client, key: str) -> HttpResponse:
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(browser)}
    return json_post(browser, f"{RESET}/reset", {"key": key, "password": NEW_PASSWORD}, **csrf)


def test_a_reset_tells_the_owner(owner: AbstractUser) -> None:
    browser = Client(
        enforce_csrf_checks=True, REMOTE_ADDR="192.0.2.55", HTTP_USER_AGENT="reset-browser/1.0"
    )
    assert reset(browser, ask_for_link(browser)).status_code == HTTPStatus.UNAUTHORIZED

    [notice] = mail.outbox
    assert notice.to == [ADDRESS]
    assert notice.subject == SUBJECT
    assert isinstance(notice, EmailMultiAlternatives)
    [(page, kind)] = notice.alternatives
    assert kind == "text/html"
    for body in (str(notice.body), re.sub(r"<[^>]+>", "", str(page))):
        words = " ".join(body.split())
        assert f"The password for your CineXplorer account, {owner.username}, was just" in words
        assert "Secure your email account first" in words
        assert f"{settings.FRONTEND_URL}/forgot-password" in words
        assert "192.0.2.55" not in words
        assert "reset-browser" not in words


def test_a_refused_reset_sends_nothing(owner: AbstractUser) -> None:
    browser = Client(enforce_csrf_checks=True)
    assert reset(browser, "not-a-key").status_code == HTTPStatus.BAD_REQUEST
    assert mail.outbox == []


def test_a_reset_stands_when_its_notice_is_not_sent(owner: AbstractUser) -> None:
    browser = Client(enforce_csrf_checks=True, raise_request_exceptions=False)
    key = ask_for_link(browser)
    with (
        override_settings(
            EMAIL_BACKEND="apps.core.email_backend.ZeptoMailEmailBackend",
            ZOHO_ZEPTOMAIL_API_KEY_TOKEN="placeholder-mail-key",
        ),
        zeptomail_api_stand_in(status=400, body=ERROR_RESPONSE_BODY),
        TestCase().assertLogs("cinexplorer.auth", level="DEBUG") as logs,
    ):
        assert reset(browser, key).status_code == HTTPStatus.UNAUTHORIZED

    entry: dict[str, object] = {"login": ADDRESS, "password": NEW_PASSWORD}
    csrf = {"HTTP_X_CSRFTOKEN": get_csrf_token(browser)}
    assert json_post(browser, "/api/token/", entry, **csrf).status_code == HTTPStatus.OK
    [error] = [record for record in logs.records if record.levelno == logging.ERROR]
    assert f"user_id={owner.pk}" in error.getMessage()
    assert error.exc_info is None
    assert ADDRESS not in "\n".join(str(vars(record)) for record in logs.records)


def test_linking_a_provider_sends_nothing(
    owner: AbstractUser, monkeypatch: pytest.MonkeyPatch
) -> None:
    browser = Client()
    github_callback(browser, monkeypatch, [{"email": ADDRESS, "primary": True, "verified": True}])
    session = browser.get("/_allauth/browser/v1/auth/session")
    assert session.json()["data"]["user"]["id"] == owner.pk
    assert mail.outbox == []
