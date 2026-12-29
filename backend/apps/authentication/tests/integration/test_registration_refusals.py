"""tests of what a refused sign-up answers, and that it leaves no account"""

from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest
from allauth.account.models import EmailAddress
from django.core import mail
from django.test import override_settings

from apps.core.tests.email_transport import ERROR_RESPONSE_BODY, zeptomail_api_stand_in
from apps.core.tests.test_helpers import create_user, json_post
from apps.users.models import User
from config import settings as site_settings

if TYPE_CHECKING:
    from collections.abc import Iterator

    from django.test import Client

EMAIL_NOT_SENT = (
    "We couldn't send your verification email, so no account was created. "
    "Try again in a few minutes."
)


def sign_up(client: Client, **overrides: object) -> tuple[int, dict[str, object]]:
    """send a sign-up that nothing would refuse, but for the overrides"""
    details: dict[str, object] = {
        "username": "quietviewer",
        "email": "lantern.keeper@example.com",
        "password": "Harbor-morning-58",
    }
    response = json_post(client, "/api/register/", details | overrides)
    return response.status_code, response.json()


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("password", "reasons"),
    [
        ("password1", "This password is too common."),
        ("12345678", "This password is too common. This password is entirely numeric."),
        ("quietviewer", "The password is too similar to the username."),
        ("lantern.keeper@example.com", "The password is too similar to the email address."),
    ],
    ids=["common", "two reasons", "username", "email address"],
)
def test_a_refused_password_says_every_reason(
    api_client: Client, password: str, reasons: str
) -> None:
    answer = sign_up(api_client, password=password)

    assert answer == (HTTPStatus.BAD_REQUEST, {"detail": reasons})
    assert not User.objects.exists()


@pytest.mark.django_db
def test_a_taken_username_is_named_before_the_password_is_judged(api_client: Client) -> None:
    create_user(username="quietviewer", email="someone@example.com")

    answer = sign_up(api_client, password="password1")

    assert answer == (
        HTTPStatus.CONFLICT,
        {"detail": "Username already associated with an existing account."},
    )


@pytest.mark.enable_throttling  # a cache of its own to count in
@pytest.mark.django_db
def test_a_failed_email_leaves_no_account_and_says_so_again_on_a_quick_retry(
    api_client: Client, clear_throttle_cache: Iterator[None]
) -> None:
    """allauth holds back a second email to the address for three minutes, sent or not"""
    # the test settings turn allauth's limits off
    with override_settings(ACCOUNT_RATE_LIMITS=site_settings.ACCOUNT_RATE_LIMITS):
        with (
            override_settings(
                EMAIL_BACKEND="apps.core.email_backend.ZeptoMailEmailBackend",
                ZOHO_ZEPTOMAIL_API_KEY_TOKEN="placeholder-mail-key",
            ),
            zeptomail_api_stand_in(status=400, body=ERROR_RESPONSE_BODY),
        ):
            failed = sign_up(api_client)
        retried = sign_up(api_client)

    assert failed == (HTTPStatus.SERVICE_UNAVAILABLE, {"detail": EMAIL_NOT_SENT})
    assert retried == failed
    assert not User.objects.exists()
    assert not EmailAddress.objects.exists()
    assert not mail.outbox
