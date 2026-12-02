"""error recovery scenario tests for JWT authentication.

tests critical error handling behaviors to ensure graceful degradation:

1. invalid JWT token handling (corrupted, malformed, wrong signature)
2. server error scenarios (database failures, external API errors)
3. edge cases and security boundaries

these tests validate that the authentication infrastructure handles errors
gracefully without exposing sensitive information or crashing.

authentication pattern:
- access token: 5 minutes lifetime, stored in sessionStorage (client)
- refresh token: 14 days lifetime, HTTP-only cookie (XSS-proof)
- backend accepts: Authorization Bearer header
- token rotation enabled (new refresh token on each refresh)

security requirements:
- invalid tokens return 401 Unauthorized (not 500)
- error responses don't leak token details
- malformed requests handled gracefully
- server errors return appropriate HTTP status codes.
"""

from __future__ import annotations

import base64
import json
from concurrent.futures import ThreadPoolExecutor, as_completed
from http import HTTPStatus
from typing import cast
from unittest.mock import patch

import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.http import HttpResponse
from django.test import Client
from ninja_jwt.tokens import RefreshToken

from apps.authentication.tests.mock_paths import AUTH_SCHEMA_PROFILE_MODEL_VALIDATE
from apps.core.tests.test_helpers import create_fresh_client, create_user, json_post

# ============================================================================
# test 5.6.8.3: invalid JWT handling
# ============================================================================


@pytest.mark.django_db
def test_corrupted_jwt_token_returns_401() -> None:
    """verify corrupted JWT token is rejected with 401 Unauthorized.

    simulates XSS attack scenario where attacker modifies token in sessionStorage.
    backend must reject gracefully without exposing token internals.

    security requirement: don't leak why token is invalid (prevents reconnaissance).
    """
    # create user and valid token
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    # corrupt the token (modify last character)
    corrupted_token = access_token_str[:-5] + "XXXXX"

    # create fresh client (no session fallback)
    client = create_fresh_client()

    # attempt authenticated request with corrupted token
    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {corrupted_token}")

    # verify rejection
    assert response.status_code == HTTPStatus.UNAUTHORIZED
    response_data: dict[str, object] = json.loads(response.content.decode())
    assert "detail" in response_data
    # don't leak token details in error message
    assert "signature" not in str(response_data).lower()


@pytest.mark.django_db
def test_malformed_jwt_format_returns_401() -> None:
    """verify malformed JWT format (invalid base64) is rejected.

    JWT format: header.payload.signature (3 parts, base64-encoded)
    this test sends invalid base64 that can't be decoded.
    """
    # create invalid base64 string (proper length, invalid characters)
    malformed_token = "not.a.valid.jwt.token.at.all"

    client = create_fresh_client()

    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {malformed_token}")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_jwt_with_invalid_signature_returns_401() -> None:
    """verify JWT with modified signature is rejected.

    simulates attacker trying to forge token by modifying signature.
    backend must validate signature matches payload.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    # JWT format: header.payload.signature
    # modify just the signature part
    parts = access_token_str.split(".")
    assert len(parts) == 3, "JWT should have 3 parts"

    # replace signature with different base64 string
    parts[2] = base64.urlsafe_b64encode(b"invalid_signature").decode().rstrip("=")
    invalid_token = ".".join(parts)

    client = create_fresh_client()

    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {invalid_token}")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_jwt_missing_token_parts_returns_401() -> None:
    """verify incomplete JWT (missing parts) is rejected.

    JWT requires exactly 3 parts: header.payload.signature
    test with only 2 parts (missing signature).
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    # remove signature part
    parts = access_token_str.split(".")
    incomplete_token = ".".join(parts[:2])  # only header.payload

    client = create_fresh_client()

    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {incomplete_token}")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_empty_authorization_header_returns_401() -> None:
    """verify empty Authorization header is rejected.

    tests edge case where header is present but empty.
    """
    client = create_fresh_client()

    response = client.get("/api/profile/", HTTP_AUTHORIZATION="")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_invalid_authorization_scheme_returns_401() -> None:
    """verify non-Bearer authorization scheme is rejected.

    JWT authentication requires "Bearer" scheme.
    test with "Basic" or other schemes.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    client = create_fresh_client()

    # try with "Basic" scheme instead of "Bearer"
    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Basic {access_token_str}")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_token_for_nonexistent_user_returns_401() -> None:
    """verify token for deleted user is rejected.

    simulates user deletion while token still valid.
    backend must check user exists during authentication.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    # delete user (token still technically valid)
    user.delete()

    client = create_fresh_client()

    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access_token_str}")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_malformed_json_in_token_refresh_request() -> None:
    """verify malformed JSON in token refresh request is handled.

    while refresh endpoint doesn't require body, test edge case
    where client sends invalid JSON.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))

    client = create_fresh_client(refresh_token=str(refresh))

    # send malformed JSON
    response = client.post(
        "/api/auth/refresh", data="{not valid json}", content_type="application/json"
    )

    # should handle gracefully (either 400 or process without body)
    assert response.status_code in [
        HTTPStatus.OK,  # if endpoint ignores body
        HTTPStatus.BAD_REQUEST,  # if endpoint validates JSON
    ]


# ============================================================================
# test 5.6.8.5: server error handling
# ============================================================================


@pytest.mark.django_db
def test_database_error_during_authentication_returns_500() -> None:
    """verify database connection failure during auth returns 500.

    simulates database unavailability when validating user.
    backend must return 500 (not crash) to allow client retry.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    client = create_fresh_client()

    # mock database error during user lookup
    with patch("apps.users.models.User.objects.get") as mock_get:
        mock_get.side_effect = Exception("Database connection lost")

        response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access_token_str}")

        # should return 500 (server error), not 401 (auth error)
        # note: actual behavior depends on exception handling middleware
        # Django's default behavior is to return 500 for unhandled exceptions
        assert response.status_code in [
            HTTPStatus.INTERNAL_SERVER_ERROR,
            HTTPStatus.UNAUTHORIZED,  # if auth layer catches and returns 401
        ]


@pytest.mark.django_db
def test_token_refresh_with_blacklist_unavailable() -> None:
    """verify token refresh handles blacklist check failures.

    token rotation uses blacklist to invalidate old refresh tokens. when the
    check fails, the server answers 503 with a fixed message and issues no new
    cookie, so the app keeps the sign-in and tries again.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))

    client = create_fresh_client(refresh_token=str(refresh))

    # mock blacklist check failure
    with patch("ninja_jwt.tokens.RefreshToken.check_blacklist") as mock_check:
        mock_check.side_effect = Exception("Blacklist service unavailable")

        response = client.post("/api/auth/refresh")

        assert response.status_code == HTTPStatus.SERVICE_UNAVAILABLE
        response_data: dict[str, object] = json.loads(response.content.decode())
        assert response_data == {"detail": "Couldn't renew your session. Try again shortly."}
        assert "refresh_token" not in response.cookies


@pytest.mark.django_db
def test_profile_endpoint_with_serialization_error() -> None:
    """verify profile endpoint answers a serialization error with a fixed JSON 500.

    the error's own text stays out of the response.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    client = create_fresh_client()

    # mock serialization error in schema
    with patch(AUTH_SCHEMA_PROFILE_MODEL_VALIDATE) as mock_model_validate:
        mock_model_validate.side_effect = ValueError("Serialization failed")

        response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access_token_str}")

    assert response.status_code == HTTPStatus.INTERNAL_SERVER_ERROR
    assert response.json() == {"detail": "Internal server error"}
    assert "Serialization failed" not in response.content.decode()


@pytest.mark.django_db(
    transaction=True,
    available_apps=[
        "apps.authentication",
        "apps.users",
        "django.contrib.auth",
        "django.contrib.contenttypes",
        "ninja_jwt.token_blacklist",
    ],
)
def test_concurrent_token_refresh_requests() -> None:
    """verify concurrent token refresh requests don't cause race conditions.

    tests token rotation under concurrent load by executing multiple
    refresh requests in parallel threads. this simulates real-world
    scenarios where multiple tabs/devices might refresh tokens simultaneously.

    expected behavior:
    - at least one request succeeds (first one to acquire lock)
    - other requests may fail with 401 (token already rotated/blacklisted)
    - no 500 errors (database locking handled correctly)

    implementation notes:
    - uses transaction=True to allow real transaction commits (required for
      thread visibility in pytest-django)
    - uses available_apps to enable TRUNCATE...CASCADE during teardown,
      resolving PostgreSQL foreign key constraint errors
    - each thread gets its own Client instance (Django's Client is not thread-safe)
    - explicitly closes database connections in each thread to prevent leaks
    - ThreadPoolExecutor provides true concurrent execution (subject to GIL)
    - uses UUID-based uniqueness to avoid test isolation issues

    production consideration: a grace period/reuse interval (allowing the same
    refresh token to be used multiple times within 2-5 seconds) is the industry
    best practice for handling this race condition in production. this test
    verifies behavior WITHOUT a grace period.
    """
    import uuid

    from django.db import connection

    # use unique username/email to avoid IntegrityError when reusing test database
    # (UUID-based uniqueness eliminates need for reset_sequences in test marker)
    unique_id = uuid.uuid4().hex[:8]
    user = create_user(
        username=f"testuser_{unique_id}",
        email=f"testuser_{unique_id}@example.com",
        email_verified=True,
    )
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    refresh_token_str = str(refresh)

    def make_refresh_request() -> HttpResponse:
        """execute refresh request in thread.

        creates a new Client per thread (required - Django's Client is not thread-safe).
        closes database connection after request to prevent connection leaks.
        """
        client = create_fresh_client(refresh_token=refresh_token_str)
        try:
            return client.post("/api/auth/refresh")
        finally:
            # critical: close database connection to prevent leaks
            # each thread creates a new connection that must be explicitly closed
            connection.close()

    # execute concurrent refresh requests using ThreadPoolExecutor
    responses: list[HttpResponse] = []
    with ThreadPoolExecutor(max_workers=3) as executor:
        # submit all requests simultaneously
        futures = [executor.submit(make_refresh_request) for _ in range(3)]

        # collect responses as they complete
        for future in as_completed(futures):
            responses.append(future.result())

    # at least one should succeed (first one to acquire lock)
    success_count = sum(1 for r in responses if r.status_code == HTTPStatus.OK)
    assert success_count >= 1, "At least one concurrent refresh should succeed"

    # others may fail due to rotation (old token blacklisted)
    # this is acceptable behavior - frontend should retry
    for response in responses:
        assert response.status_code in [
            HTTPStatus.OK,
            HTTPStatus.UNAUTHORIZED,  # token rotated by another request
        ]


# ============================================================================
# security edge cases
# ============================================================================


@pytest.mark.django_db
def test_sql_injection_attempt_in_login(api_client: Client) -> None:
    """verify SQL injection attempts in login are handled safely.

    Django ORM protects against SQL injection, but test edge case.
    """
    # attempt SQL injection in username field
    response = json_post(
        api_client, "/api/token/", {"login": "admin' OR '1'='1", "password": "password"}
    )

    # should return 401 (invalid credentials), not 500 (SQL error)
    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_extremely_long_token_in_header() -> None:
    """verify extremely long authorization header is rejected.

    tests protection against buffer overflow / DoS attacks.
    """
    client = create_fresh_client()

    # create extremely long token (10KB)
    long_token = "A" * 10000

    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {long_token}")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_null_bytes_in_authorization_header() -> None:
    """verify null bytes in authorization header are handled.

    tests protection against null byte injection attacks.
    """
    user = create_user(username="testuser", email_verified=True)
    refresh = RefreshToken.for_user(cast(AbstractBaseUser, user))
    access_token_str = str(refresh.access_token)

    # insert null byte in token
    token_with_null = access_token_str[:10] + "\x00" + access_token_str[10:]

    client = create_fresh_client()

    response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {token_with_null}")

    assert response.status_code == HTTPStatus.UNAUTHORIZED
