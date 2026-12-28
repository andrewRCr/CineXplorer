"""errors raised outside the API's own handlers get its answers, in the response and the log"""

from __future__ import annotations

import logging
from collections.abc import Generator
from contextlib import contextmanager
from http import HTTPStatus
from typing import TYPE_CHECKING
from urllib.parse import urlsplit
from uuid import uuid4

import pytest
from django.conf import settings
from django.core.cache.backends.locmem import LocMemCache
from django.test import Client, override_settings

from apps.authentication.tests.integration.test_rate_limiting import failing_redis
from apps.core.tests.test_helpers import create_user, json_post
from config import settings as site_settings

if TYPE_CHECKING:
    from django.http import HttpResponse

TRY_AGAIN = {"detail": "This isn't available right now. Try again in a few minutes."}
HANDLER = "apps.core.api_errors"
PASSWORD = "/_allauth/browser/v1/auth/password"
PRIVATE_TEXT = "private.person@example.com"

pytestmark = pytest.mark.django_db


class KeptRecords(logging.Handler):
    def __init__(self) -> None:
        super().__init__()
        self.records: list[logging.LogRecord] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.records.append(record)


@contextmanager
def kept_records() -> Generator[list[logging.LogRecord]]:
    """keep what the API's handlers, the request log and Django each write"""
    kept = KeptRecords()
    loggers = [logging.getLogger(n) for n in (HANDLER, "cinexplorer.requests", "django.request")]
    for logger in loggers:
        logger.addHandler(kept)
    try:
        yield kept.records
    finally:
        for logger in loggers:
            logger.removeHandler(kept)


def send_without_redis(path: str, body: dict[str, object]) -> tuple[HttpResponse, str]:
    """send a request while Redis refuses connections, checking no log names its address"""
    client = Client(raise_request_exception=False)
    with kept_records() as records:
        response = json_post(client, path, body)
        redis_url: str = settings.CACHES["default"]["LOCATION"]
    address = urlsplit(redis_url).netloc
    for record in records:
        assert address not in logging.Formatter().format(record)
        assert address not in str(vars(record))
    [handled] = [record.getMessage() for record in records if record.name == HANDLER]
    return response, handled


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/api/token/", {"login": "viewer", "password": "testpass123"}),
        ("/api/register/", {}),
        ("/api/resend-verification/", {}),
        (f"{PASSWORD}/request", {"email": "viewer@example.com"}),
        (f"{PASSWORD}/request", {"email": "nobody@example.com"}),
        (f"{PASSWORD}/reset", {"key": "1-key", "password": "a-long-passw0rd"}),
    ],
    ids=["sign-in", "sign-up", "resend", "reset request", "reset request, no account", "reset"],
)
def test_a_limit_that_cannot_count_asks_the_visitor_to_try_again(
    path: str, body: dict[str, object]
) -> None:
    create_user(username="viewer", email="viewer@example.com")
    limits = site_settings.ACCOUNT_RATE_LIMITS

    with failing_redis("refused"), override_settings(ACCOUNT_RATE_LIMITS=limits):
        response, handled = send_without_redis(path, body)

    assert response.status_code == HTTPStatus.SERVICE_UNAVAILABLE
    assert response.json() == TRY_AGAIN
    assert handled == f"Redis unavailable answering POST {path}: ConnectionError"


def test_redis_failing_inside_a_sign_in_asks_the_visitor_to_try_again() -> None:
    create_user(username="viewer", email="viewer@example.com", email_verified=False)

    # request limits are off under test, so the first use of Redis is to keep the resend token
    with failing_redis("refused"), override_settings(TESTING=True):
        response, handled = send_without_redis(
            "/api/token/", {"login": "viewer", "password": "testpass123"}
        )

    assert response.status_code == HTTPStatus.SERVICE_UNAVAILABLE
    assert response.json() == TRY_AGAIN
    assert handled == "Redis unavailable answering POST /api/token/: ConnectionError"


class BrokenCache(LocMemCache):
    def get(self, key: str, default: object = None, version: int | None = None) -> object:
        raise RuntimeError(PRIVATE_TEXT)


@pytest.mark.parametrize("debug", [False, True])
def test_any_other_error_in_a_limit_answers_in_json_and_is_traced_once(debug: bool) -> None:
    broken = {"BACKEND": f"{__name__}.BrokenCache", "LOCATION": uuid4().hex}
    client = Client(raise_request_exception=False)

    with (
        override_settings(CACHES={"default": broken}, TESTING=False, DEBUG=debug),
        kept_records() as records,
    ):
        response = json_post(client, "/api/token/", {"login": "viewer", "password": "testpass123"})

    assert response.status_code == HTTPStatus.INTERNAL_SERVER_ERROR
    assert response.json() == {"detail": "Internal server error"}
    texts = [(record.name, logging.Formatter().format(record)) for record in records]
    assert [name for name, text in texts if PRIVATE_TEXT in text] == [HANDLER]
