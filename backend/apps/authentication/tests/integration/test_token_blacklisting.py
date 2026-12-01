"""token blacklisting tests for authentication endpoints.

tests the token rotation and blacklisting implementation from Task 4:
- token refresh succeeds on first use (rotation generates new tokens)
- old refresh token is blacklisted after rotation
- reusing old token returns 401 with "revoked" error message
- new refresh token continues to work after old one blacklisted
- blacklist database tables track revoked and outstanding tokens

token rotation security (BLACKLIST_AFTER_ROTATION):
- each refresh generates a completely new refresh token
- old refresh token is automatically blacklisted
- prevents token reuse attacks (stolen token detection)
- outstanding tokens table tracks all issued tokens for audit.
"""

from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest
from ninja_jwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from apps.core.tests.test_helpers import get_csrf_token

if TYPE_CHECKING:
    from django.test import Client

    from apps.users.models import User


# ============================================================================
# token rotation flow tests
# ============================================================================


@pytest.mark.django_db
def test_first_token_refresh_succeeds(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that first token refresh succeeds and issues new tokens"""
    # login to get initial refresh token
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

    # extract initial tokens from response
    initial_tokens = login_response.json()
    initial_access = initial_tokens["access_token"]
    initial_refresh = login_response.cookies["refresh_token"].value

    # get CSRF token for refresh endpoint
    csrf_token = get_csrf_token(api_client)

    # refresh token - should succeed
    refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert refresh_response.status_code == HTTPStatus.OK

    # verify new tokens issued
    new_tokens = refresh_response.json()
    new_access = new_tokens["access_token"]
    new_refresh = refresh_response.cookies["refresh_token"].value
    assert "refresh_token" not in new_tokens
    assert refresh_response.cookies["refresh_token"]["httponly"] is True

    # new tokens should be different from initial tokens
    assert new_access != initial_access, "Access token should be rotated"
    assert new_refresh != initial_refresh, "Refresh token should be rotated"

    # renewal returns access metadata; the access token authorizes the same user's profile
    assert new_tokens["expires_in"] == 300
    assert isinstance(new_tokens["issued_at"], str)
    profile = api_client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {new_access}")
    assert profile.status_code == HTTPStatus.OK
    assert profile.json()["id"] == verified_user.id
    assert profile.json()["email_verified"] is True


@pytest.mark.django_db
def test_reusing_old_refresh_token_returns_401(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that reusing old refresh token after rotation returns 401 Unauthorized"""
    # login to get initial tokens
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

    # first refresh - should succeed and blacklist old token
    first_refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert first_refresh_response.status_code == HTTPStatus.OK

    # attempt to reuse the ORIGINAL refresh token (now blacklisted).
    # we need to manually set the old refresh token cookie.
    initial_refresh = login_response.cookies["refresh_token"].value
    api_client.cookies["refresh_token"] = initial_refresh

    # second refresh attempt with old token - should fail
    reuse_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert reuse_response.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_blacklisted_token_error_includes_revoked_message(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that error response includes 'revoked' message for blacklisted token"""
    # login to get initial tokens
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
    initial_refresh = login_response.cookies["refresh_token"].value

    # get CSRF token
    csrf_token = get_csrf_token(api_client)

    # first refresh - blacklists old token
    first_refresh = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert first_refresh.status_code == HTTPStatus.OK

    # manually set old token cookie
    api_client.cookies["refresh_token"] = initial_refresh

    # attempt reuse - should get revoked error
    reuse_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert reuse_response.status_code == HTTPStatus.UNAUTHORIZED

    error_data = reuse_response.json()
    assert "error" in error_data
    error_message = error_data["error"].lower()
    assert "revoked" in error_message, (
        f"Error message should mention 'revoked': {error_data['error']}"
    )


@pytest.mark.django_db
def test_new_refresh_token_works_after_old_blacklisted(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that new refresh token continues to work after old one blacklisted"""
    # login to get initial tokens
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

    # first refresh - should succeed and issue NEW tokens
    first_refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert first_refresh_response.status_code == HTTPStatus.OK
    first_new_tokens = first_refresh_response.json()

    # note: the NEW refresh token is automatically set as cookie by the endpoint.
    # we don't need to manually set it - it's already in the client's cookies.

    # second refresh with NEW token - should also succeed
    second_refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert second_refresh_response.status_code == HTTPStatus.OK
    second_new_tokens = second_refresh_response.json()

    # verify continuous rotation works
    assert second_new_tokens["access_token"] != first_new_tokens["access_token"]
    assert (
        second_refresh_response.cookies["refresh_token"].value
        != first_refresh_response.cookies["refresh_token"].value
    )


# ============================================================================
# database blacklist table tests
# ============================================================================


@pytest.mark.django_db
def test_blacklist_table_contains_revoked_token(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that database blacklist table contains entry for revoked token"""
    # clear any existing entries for THIS USER only (avoid affecting other tests)
    OutstandingToken.objects.filter(user=verified_user).delete()

    # login to get initial tokens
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

    # verify refresh token cookie was set
    assert "refresh_token" in api_client.cookies, "Login should set refresh_token cookie"

    # get CSRF token
    csrf_token = get_csrf_token(api_client)

    # count blacklist entries for THIS USER before refresh
    initial_user_blacklist = BlacklistedToken.objects.filter(token__user=verified_user).count()

    # refresh token - this should blacklist the old one
    refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert refresh_response.status_code == HTTPStatus.OK

    # verify blacklist entry was created for THIS USER
    final_user_blacklist = BlacklistedToken.objects.filter(token__user=verified_user).count()
    assert final_user_blacklist > initial_user_blacklist, (
        "Blacklist table should contain entry for revoked token"
    )


@pytest.mark.django_db
def test_outstanding_tokens_table_tracks_issued_tokens(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that database outstanding tokens table tracks all issued tokens"""
    # clear any existing tokens for clean test
    OutstandingToken.objects.filter(user=verified_user).delete()

    # login to get initial tokens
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

    # verify outstanding token created for login
    outstanding_after_login = OutstandingToken.objects.filter(user=verified_user).count()
    assert outstanding_after_login == 1, "Login should create 1 outstanding token"

    # get CSRF token
    csrf_token = get_csrf_token(api_client)

    # refresh token - creates new outstanding token
    refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert refresh_response.status_code == HTTPStatus.OK

    # verify outstanding token count increased
    outstanding_after_refresh = OutstandingToken.objects.filter(user=verified_user).count()
    assert outstanding_after_refresh == 2, "Refresh should create new outstanding token (2 total)"

    # refresh again - creates another outstanding token
    second_refresh_response = api_client.post(
        "/api/auth/refresh",
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert second_refresh_response.status_code == HTTPStatus.OK

    # verify all tokens tracked
    outstanding_after_second_refresh = OutstandingToken.objects.filter(user=verified_user).count()
    assert outstanding_after_second_refresh == 3, (
        "Second refresh should create 3rd outstanding token"
    )

    # verify tokens belong to correct user
    user_tokens = OutstandingToken.objects.filter(user=verified_user)
    for token in user_tokens:
        assert token.user == verified_user, "All tokens should belong to test user"
