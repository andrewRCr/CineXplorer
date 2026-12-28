"""rate limiting tests for authentication endpoints.

tests the throttling behavior:
- login endpoint: 5 requests per minute (AnonRateThrottle)
- registration endpoint: 3 requests per hour (AnonRateThrottle)
- token refresh endpoint: 10 requests per minute (UserRateThrottle)
- demo starts: 20 a day (AnonRateThrottle), refused while they can't be counted

uses test-aware throttle infrastructure with @pytest.mark.enable_throttling
marker for selective throttling in tests.
"""

from __future__ import annotations

import logging
import socket
import threading
import time
from contextlib import contextmanager
from copy import deepcopy
from datetime import timedelta
from http import HTTPStatus
from ipaddress import IPv6Address
from typing import TYPE_CHECKING
from unittest import TestCase
from uuid import uuid4

import pytest
from django.conf import settings
from django.test import Client, override_settings
from django.urls import get_resolver
from freezegun import freeze_time

from apps.authentication.throttles import DemoThrottle
from apps.core.tests.test_helpers import (
    closed_local_port,
    get_csrf_token,
    login_and_get_tokens,
    silent_server,
)
from apps.demo.tests.test_helpers import store_cards
from apps.users.models import User

if TYPE_CHECKING:
    from collections.abc import Generator, Iterator

    from django.contrib.auth.models import AbstractUser
    from django.http import HttpResponse


# ============================================================================
# login endpoint rate limiting (5/minute)
# ============================================================================


@pytest.mark.enable_throttling
@pytest.mark.django_db
def test_login_allows_5_rapid_attempts(
    api_client: Client,
    verified_user: AbstractUser,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    """test that 5 rapid login attempts succeed within rate limit"""
    login_data = {
        "login": verified_user.username,
        "password": "testpass123",
    }

    # make 5 rapid login attempts - all should succeed
    for attempt in range(1, 6):
        response = api_client.post(
            "/api/token/",
            data=login_data,
            content_type="application/json",
        )
        assert response.status_code == HTTPStatus.OK, (
            f"Attempt {attempt} failed: expected 200, got {response.status_code}"
        )
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" not in data
        assert response.cookies["refresh_token"].value


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(
    TESTING=False,  # required: TestAware throttles bypass when TESTING=True
    ZEPTOMAIL_API_KEY="",  # prevent real email sending (triggers dev_mode in adapters)
)
def test_login_throttles_6th_attempt(
    api_client: Client,
    verified_user: AbstractUser,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    """test that 6th login attempt within minute returns 429 Too Many Requests"""
    login_data = {
        "login": verified_user.username,
        "password": "testpass123",
    }

    # make 5 successful attempts
    for _ in range(5):
        response = api_client.post(
            "/api/token/",
            data=login_data,
            content_type="application/json",
        )
        assert response.status_code == HTTPStatus.OK

    # 6th attempt should be throttled
    response = api_client.post(
        "/api/token/",
        data=login_data,
        content_type="application/json",
    )
    assert response.status_code == HTTPStatus.TOO_MANY_REQUESTS
    data = response.json()
    # Django Ninja throttle returns {'detail': 'Too many requests.'}
    assert "detail" in data
    assert "too many" in data["detail"].lower()


# ============================================================================
# registration endpoint rate limiting (3/hour)
# ============================================================================


@pytest.mark.enable_throttling
@pytest.mark.django_db
def test_registration_allows_3_attempts_in_hour(
    api_client: Client,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    """test that 3 registration attempts succeed within rate limit"""
    # make 3 registration attempts with unique usernames
    for i in range(1, 4):
        register_data = {
            "username": f"newuser{i}",
            "email": f"newuser{i}@example.com",
            "password": "TestPass123!",
        }
        response = api_client.post(
            "/api/register/",
            data=register_data,
            content_type="application/json",
        )
        assert response.status_code == HTTPStatus.CREATED, (
            f"Registration {i} failed: expected 201, got {response.status_code}"
        )


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(
    TESTING=False,  # required: TestAware throttles bypass when TESTING=True
    ZEPTOMAIL_API_KEY="",  # prevent real email sending (triggers dev_mode in adapters)
)
def test_registration_throttles_4th_attempt(
    api_client: Client,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    """test that 4th registration attempt within hour returns 429"""
    # make 3 successful registrations
    for i in range(1, 4):
        register_data = {
            "username": f"newuser{i}",
            "email": f"newuser{i}@example.com",
            "password": "TestPass123!",
        }
        response = api_client.post(
            "/api/register/",
            data=register_data,
            content_type="application/json",
        )
        assert response.status_code == HTTPStatus.CREATED

    # 4th attempt should be throttled
    register_data = {
        "username": "newuser4",
        "email": "newuser4@example.com",
        "password": "TestPass123!",
    }
    response = api_client.post(
        "/api/register/",
        data=register_data,
        content_type="application/json",
    )
    assert response.status_code == HTTPStatus.TOO_MANY_REQUESTS
    data = response.json()
    # Django Ninja throttle returns {'detail': 'Too many requests.'}
    assert "detail" in data
    assert "too many" in data["detail"].lower()


# ============================================================================
# token refresh endpoint rate limiting (10/minute)
# ============================================================================


@pytest.mark.enable_throttling
@pytest.mark.django_db
def test_token_refresh_allows_10_rapid_attempts(
    authenticated_client_with_throttling: Client,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    """test that 10 rapid token refresh attempts succeed within rate limit"""
    # client is already authenticated with JWT tokens via fixture.
    # get a CSRF token, which the refresh endpoint requires.
    csrf_token = get_csrf_token(authenticated_client_with_throttling)

    # now make 10 rapid refresh attempts - all should succeed.
    # note: we're testing throttling, not token rotation, so we expect
    # some failures from token blacklisting after rotation (that's correct behavior).
    # we just need to verify that throttling doesn't kick in before 10 attempts.
    success_count = 0
    for attempt in range(1, 11):
        response = authenticated_client_with_throttling.post(
            "/api/auth/refresh",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        # either success (200) or blacklist error (401) is acceptable
        # as long as we're not throttled (429)
        assert response.status_code in (HTTPStatus.OK, HTTPStatus.UNAUTHORIZED), (
            f"Attempt {attempt}: expected 200 or 401, got {response.status_code}"
        )
        if response.status_code == HTTPStatus.OK:
            success_count += 1

    # at least the first refresh should succeed
    assert success_count >= 1, "Expected at least 1 successful refresh"


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(
    TESTING=False,  # required: TestAware throttles bypass when TESTING=True
    ZEPTOMAIL_API_KEY="",  # prevent real email sending (triggers dev_mode in adapters)
)
def test_token_refresh_throttles_11th_attempt(
    authenticated_client_with_throttling: Client,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    """test that 11th token refresh attempt within minute returns 429"""
    # client is already authenticated with JWT tokens via fixture.
    # get a CSRF token, which the refresh endpoint requires.
    csrf_token = get_csrf_token(authenticated_client_with_throttling)

    # make 10 refresh attempts (some may fail due to blacklist, that's OK)
    for _ in range(10):
        authenticated_client_with_throttling.post(
            "/api/auth/refresh",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    # 11th attempt should be throttled (regardless of token state)
    response = authenticated_client_with_throttling.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert response.status_code == HTTPStatus.TOO_MANY_REQUESTS
    data = response.json()
    # Django Ninja throttle returns {'detail': 'Too many requests.'}
    assert "detail" in data
    assert "too many" in data["detail"].lower()


@pytest.fixture
def staging_proxy_settings() -> dict[str, int]:
    """use proxy counts read from the real deployed configuration"""
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {"ENVIRONMENT": "staging", "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        ["NINJA_NUM_PROXIES", "ALLAUTH_TRUSTED_PROXY_COUNT"],
    )
    assert all(isinstance(value, int) for value in values.values())
    return {name: value for name, value in values.items() if isinstance(value, int)}


@pytest.mark.parametrize(
    ("environment", "expected"),
    [
        ("staging", {"NINJA_NUM_PROXIES": 1, "ALLAUTH_TRUSTED_PROXY_COUNT": 1}),
        ("production", {"NINJA_NUM_PROXIES": 1, "ALLAUTH_TRUSTED_PROXY_COUNT": 1}),
        ("development", {}),
    ],
)
def test_proxy_counts_match_environment(environment: str, expected: dict[str, int]) -> None:
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {"ENVIRONMENT": environment, "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        ["NINJA_NUM_PROXIES", "ALLAUTH_TRUSTED_PROXY_COUNT"],
    )
    assert values == expected


def test_allauth_uses_last_forwarded_address(staging_proxy_settings: dict[str, int]) -> None:
    from allauth.account.adapter import get_adapter
    from django.test import RequestFactory

    request = RequestFactory().get(
        "/", HTTP_X_FORWARDED_FOR="198.51.100.7, 203.0.113.9", REMOTE_ADDR="172.16.0.2"
    )
    with override_settings(**staging_proxy_settings):
        assert get_adapter().get_client_ip(request) == "203.0.113.9"


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(TESTING=False, ZEPTOMAIL_API_KEY="")
@pytest.mark.parametrize("same_client", [True, False])
def test_forwarded_clients_share_only_their_own_login_limit(
    api_client: Client,
    verified_user: AbstractUser,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
    staging_proxy_settings: dict[str, int],
    same_client: bool,
) -> None:
    payload = {"login": verified_user.username, "password": "testpass123"}
    with override_settings(**staging_proxy_settings):
        for _ in range(5):
            assert (
                api_client.post(
                    "/api/token/",
                    payload,
                    content_type="application/json",
                    HTTP_X_FORWARDED_FOR="198.51.100.7, 203.0.113.9",
                ).status_code
                == 200
            )
        header = "192.0.2.4, 203.0.113.9" if same_client else "192.0.2.4, 203.0.113.10"
        assert api_client.post(
            "/api/token/",
            payload,
            content_type="application/json",
            HTTP_X_FORWARDED_FOR=header,
        ).status_code == (429 if same_client else 200)
        if not same_client:
            assert (
                api_client.post(
                    "/api/token/",
                    payload,
                    content_type="application/json",
                    HTTP_X_FORWARDED_FOR="198.51.100.7, 203.0.113.9",
                ).status_code
                == 429
            )


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(TESTING=False, ZEPTOMAIL_API_KEY="")
def test_frontend_logs_throttle_without_writing_rejected_report(
    api_client: Client,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    from unittest import TestCase

    payload = {"level": "INFO", "message": "Throttle test", "timestamp": "2026-11-01T00:00:00Z"}
    with TestCase().assertLogs("frontend", level="INFO") as captured:
        for _ in range(30):
            assert (
                api_client.post("/api/logs/", payload, content_type="application/json").status_code
                == 201
            )
        response = api_client.post("/api/logs/", payload, content_type="application/json")
    assert response.status_code == 429
    assert len(captured.records) == 30


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(TESTING=False, ZEPTOMAIL_API_KEY="")
def test_frontend_logs_do_not_consume_login_limit(
    api_client: Client,
    verified_user: AbstractUser,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    payload = {"level": "INFO", "message": "Throttle test", "timestamp": "2026-11-01T00:00:00Z"}
    for _ in range(30):
        assert (
            api_client.post("/api/logs/", payload, content_type="application/json").status_code
            == 201
        )
    for _ in range(5):
        assert (
            api_client.post(
                "/api/token/",
                {"login": verified_user.username, "password": "testpass123"},
                content_type="application/json",
            ).status_code
            == 200
        )


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(TESTING=False, ZEPTOMAIL_API_KEY="")
@pytest.mark.parametrize("endpoint", ["/api/register/", "/api/resend-verification/"])
def test_login_attempts_do_not_consume_other_auth_limits(
    api_client: Client,
    verified_user: AbstractUser,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
    endpoint: str,
) -> None:
    for _ in range(5):
        response = api_client.post(
            "/api/token/",
            {"login": verified_user.username, "password": "testpass123"},
            content_type="application/json",
        )
        assert response.status_code == 200

    payload = (
        {"username": "independent", "email": "independent@example.com", "password": "TestPass123!"}
        if endpoint == "/api/register/"
        else {"resend_token": "x" * 32}
    )
    response = api_client.post(endpoint, payload, content_type="application/json")
    assert response.status_code == (201 if endpoint == "/api/register/" else 400)


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(TESTING=False, ZEPTOMAIL_API_KEY="")
@pytest.mark.parametrize("endpoint", ["/api/register/", "/api/resend-verification/"])
def test_other_auth_attempts_do_not_consume_login_limit(
    api_client: Client,
    verified_user: AbstractUser,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
    endpoint: str,
) -> None:
    for index in range(3):
        payload = (
            {
                "username": f"independent{index}",
                "email": f"independent{index}@example.com",
                "password": "TestPass123!",
            }
            if endpoint == "/api/register/"
            else {"resend_token": "x" * 32}
        )
        response = api_client.post(endpoint, payload, content_type="application/json")
        assert response.status_code == (201 if endpoint == "/api/register/" else 400)

    for _ in range(5):
        response = api_client.post(
            "/api/token/",
            {"login": verified_user.username, "password": "testpass123"},
            content_type="application/json",
        )
        assert response.status_code == 200


# ============================================================================
# limits while Redis is unavailable
# ============================================================================


# the error each failure raises
REDIS_FAILURES = {
    "refused": "ConnectionError",
    "silent": "TimeoutError",
    "read-only": "ReadOnlyError",
}


@contextmanager
def read_only_redis() -> Generator[int]:
    """run a stand-in Redis that holds no keys and refuses writes, as a replica does"""
    with socket.create_server(("127.0.0.1", 0)) as listener:

        def serve() -> None:
            while True:
                try:
                    connection, _ = listener.accept()
                except OSError:
                    return  # the listener was shut down
                with connection, connection.makefile("rb") as commands:
                    # each command is an argument count, then a length and a value for each
                    while count := commands.readline()[1:]:
                        parts = [
                            commands.read(int(commands.readline()[1:]) + 2)[:-2]
                            for _ in range(int(count))
                        ]
                        replies = {b"CLIENT": b"+OK\r\n", b"GET": b"$-1\r\n"}
                        refusal = b"-READONLY You can't write against a read only replica.\r\n"
                        connection.sendall(replies.get(parts[0], refusal))

        thread = threading.Thread(target=serve, daemon=True)
        thread.start()
        try:
            yield listener.getsockname()[1]
        finally:
            listener.shutdown(socket.SHUT_RDWR)


@contextmanager
def failing_redis(failure: str) -> Generator[None]:
    """count against a Redis that refuses connections, never answers, or refuses writes"""
    caches = deepcopy(settings.CACHES)
    with silent_server() as silent, read_only_redis() as read_only:
        ports = {"refused": closed_local_port(), "silent": silent.port, "read-only": read_only}
        caches["default"]["LOCATION"] = f"redis://127.0.0.1:{ports[failure]}/0"
        with override_settings(CACHES=caches, TESTING=False):
            yield


def assert_only_the_error_type_was_logged(records: list[logging.LogRecord], failure: str) -> None:
    [record] = records
    assert record.getMessage() == f"Request limit unavailable: {REDIS_FAILURES[failure]}"
    assert record.exc_info is None


@pytest.mark.django_db
@pytest.mark.parametrize("failure", REDIS_FAILURES)
def test_refresh_renews_the_sign_in_while_redis_is_unavailable(
    api_client: Client, verified_user: AbstractUser, failure: str
) -> None:
    login_and_get_tokens(api_client, verified_user.username, "testpass123")
    csrf_token = get_csrf_token(api_client)

    logs = TestCase().assertLogs("apps.authentication.throttles", level="ERROR")
    with logs as captured, failing_redis(failure):
        response = api_client.post(
            "/api/auth/refresh", content_type="application/json", HTTP_X_CSRFTOKEN=csrf_token
        )

    assert response.status_code == HTTPStatus.OK
    assert response.json()["access_token"]
    assert_only_the_error_type_was_logged(captured.records, failure)


@pytest.mark.parametrize("failure", REDIS_FAILURES)
def test_frontend_reports_are_accepted_while_redis_is_unavailable(
    api_client: Client, failure: str
) -> None:
    payload = {"level": "INFO", "message": "Outage test", "timestamp": "2026-11-01T00:00:00Z"}

    logs = TestCase().assertLogs("apps.authentication.throttles", level="ERROR")
    with logs as captured, failing_redis(failure):
        response = api_client.post("/api/logs/", payload, content_type="application/json")

    assert response.status_code == HTTPStatus.CREATED
    assert_only_the_error_type_was_logged(captured.records, failure)


@pytest.mark.django_db
@pytest.mark.parametrize("failure", REDIS_FAILURES)
def test_sign_in_is_refused_while_its_attempts_cannot_be_counted(
    verified_user: AbstractUser, failure: str
) -> None:
    client = Client(raise_request_exception=False)

    with failing_redis(failure):
        response = client.post(
            "/api/token/",
            {"login": verified_user.username, "password": "testpass123"},
            content_type="application/json",
        )

    assert response.status_code == HTTPStatus.INTERNAL_SERVER_ERROR
    assert "refresh_token" not in response.cookies
    assert b"access_token" not in response.content


@pytest.mark.parametrize("failure", REDIS_FAILURES)
@pytest.mark.parametrize("path", ["/api/register/", "/api/resend-verification/"])
def test_sign_up_and_resend_are_refused_while_their_attempts_cannot_be_counted(
    path: str, failure: str
) -> None:
    client = Client(raise_request_exception=False)

    with failing_redis(failure):
        # an empty request answers 422 once it passes the limit
        response = client.post(path, {}, content_type="application/json")

    assert response.status_code == HTTPStatus.INTERNAL_SERVER_ERROR


# ============================================================================
# demo starts (20 a day)
# ============================================================================


def start_demo(
    address: str, client: Client | None = None, payload: dict[str, str] | None = None
) -> HttpResponse:
    client = client or Client()
    return client.post(
        "/api/demo/",
        {"time_zone": "UTC"} if payload is None else payload,
        content_type="application/json",
        REMOTE_ADDR=address,
    )


def new_address() -> str:
    """an address that no other test counts against"""
    return str(IPv6Address((0x20010DB8 << 96) | uuid4().int >> 32))


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(TESTING=False)
def test_an_address_starts_20_demos_in_24_hours(
    monkeypatch: pytest.MonkeyPatch, clear_throttle_cache: Iterator[None]
) -> None:
    store_cards()
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve("/api/demo/")
    # the limiter took its clock before the test could hold it
    monkeypatch.setattr(DemoThrottle, "timer", staticmethod(lambda: time.time()))
    here, elsewhere = new_address(), new_address()
    with freeze_time("2026-12-28 12:00:00") as clock:
        for _ in range(20):
            assert start_demo(here).status_code == HTTPStatus.OK

        refused = start_demo(here)
        assert refused.status_code == HTTPStatus.TOO_MANY_REQUESTS
        assert refused.json() == {"detail": "Too many requests."}
        assert refused["Retry-After"] == "86400"
        assert User.objects.count() == 20
        assert start_demo(elsewhere).status_code == HTTPStatus.OK

        clock.tick(timedelta(hours=24) - timedelta(seconds=1))
        assert start_demo(here).status_code == HTTPStatus.TOO_MANY_REQUESTS
        clock.tick(timedelta(seconds=1))
        assert start_demo(here).status_code == HTTPStatus.OK


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(TESTING=False, ZEPTOMAIL_API_KEY="")
def test_starts_that_fail_count_and_sign_ups_do_not(clear_throttle_cache: Iterator[None]) -> None:
    store_cards()
    address = new_address()
    for number in range(3):
        made = Client().post(
            "/api/register/",
            {
                "username": f"visitor{number}",
                "email": f"visitor{number}@example.com",
                "password": "TestPass123!",
            },
            content_type="application/json",
            REMOTE_ADDR=address,
        )
        assert made.status_code == HTTPStatus.CREATED

    for _ in range(9):
        refused = start_demo(address, payload={})
        assert refused.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    with override_settings(DEMO_LIMIT=0):
        for _ in range(9):
            busy = start_demo(address)
            assert busy.json() == {"detail": "The demo is busy. Try again later."}
    for _ in range(2):
        assert start_demo(address).status_code == HTTPStatus.OK

    counted_out = start_demo(address)
    assert counted_out.status_code == HTTPStatus.TOO_MANY_REQUESTS
    assert counted_out.json() == {"detail": "Too many requests."}


@pytest.mark.django_db
@pytest.mark.parametrize("failure", REDIS_FAILURES)
def test_a_demo_is_refused_while_starts_cannot_be_counted(
    verified_user: AbstractUser, failure: str
) -> None:
    store_cards()
    client = Client()
    access, _ = login_and_get_tokens(client, verified_user.username, "testpass123")
    address = new_address()
    # a counted refusal first, in this thread, whose wait must not reach the next answer
    with override_settings(TESTING=False):
        for _ in range(20):
            start_demo(address, payload={})
        counted_out = start_demo(address)
    assert counted_out.status_code == HTTPStatus.TOO_MANY_REQUESTS
    assert counted_out["Retry-After"]

    logs = TestCase().assertLogs("apps.authentication.throttles", level="ERROR")
    with logs as captured, failing_redis(failure):
        refused = start_demo(address, client)

    assert refused.status_code == HTTPStatus.TOO_MANY_REQUESTS
    assert refused.json() == {"detail": "Too many requests."}
    assert not refused.has_header("Retry-After")
    assert_only_the_error_type_was_logged(captured.records, failure)
    assert not User.objects.filter(is_demo=True).exists()
    assert "refresh_token" not in refused.cookies
    profile = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access}")
    assert profile.status_code == HTTPStatus.OK
    renewed = client.post("/api/auth/refresh", content_type="application/json")
    assert renewed.status_code == HTTPStatus.OK
