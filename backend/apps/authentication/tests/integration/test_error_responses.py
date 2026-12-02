"""error response format tests for authentication endpoints.

tests authentication error responses and CSRF refusals:
- all errors use {"error": "message"} format for user-facing errors
- DEBUG=True adds {"detail": "..."} field for technical details
- DEBUG=False excludes {"detail": "..."} field (production mode)
- CSRF refusals use a fixed {"detail": "message"} body in every mode

these tests validate error responses across various HTTP status codes:
- 401 Unauthorized (invalid credentials)
- 403 Forbidden (email not verified)
- 409 Conflict (username/email exists)
- 429 Too Many Requests (rate limit exceeded)
- 400 Bad Request (invalid token).
"""

from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest
from django.test import override_settings

from apps.core.tests.test_helpers import get_csrf_token

if TYPE_CHECKING:
    from collections.abc import Iterator

    from django.test import Client

    from apps.users.models import User


# ============================================================================
# 401 Unauthorized error format tests
# ============================================================================


@pytest.mark.django_db
def test_401_invalid_credentials_uses_error_format(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that 401 responses for invalid credentials use {"error": "message"} format"""
    login_data = {
        "login": verified_user.username,
        "password": "wrongpassword",
    }

    response = api_client.post(
        "/api/token/",
        data=login_data,
        content_type="application/json",
    )

    assert response.status_code == HTTPStatus.UNAUTHORIZED
    data = response.json()

    # verify standardized error format
    assert "error" in data, "Response should contain 'error' field"
    assert isinstance(data["error"], str), "'error' field should be a string"
    assert "authenticate" in data["error"].lower() or "credentials" in data["error"].lower()


# ============================================================================
# 403 Forbidden error format tests
# ============================================================================


@pytest.mark.django_db
def test_403_email_not_verified_uses_error_format(
    api_client: Client,
    unverified_user: User,
) -> None:
    """test that 403 responses for unverified email use {"error": "message"} format"""
    login_data = {
        "login": unverified_user.username,
        "password": "testpass123",
    }

    response = api_client.post(
        "/api/token/",
        data=login_data,
        content_type="application/json",
    )

    assert response.status_code == HTTPStatus.FORBIDDEN
    data = response.json()

    # verify standardized error format
    assert "error" in data, "Response should contain 'error' field"
    assert isinstance(data["error"], str), "'error' field should be a string"
    assert "verify" in data["error"].lower() or "email" in data["error"].lower()

    # verify masked email is included for resend functionality
    assert "email" in data, "Response should contain 'email' field"
    assert "***@" in data["email"], "Email should be masked"
    assert data["email"].endswith(unverified_user.email.split("@")[1])


# ============================================================================
# 409 Conflict error format tests
# ============================================================================


@pytest.mark.django_db
def test_409_username_exists_uses_error_format(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that 409 responses for existing username use {"error": "message"} format"""
    register_data = {
        "username": verified_user.username,  # existing username
        "email": "newemail@example.com",
        "password": "TestPass123!",
    }

    response = api_client.post(
        "/api/register/",
        data=register_data,
        content_type="application/json",
    )

    assert response.status_code == HTTPStatus.CONFLICT
    data = response.json()

    # verify standardized error format
    assert "error" in data, "Response should contain 'error' field"
    assert isinstance(data["error"], str), "'error' field should be a string"
    assert "username" in data["error"].lower() or "exists" in data["error"].lower()


# ============================================================================
# 429 rate limit error format tests
# ============================================================================


@pytest.mark.enable_throttling
@pytest.mark.django_db
@override_settings(
    TESTING=False,  # required: TestAware throttles bypass when TESTING=True
    ZEPTOMAIL_API_KEY="",  # prevent real email sending (triggers dev_mode in adapters)
)
def test_429_rate_limit_uses_error_format(
    api_client: Client,
    verified_user: User,
    clear_throttle_cache: Iterator[None],
    enable_throttling_for_test: Iterator[None],
) -> None:
    """test that 429 responses for rate limit exceeded use error format.

    note: Django Ninja's built-in throttle returns {"detail": "..."} format,
    which differs from our custom {"error": "..."} format. this is acceptable
    as it's a framework response, not our code. we document this exception.
    """
    login_data = {
        "login": verified_user.username,
        "password": "testpass123",
    }

    # make 5 successful attempts to hit rate limit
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

    # Django Ninja throttle uses {"detail": "..."} format
    # this is framework behavior, documented as exception to our standard
    assert "detail" in data, "Django Ninja throttle response should contain 'detail' field"
    assert isinstance(data["detail"], str), "'detail' field should be a string"
    assert "too many" in data["detail"].lower() or "request" in data["detail"].lower()


# ============================================================================
# 400 Bad Request error format tests
# ============================================================================


@pytest.mark.django_db
def test_400_invalid_token_uses_error_format(
    api_client: Client,
) -> None:
    """test that 400 responses for invalid token use {"error": "message"} format"""
    # set an invalid refresh token cookie
    api_client.cookies["refresh_token"] = "invalid_token_value"

    # get CSRF token for refresh endpoint
    csrf_token = get_csrf_token(api_client)

    response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    data = response.json()

    # verify standardized error format
    assert "error" in data, "Response should contain 'error' field"
    assert isinstance(data["error"], str), "'error' field should be a string"
    assert "token" in data["error"].lower() or "invalid" in data["error"].lower()


# ============================================================================
# DEBUG mode detail field tests
# ============================================================================


@pytest.mark.django_db
@override_settings(DEBUG=True)
def test_debug_true_includes_detail_field_for_blacklisted_token(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that DEBUG=True includes {"detail": "..."} field for technical details"""
    # login to get tokens
    login_data = {
        "login": verified_user.username,
        "password": "testpass123",
    }
    login_response = api_client.post(
        "/api/token/",
        data=login_data,
        content_type="application/json",
    )
    assert login_response.status_code == HTTPStatus.OK

    # get CSRF token
    csrf_token = get_csrf_token(api_client)

    # first refresh succeeds and blacklists the old token
    first_refresh = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert first_refresh.status_code == HTTPStatus.OK

    # get the old refresh token that was just blacklisted
    # (the original token is now blacklisted after successful rotation)
    # we need to manually set it back to test blacklist error
    old_token = login_response.cookies["refresh_token"].value
    api_client.cookies["refresh_token"] = old_token

    # second refresh with blacklisted token should return 401 with detail
    second_refresh = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert second_refresh.status_code == HTTPStatus.UNAUTHORIZED
    data = second_refresh.json()

    # verify both error and detail fields present in DEBUG mode
    assert "error" in data, "Response should contain 'error' field"
    assert "detail" in data, "DEBUG=True should include 'detail' field"
    assert isinstance(data["error"], str), "'error' field should be a string"
    assert isinstance(data["detail"], str), "'detail' field should be a string"
    assert "revoked" in data["error"].lower() or "blacklist" in data["error"].lower()


@pytest.mark.django_db
@override_settings(DEBUG=False)
def test_debug_false_excludes_detail_field_for_blacklisted_token(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that DEBUG=False excludes {"detail": "..."} field (production mode)"""
    # login to get tokens
    login_data = {
        "login": verified_user.username,
        "password": "testpass123",
    }
    login_response = api_client.post(
        "/api/token/",
        data=login_data,
        content_type="application/json",
    )
    assert login_response.status_code == HTTPStatus.OK

    # get CSRF token
    csrf_token = get_csrf_token(api_client)

    # first refresh succeeds and blacklists the old token
    first_refresh = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert first_refresh.status_code == HTTPStatus.OK

    # get the old refresh token that was just blacklisted
    old_token = login_response.cookies["refresh_token"].value
    api_client.cookies["refresh_token"] = old_token

    # second refresh with blacklisted token should return 401 WITHOUT detail
    second_refresh = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert second_refresh.status_code == HTTPStatus.UNAUTHORIZED
    data = second_refresh.json()

    # verify only error field present in production mode
    assert "error" in data, "Response should contain 'error' field"
    assert "detail" not in data, "DEBUG=False should exclude 'detail' field"
    assert isinstance(data["error"], str), "'error' field should be a string"
    assert "revoked" in data["error"].lower() or "blacklist" in data["error"].lower()


# ============================================================================
# CSRF middleware error format tests
# ============================================================================


@pytest.mark.django_db
@pytest.mark.parametrize("debug", [False, True])
def test_csrf_error_has_fixed_detail_in_every_mode(debug: bool) -> None:
    from django.test import Client

    with override_settings(DEBUG=debug):
        client = Client(enforce_csrf_checks=True)
        response = client.post("/api/auth/refresh", content_type="application/json")
    assert response.status_code == 403
    assert response.json() == {"detail": "CSRF token missing or invalid."}
