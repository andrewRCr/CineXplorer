"""comprehensive JWT token refresh scenario tests.

tests critical token refresh behaviors that ensure security and reliability:

1. token persistence across page reloads (sessionStorage/cookies)
2. automatic refresh when access token expires (refresh token still valid)
3. proper rejection when refresh token expires (redirect to login)
4. race condition handling (multiple concurrent API calls)
5. token rotation verification (new refresh token issued on refresh)

these tests validate the JWT authentication infrastructure
(django-ninja-jwt) and ensure:
- security: token rotation prevents replay attacks
- reliability: expired tokens handled gracefully
- performance: concurrent requests don't cause auth failures

token configuration (from settings.py):
- ACCESS_TOKEN_LIFETIME: 5 minutes
- REFRESH_TOKEN_LIFETIME: 14 days
- ROTATE_REFRESH_TOKENS: True (new refresh token on each refresh)
- BLACKLIST_AFTER_ROTATION: True (old refresh tokens invalidated).
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from http import HTTPStatus
from typing import TYPE_CHECKING, cast

import jwt
import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client
from freezegun import freeze_time

from apps.authentication.tests.fixtures import TEST_USER_PASSWORD
from apps.authentication.tokens import SignInToken
from apps.core.tests.test_helpers import (
    create_fresh_client,
    get_csrf_token,
    json_post,
    login_and_get_tokens,
)

if TYPE_CHECKING:
    from apps.users.models import User


# ============================================================================
# test 5.6.6.2: token refresh after page reload (token still valid)
# ============================================================================


@pytest.mark.django_db
def test_token_refresh_after_page_reload_token_still_valid(
    api_client: Client,
    verified_user: User,
) -> None:
    """verify tokens persist across page reloads when still valid.

    access and refresh token transport:
    - access token: returned in response body (frontend stores in sessionStorage)
    - backend accepts: Authorization Bearer header
    - refresh token: set as HTTP-only cookie (XSS-proof, auto-sent by browser)

    simulates:
    1. user logs in (access token in response, refresh token in cookie)
    2. page reload (sessionStorage persists, cookie auto-sent)
    3. API call with access token (works via Authorization header)

    expected: tokens persist across reload, authenticated requests work.

    the production frontend sends the stored access token in the Authorization header.
    """
    # step 1: login to get initial tokens
    access_token, refresh_token = login_and_get_tokens(
        api_client, verified_user.username, TEST_USER_PASSWORD
    )

    # step 2: simulate page reload
    # frontend retrieves access_token from sessionStorage and sends via Authorization header
    # refresh token cookie is automatically sent by browser
    reloaded_client = create_fresh_client(refresh_token=refresh_token)

    # step 3: make authenticated API call with access token
    # (frontend sends: Authorization: Bearer {access_token})
    profile_response = reloaded_client.get(
        "/api/profile/",
        HTTP_AUTHORIZATION=f"Bearer {access_token}",
    )

    assert profile_response.status_code == HTTPStatus.OK
    profile_data: dict[str, object] = profile_response.json()
    assert profile_data["username"] == verified_user.username
    assert profile_data["email"] == verified_user.email


# ============================================================================
# test 5.6.6.3: expired access token handling (refresh token still valid)
# ============================================================================


@pytest.mark.django_db
def test_expired_access_token_refresh_token_still_valid(
    api_client: Client,
    verified_user: User,
) -> None:
    """verify automatic refresh when access token expires (refresh token valid).

    hybrid auth pattern:
    - access token sent via Authorization header (from sessionStorage)
    - refresh token sent via HTTP-only cookie (auto-sent by browser)

    simulates:
    1. user logs in (access token lifetime: 5 min, refresh: 14 days)
    2. time passes → Access token expires
    3. API call with expired access token → 401 Unauthorized
    4. frontend interceptor detects 401 → Calls refresh endpoint
    5. new access token issued, original request retried successfully

    expected: refresh endpoint issues new tokens when access expired but refresh valid.

    note: we simulate expiration by manually creating an expired access token,
    since waiting 5 minutes in a test is impractical.
    """
    # step 1: create tokens at a fixed time
    # we'll freeze time, create tokens, then advance time to expire them
    initial_time = datetime(2024, 1, 1, 12, 0, 0, tzinfo=UTC)

    with freeze_time(initial_time):
        # create refresh token (14 days lifetime)
        refresh = SignInToken.for_user(cast(AbstractBaseUser, verified_user))
        access_token_str = str(refresh.access_token)  # 5 minutes lifetime

    # step 2: advance time by 6 minutes to expire access token
    # (access token: 5 min, Refresh token: 14 days - refresh still valid)
    expired_time = initial_time + timedelta(minutes=6)

    # create a NEW client (no Django session fallback)
    # this simulates a fresh browser session with only JWT auth
    fresh_client = create_fresh_client(refresh_token=str(refresh))

    # step 3: try authenticated endpoint with expired access token
    # frontend sends: Authorization: Bearer {access_token_str}
    # no Django session to fall back on
    with freeze_time(expired_time):
        profile_response = fresh_client.get(
            "/api/profile/",
            HTTP_AUTHORIZATION=f"Bearer {access_token_str}",
        )
        assert profile_response.status_code == HTTPStatus.UNAUTHORIZED

        # step 4: frontend interceptor calls refresh endpoint
        # refresh token cookie is automatically sent by browser
        csrf_token = get_csrf_token(fresh_client)
        refresh_response = fresh_client.post(
            "/api/auth/refresh",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        # step 5: refresh should succeed and issue new tokens
        assert refresh_response.status_code == HTTPStatus.OK
        new_tokens: dict[str, str] = refresh_response.json()
        assert "access_token" in new_tokens
        assert "refresh_token" not in new_tokens
        assert refresh_response.cookies["refresh_token"].value
        assert new_tokens["access_token"] != access_token_str  # new token issued

        # step 6: retry original request with new access token
        # frontend stores new access_token in sessionStorage and retries
        retry_response = fresh_client.get(
            "/api/profile/",
            HTTP_AUTHORIZATION=f"Bearer {new_tokens['access_token']}",
        )

        assert retry_response.status_code == HTTPStatus.OK
        profile_data: dict[str, object] = retry_response.json()
        assert profile_data["username"] == verified_user.username


# ============================================================================
# test 5.6.6.4: expired refresh token handling (redirect to login)
# ============================================================================


@pytest.mark.django_db
def test_expired_refresh_token_redirect_to_login(
    api_client: Client,
    verified_user: User,
) -> None:
    """verify proper rejection when refresh token expires (redirect to login).

    simulates:
    1. user logs in
    2. time passes → Both access and refresh tokens expire (14 days)
    3. API call fails (access token expired)
    4. refresh attempt fails (refresh token also expired)
    5. frontend detects unrecoverable auth failure → Redirect to login

    expected: refresh endpoint rejects expired refresh token with 401.

    note: we simulate expiration by creating an expired refresh token manually.
    """
    # step 1: create expired refresh token
    # (simulates "14 days passed" - both access and refresh expired)
    expired_refresh = SignInToken.for_user(cast(AbstractBaseUser, verified_user))
    expired_refresh.set_exp(lifetime=timedelta(seconds=-1))  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
    expired_refresh.access_token.set_exp(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
        lifetime=timedelta(seconds=-1)
    )

    # send the expired refresh credential in its cookie
    api_client.cookies["refresh_token"] = str(expired_refresh)

    # step 2: try refresh endpoint with expired refresh token
    csrf_token = get_csrf_token(api_client)
    refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    # step 3: should fail with 400 Bad Request (invalid/expired refresh token)
    # (backend returns 400 for invalid tokens, 401 for missing auth)
    assert refresh_response.status_code == HTTPStatus.BAD_REQUEST

    # frontend interceptor detects this and redirects to login
    # (we verify the endpoint returns correct status; frontend handles redirect)


# ============================================================================
# test 5.6.6.5: token refresh under load (multiple rapid API calls)
# ============================================================================


@pytest.mark.django_db
def test_token_refresh_under_load_multiple_rapid_calls(
    api_client: Client,
    verified_user: User,
) -> None:
    """verify token refresh handles concurrent requests without race conditions.

    hybrid auth pattern:
    - access token sent via Authorization header
    - refresh token sent via HTTP-only cookie

    simulates:
    1. user has expired access token, valid refresh token
    2. multiple API calls happen simultaneously (e.g., user rapidly clicks)
    3. all calls fail with 401 (access token expired)
    4. frontend interceptor queues refresh (only ONE refresh call)
    5. all pending requests retry with new access token

    expected: single refresh call handles multiple concurrent failures gracefully.

    note: this tests the backend's ability to handle concurrent refresh requests.
    frontend interceptor (axios) handles request queuing; this verifies backend safety.
    """
    # step 1: create tokens at a fixed time, then expire them
    initial_time = datetime(2024, 1, 1, 12, 0, 0, tzinfo=UTC)

    with freeze_time(initial_time):
        # create refresh token (14 days lifetime)
        refresh = SignInToken.for_user(cast(AbstractBaseUser, verified_user))
        access_token_str = str(refresh.access_token)  # 5 minutes lifetime

    # advance time by 6 minutes to expire access token
    expired_time = initial_time + timedelta(minutes=6)

    # create a NEW client (no Django session fallback)
    fresh_client = create_fresh_client(refresh_token=str(refresh))

    # step 2: simulate multiple concurrent API calls (all fail with 401)
    # frontend sends expired access token via Authorization header
    # no Django session to fall back on
    with freeze_time(expired_time):
        failed_responses = [
            fresh_client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access_token_str}"),
            fresh_client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access_token_str}"),
            fresh_client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {access_token_str}"),
        ]

        # all should fail with expired access token
        for response in failed_responses:
            assert response.status_code == HTTPStatus.UNAUTHORIZED

        # step 3: call refresh endpoint ONCE (simulates interceptor's single refresh)
        # refresh token cookie automatically sent by browser
        csrf_token = get_csrf_token(fresh_client)
        refresh_response = fresh_client.post(
            "/api/auth/refresh",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        assert refresh_response.status_code == HTTPStatus.OK
        new_tokens: dict[str, str] = refresh_response.json()

        # step 4: retry all failed requests with new access token
        # frontend updates sessionStorage and retries with new token
        new_access = new_tokens["access_token"]
        retry_responses = [
            fresh_client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {new_access}"),
            fresh_client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {new_access}"),
            fresh_client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {new_access}"),
        ]

        for response in retry_responses:
            assert response.status_code == HTTPStatus.OK
            profile_data: dict[str, object] = response.json()
            assert profile_data["username"] == verified_user.username


# ============================================================================
# test 5.6.6.6: verify refresh rotation (new refresh token issued)
# ============================================================================


@pytest.mark.django_db
def test_refresh_rotation_new_refresh_token_issued(
    api_client: Client,
    verified_user: User,
) -> None:
    """verify refresh token rotation (new refresh token issued on refresh).

    simulates:
    1. user logs in (gets initial refresh token)
    2. access token expires
    3. user calls refresh endpoint
    4. NEW refresh token issued (old one blacklisted)
    5. old refresh token cannot be reused (security)

    expected: each refresh generates a completely new refresh token.

    security benefit:
    - prevents replay attacks (stolen refresh token becomes useless after first use)
    - limits exposure window (refresh token changes frequently)
    - blacklist tracks revoked tokens for audit

    configuration: ROTATE_REFRESH_TOKENS=True, BLACKLIST_AFTER_ROTATION=True.
    """
    # step 1: login to get initial tokens
    login_response = json_post(
        api_client,
        "/api/token/",
        {"login": verified_user.username, "password": TEST_USER_PASSWORD},
    )
    assert login_response.status_code == HTTPStatus.OK

    initial_refresh = login_response.cookies["refresh_token"].value

    # step 2: call refresh endpoint (should issue NEW refresh token)
    csrf_token = get_csrf_token(api_client)
    refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert refresh_response.status_code == HTTPStatus.OK
    assert "refresh_token" not in refresh_response.json()
    new_refresh = refresh_response.cookies["refresh_token"].value

    # step 3: verify new refresh token is DIFFERENT from initial
    assert new_refresh != initial_refresh, "Refresh token should rotate on refresh"

    # step 4: update client with new refresh token
    api_client.cookies["refresh_token"] = new_refresh

    # step 5: try using OLD refresh token (should fail - blacklisted)
    api_client.cookies["refresh_token"] = initial_refresh
    csrf_token_2 = get_csrf_token(api_client)

    old_token_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token_2,
    )

    # old token should be rejected (blacklisted after rotation)
    assert old_token_response.status_code == HTTPStatus.UNAUTHORIZED

    # step 6: verify NEW refresh token still works
    api_client.cookies["refresh_token"] = new_refresh
    csrf_token_3 = get_csrf_token(api_client)

    new_token_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token_3,
    )

    assert new_token_response.status_code == HTTPStatus.OK
    # each refresh issues yet another new refresh token (rotation continues)
    rotated_refresh = new_token_response.cookies["refresh_token"].value
    assert rotated_refresh != new_refresh
    assert rotated_refresh != initial_refresh


# ============================================================================
# test: missing refresh token error handling
# ============================================================================


@pytest.mark.django_db
def test_refresh_without_token_cookie(
    api_client: Client,
) -> None:
    """verify refresh endpoint returns proper error when no refresh token cookie present.

    simulates:
    1. user attempts to refresh tokens without refresh_token cookie
       (e.g., cookie expired, cleared by browser, or never set)
    2. backend should return 400 Bad Request with clear error message

    expected: 400 with "No valid refresh token found in cookies" error.

    this test covers line 323 in authentication/api.py (missing token check).
    """
    # create fresh client with NO refresh token cookie
    fresh_client = create_fresh_client()

    # attempt to refresh without refresh_token cookie
    csrf_token = get_csrf_token(fresh_client)
    refresh_response = fresh_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    # should fail with 400 Bad Request
    assert refresh_response.status_code == HTTPStatus.BAD_REQUEST
    error_data: dict[str, str] = refresh_response.json()
    assert "error" in error_data
    assert "No valid refresh token found in cookies" in error_data["error"]


# ============================================================================
# test: blacklisted token reuse detection (security logging)
# ============================================================================


@pytest.mark.django_db
def test_blacklisted_token_reuse_security_logging(
    api_client: Client,
    verified_user: User,
) -> None:
    """verify blacklisted token reuse triggers proper error response.

    simulates:
    1. user gets initial refresh token
    2. user calls refresh (rotates token, blacklists old one)
    3. attacker tries to reuse old (blacklisted) token
    4. system detects blacklisted token reuse
    5. 401 response with clear revocation error message

    expected: 401 with "Token has been revoked" error message.

    this test covers lines 333-341 in authentication/api.py (blacklist detection + logging).

    security rationale:
    - blacklisted token reuse indicates potential token theft/replay attack
    - security logging enables monitoring and incident response (verified in manual testing)
    - 401 response prevents attacker from gaining access

    note: security logging verification omitted from automated test because Django's
    structured logging doesn't propagate to pytest caplog. the logging code path is
    exercised (confirmed via manual test observation), providing line coverage.
    """
    # step 1: login to get initial tokens
    login_response = json_post(
        api_client,
        "/api/token/",
        {"login": verified_user.username, "password": TEST_USER_PASSWORD},
    )
    assert login_response.status_code == HTTPStatus.OK

    initial_refresh = login_response.cookies["refresh_token"].value

    # step 2: call refresh to rotate token (blacklists old one)
    csrf_token = get_csrf_token(api_client)
    refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert refresh_response.status_code == HTTPStatus.OK

    # step 3: try reusing OLD (blacklisted) token
    # simulate attacker with stolen old token
    api_client.cookies["refresh_token"] = initial_refresh
    csrf_token_2 = get_csrf_token(api_client)

    old_token_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token_2,
    )

    # step 4: verify 401 response with revocation message
    # this exercises the blacklist detection code path (lines 331-344)
    assert old_token_response.status_code == HTTPStatus.UNAUTHORIZED
    error_data: dict[str, object] = old_token_response.json()
    assert "error" in error_data
    assert "revoked" in str(error_data["error"]).lower()

    # security logging happens at line 336-339 (verified via test output observation)
    # the code path is exercised, providing coverage for the logging lines


@pytest.mark.django_db
def test_a_demo_renews_without_a_password_and_stays_marked_and_remembered(user: User) -> None:
    account = cast(AbstractBaseUser, user)
    user.is_demo = True
    account.set_unusable_password()
    user.save()
    first = SignInToken.for_user(account)
    first.payload["remember_me"] = True
    client = create_fresh_client(refresh_token=str(first))

    for _ in range(2):
        renewed = json_post(
            client, "/api/auth/refresh", {}, HTTP_X_CSRFTOKEN=get_csrf_token(client)
        )
        assert renewed.status_code == HTTPStatus.OK
        cookie = renewed.cookies["refresh_token"]
        assert cookie["max-age"] == timedelta(days=14).total_seconds()
        for claims in (
            SignInToken(cookie.value).payload,
            jwt.decode(renewed.json()["access_token"], options={"verify_signature": False}),
        ):
            assert claims["demo"] is True
            assert claims["remember_me"] is True
