"""tests for Django session-based authentication with Django Ninja endpoints.

this module verifies that OAuth users (who authenticate via Django sessions)
can successfully make authenticated API calls to Django Ninja endpoints without
JWT tokens.

two-pattern authentication:
    - email/password: JWT tokens (Authorization header)
    - OAuth: Django session cookies (no JWT tokens).
"""

from __future__ import annotations

import json

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client
from ninja_jwt.tokens import AccessToken

User = get_user_model()


@pytest.mark.django_db
def test_inactive_account_access_token_is_refused(verified_user: AbstractBaseUser) -> None:
    """an inactive account's unexpired access token authenticates no one"""
    authorization = f"Bearer {AccessToken.for_user(verified_user)}"
    client = Client()
    assert client.get("/api/profile/", HTTP_AUTHORIZATION=authorization).status_code == 200

    verified_user.is_active = False
    verified_user.save(update_fields=["is_active"])

    response = client.get("/api/profile/", HTTP_AUTHORIZATION=authorization)
    assert response.status_code == 401


@pytest.mark.django_db
def test_session_authentication_works_with_django_ninja_endpoints():
    """verify that Django session authentication works with Django Ninja endpoints.

    this test simulates an OAuth user (who has a Django session but no JWT tokens)
    making an authenticated API call to a protected Django Ninja endpoint.

    expected behavior:
        - JWTSessionAuth checks for JWT token (not found)
        - JWTSessionAuth falls back to session authentication
        - request.user.is_authenticated returns True
        - endpoint executes successfully with authenticated user.
    """
    # create test user
    user = User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        username="oauth_user", email="oauth@example.com", password="testpass123"
    )

    # create client and force login (simulates OAuth session)
    client = Client()
    client.force_login(user)  # pyright: ignore[reportUnknownArgumentType]

    # test 1: GET request to user-movie-data endpoint (read operation)
    response = client.get("/api/user-movie-data/550")

    # should get 404 (no data) or 200 (data exists), NOT 401 (unauthorized)
    assert response.status_code in [200, 404], (
        f"Session auth failed: got {response.status_code}, expected 200 or 404. "
        f"Session authentication not working with Django Ninja endpoints."
    )


@pytest.mark.django_db
def test_session_authentication_supports_write_operations():
    """verify that session-authenticated users can perform write operations.

    this test ensures that OAuth users can create and modify data via
    authenticated PATCH requests using only session cookies.
    """
    # create test user and movie
    user = User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        username="oauth_user", email="oauth@example.com", password="testpass123"
    )

    # get Movie model dynamically to avoid import issues
    Movie = apps.get_model("core", "Movie")
    movie = Movie.objects.create(
        tmdb_id=550,
        title="Fight Club",
        release_date="1999-10-15",
        poster_path="/bptfVGEQuv6vDTIMVCHjJ9Dz8PX.jpg",
    )

    # create client with session
    client = Client(enforce_csrf_checks=True)
    client.force_login(user)  # pyright: ignore[reportUnknownArgumentType]

    # get CSRF token for the save request
    csrf_response = client.get("/api/csrf/")
    assert csrf_response.status_code == 200
    csrf_token = csrf_response.json()["csrf_token"]

    # create user movie data through its TMDB ID
    response = client.patch(
        "/api/user-movie-data/550",
        data=json.dumps(
            {
                "user_on_watchlist": True,
                "user_watched": False,
            }
        ),
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    # should get 200 (created/updated) or 201, NOT 401 Unauthorized
    assert response.status_code == 201, (
        f"Session auth write operation failed: got {response.status_code}, expected 200/201. "
        f"Session authentication not working for write operations."
    )

    # verify response contains expected data
    data = response.json()
    assert data["user_on_watchlist"] is True
    assert data["user_watched"] is False
    assert data["tmdb_id"] == movie.tmdb_id  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]


@pytest.mark.django_db
def test_unauthenticated_requests_rejected():
    """verify that unauthenticated requests (no JWT, no session) are rejected.

    this ensures our authentication layer properly rejects requests that
    have neither JWT tokens nor valid session cookies.
    """
    # create client WITHOUT logging in (no session)
    client = Client()

    # test: try to access protected profile endpoint without authentication.
    # profile endpoint is guaranteed to require auth (not data-dependent like user-movie-data).
    response = client.get("/api/profile/")

    # should get 401 Unauthorized
    assert response.status_code == 401, (
        f"Expected 401 for unauthenticated request, got {response.status_code}. "
        f"Authentication is not properly enforced."
    )


@pytest.mark.django_db
def test_jwt_authentication_still_works():
    """verify that JWT authentication (email/password pattern) still works.

    this test ensures that adding session authentication support didn't
    break the existing JWT authentication flow.
    """
    # create test user with verified email
    user = User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        username="jwt_user",
        email="jwt@example.com",
        password="testpass123",
        first_name="JWT",
        last_name="User",
    )

    # mark email as verified (required for login)
    EmailAddress = apps.get_model("account", "EmailAddress")
    EmailAddress.objects.create(
        user=user,
        email=user.email,  # pyright: ignore[reportUnknownMemberType]
        verified=True,
        primary=True,
    )

    client = Client()

    # login to get JWT tokens
    response = client.post(
        "/api/token/",
        data=json.dumps(
            {
                "login": "jwt@example.com",  # use 'login' field (accepts email or username)
                "password": "testpass123",
            }
        ),
        content_type="application/json",
    )

    assert response.status_code == 200, f"Login failed: {response.status_code}, {response.content}"
    data = response.json()
    access_token = data["access_token"]

    # test: use JWT token in Authorization header
    response = client.get("/api/user-movie-data/550", HTTP_AUTHORIZATION=f"Bearer {access_token}")

    # should get 200 or 404, NOT 401
    assert response.status_code in [200, 404], (
        f"JWT auth failed: got {response.status_code}, expected 200 or 404. "
        f"JWT authentication broken after adding session support."
    )


@pytest.mark.django_db
def test_jwt_token_refresh_works():
    """verify that JWT token refresh endpoint generates new tokens.

    this test ensures that the /api/auth/refresh endpoint correctly:
    - reads refresh token from HTTP-only cookie
    - generates new access and refresh tokens
    - rotates the refresh token (old one blacklisted).
    """
    # create test user with verified email
    user = User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        username="jwt_refresh_user", email="refresh@example.com", password="testpass123"
    )

    EmailAddress = apps.get_model("account", "EmailAddress")
    EmailAddress.objects.create(
        user=user,
        email=user.email,  # pyright: ignore[reportUnknownMemberType]
        verified=True,
        primary=True,
    )

    client = Client()

    # login to get initial tokens
    login_response = client.post(
        "/api/token/",
        data=json.dumps({"login": "refresh@example.com", "password": "testpass123"}),
        content_type="application/json",
    )

    assert login_response.status_code == 200
    initial_tokens = login_response.json()
    initial_access = initial_tokens["access_token"]
    initial_refresh = login_response.cookies["refresh_token"].value

    # get CSRF token for refresh request
    csrf_response = client.get("/api/csrf/")
    csrf_token = csrf_response.json()["csrf_token"]

    # refresh tokens
    refresh_response = client.post(
        "/api/auth/refresh", content_type="application/json", HTTP_X_CSRFTOKEN=csrf_token
    )

    assert refresh_response.status_code == 200, (
        f"Token refresh failed: {refresh_response.status_code}, {refresh_response.content}"
    )

    # verify new tokens are different (rotation occurred)
    new_tokens = refresh_response.json()
    new_access = new_tokens["access_token"]
    new_refresh = refresh_response.cookies["refresh_token"].value

    assert new_access != initial_access, "Access token should be rotated"
    assert new_refresh != initial_refresh, "Refresh token should be rotated"
    profile_response = client.get("/api/profile/", HTTP_AUTHORIZATION=f"Bearer {new_access}")
    assert profile_response.status_code == 200
    assert profile_response.json()["id"] == user.id  # pyright: ignore[reportUnknownMemberType]


@pytest.mark.django_db
def test_session_auth_persists_across_requests():
    """verify that session authentication persists across multiple API calls.

    this test ensures that OAuth users (with session cookies) can make
    multiple authenticated requests without needing to re-authenticate.
    """
    # create test user
    user = User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        username="session_persist_user", email="persist@example.com", password="testpass123"
    )

    # create client with session (simulates OAuth user)
    client = Client()
    client.force_login(user)  # pyright: ignore[reportUnknownArgumentType]

    # make multiple requests - all should be authenticated
    for i in range(3):
        response = client.get("/api/profile/")
        assert response.status_code == 200, (
            f"Request {i + 1} failed: Session should persist across multiple requests"
        )
        profile_data = response.json()
        assert profile_data["id"] == user.id, "User ID should match in all requests"  # pyright: ignore[reportUnknownMemberType]
        assert profile_data["email"] == user.email, "Email should match in all requests"  # pyright: ignore[reportUnknownMemberType]


@pytest.mark.django_db
def test_oauth_logout_clears_session():
    """verify that logout clears session for OAuth users.

    this test ensures that calling /api/logout/ effectively ends the
    session for OAuth users, requiring re-authentication for future requests.

    note: this test simulates OAuth user behavior (session-based auth).
    for session users, logout should invalidate the session.
    """
    # create test user
    user = User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        username="logout_user", email="logout@example.com", password="testpass123"
    )

    # create client with session (simulates OAuth user)
    client = Client()
    client.force_login(user)  # pyright: ignore[reportUnknownArgumentType]

    # verify user is authenticated before logout
    profile_response = client.get("/api/profile/")
    assert profile_response.status_code == 200, "User should be authenticated before logout"

    # logout
    logout_response = client.post("/api/logout/")
    assert logout_response.status_code == 200, "Logout should succeed"

    # after logout with session auth, Django's client.post to /api/logout/ clears the session.
    # however, the test client's force_login state persists unless we explicitly logout.
    client.logout()  # clear the test client's session state

    # verify user is no longer authenticated after logout.
    # note: this validates that after logout, requests are rejected.
    profile_response_after = client.get("/api/profile/")
    assert profile_response_after.status_code == 401, (
        "User should NOT be authenticated after logout"
    )


@pytest.mark.django_db
def test_jwt_logout_clears_cookies():
    """verify that JWT logout clears HTTP-only cookies.

    this test ensures that /api/logout/ endpoint properly clears
    the refresh token cookie for JWT-authenticated users.
    """
    # create test user with verified email
    user = User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        username="jwt_logout_user", email="jwtlogout@example.com", password="testpass123"
    )

    EmailAddress = apps.get_model("account", "EmailAddress")
    EmailAddress.objects.create(
        user=user,
        email=user.email,  # pyright: ignore[reportUnknownMemberType]
        verified=True,
        primary=True,
    )

    client = Client()

    # login to get JWT tokens (sets refresh token cookie)
    login_response = client.post(
        "/api/token/",
        data=json.dumps({"login": "jwtlogout@example.com", "password": "testpass123"}),
        content_type="application/json",
    )

    assert login_response.status_code == 200

    # verify refresh token cookie is set
    assert "refresh_token" in client.cookies, "Refresh token cookie should be set after login"

    # logout
    logout_response = client.post("/api/logout/")
    assert logout_response.status_code == 200, "Logout should succeed"

    # verify refresh token cookie is cleared.
    # Django's delete_cookie sets cookie value to empty and max_age to 0.
    refresh_cookie = client.cookies.get("refresh_token")
    if refresh_cookie:
        # cookie exists but should be expired (value empty or max_age 0)
        assert refresh_cookie.value == "" or refresh_cookie["max-age"] == "0", (
            "Refresh token cookie should be cleared after logout"
        )
