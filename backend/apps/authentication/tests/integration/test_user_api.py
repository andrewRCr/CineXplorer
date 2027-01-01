"""tests for the user API.

rate limiting tests:
    by default, all tests bypass throttling using DummyCache (configured in conftest.py).
    this enables fast test execution while still testing business logic.

    to test rate limiting behavior, use @pytest.mark.enable_throttling decorator:

Example:
        @pytest.mark.enable_throttling
        def test_login_rate_limiting(clear_throttle_cache):
            # This test will use real throttling (LocMemCache)
            for i in range(5):
                response = client.post('/api/token/', data)
                assert response.status_code == 200
            # 6th attempt should be throttled
            response = client.post('/api/token/', data)
            assert response.status_code == 429

    available fixtures:
        - clear_throttle_cache: clears cache before/after test (use with enable_throttling)
        - enable_throttling_for_test: auto-applied to tests with enable_throttling marker

    see conftest.py for full fixture documentation.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import TYPE_CHECKING, cast

import pytest
from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model

from apps.authentication.schemas import PASSWORD_MIN_LENGTH
from apps.authentication.tests.fixtures import create_register_payload
from apps.authentication.tokens import SignInToken
from apps.core.tests.test_helpers import HTTPStatus, create_user, get_csrf_token, json_post
from apps.demo.tests.test_helpers import make_demo

if TYPE_CHECKING:
    from django.contrib.auth.base_user import AbstractBaseUser
    from django.http import HttpResponse
    from django.test import Client

    from apps.users.models import User

# Django Ninja endpoints (use direct paths, not reverse() for Django Ninja)
CREATE_USER_URL: str = "/api/register/"
TOKEN_URL: str = "/api/token/"
ME_URL: str = "/api/profile/"


# =========================
# fixtures
# =========================


@pytest.fixture
def authenticated_user(api_client: Client) -> tuple[Client, User]:
    """create a user and authenticate them, returning (client, user).

    the client has JWT cookies set and is ready for authenticated requests.
    """
    from apps.core.tests.test_helpers import authenticate_client

    user = create_user(
        username="privateUser",
        email="private@example.com",
        password="testpass123",
        first_name="Private",
        last_name="User",
    )  # create_user() creates verified email by default

    # authenticate client (handles hybrid auth pattern automatically)
    authenticate_client(api_client, "privateUser", "testpass123")

    return api_client, user


@pytest.fixture
def registered_user(api_client: Client) -> tuple[Client, dict[str, str]]:
    """register a new user via the API and return (client, user_data).

    marks the email as verified to allow login. supports --reuse-db flag.
    """
    user_data = {
        "username": "testuser",
        "email": "test@example.com",
        "password": "testpass123",
        "first_name": "Test",
        "last_name": "User",
    }
    json_post(api_client, CREATE_USER_URL, cast(dict[str, object], user_data))

    # mark email as verified for the test user to allow login.
    # use get_or_create + update to support --keepdb flag (reusing test database).
    user = get_user_model().objects.get(email=user_data["email"])
    email_address, created = EmailAddress.objects.get_or_create(
        user=user,
        email=user.email,  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]  # _UserModel has email attribute
        defaults={"verified": True, "primary": True},
    )
    # if EmailAddress already existed (from previous test run), ensure it's verified
    if not created and not email_address.verified:
        email_address.verified = True
        email_address.save()

    return api_client, user_data


# =========================
# public user API tests
# =========================


@pytest.mark.django_db
def test_create_user_success(api_client: Client) -> None:
    """tests creating a user; case: successful"""
    payload = create_register_payload()
    res = json_post(api_client, CREATE_USER_URL, cast(dict[str, object], payload))

    assert res.status_code == HTTPStatus.CREATED
    user: User = get_user_model().objects.get(username=payload["username"])  # pyright: ignore[reportAssignmentType]
    assert user.check_password(payload["password"])  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
    content_str: str = res.content.decode(res.charset or "utf-8")
    assert "password" not in content_str


@pytest.mark.django_db
def test_user_with_username_exists_error(api_client: Client) -> None:
    """tests that an error is returned if user with same username already exists"""
    control_payload = create_register_payload()
    test_payload = create_register_payload(email="differentEmail@example.com")

    create_user(**control_payload)
    res = json_post(api_client, CREATE_USER_URL, cast(dict[str, object], test_payload))

    assert res.status_code == HTTPStatus.CONFLICT
    user_exists = get_user_model().objects.filter(email=test_payload["email"]).exists()
    assert not user_exists


@pytest.mark.django_db
def test_user_with_same_email_exists_error(api_client: Client) -> None:
    """tests that an error is returned if user with same email already exists"""
    control_payload = create_register_payload()
    test_payload = create_register_payload(username="differentUsername")

    create_user(**control_payload)
    res = json_post(api_client, CREATE_USER_URL, cast(dict[str, object], test_payload))

    assert res.status_code == HTTPStatus.CONFLICT
    user_exists = get_user_model().objects.filter(username=test_payload["username"]).exists()
    assert not user_exists


@pytest.mark.django_db
def test_user_with_same_email_in_another_case_exists_error(api_client: Client) -> None:
    """an email that differs from an existing account's only in case is already taken"""
    create_user(**create_register_payload(email="Taken@Example.com"))
    test_payload = create_register_payload(username="differentUsername", email="taken@EXAMPLE.com")
    res = json_post(api_client, CREATE_USER_URL, cast(dict[str, object], test_payload))

    assert res.status_code == HTTPStatus.CONFLICT
    user_exists = get_user_model().objects.filter(username=test_payload["username"]).exists()
    assert not user_exists


@pytest.mark.django_db
def test_registration_stores_email_in_lowercase(api_client: Client) -> None:
    """registration stores the address in lowercase on the user and on its email record"""
    payload = create_register_payload(email="Mixed.Case@Example.COM")
    res = json_post(api_client, CREATE_USER_URL, cast(dict[str, object], payload))

    assert res.status_code == HTTPStatus.CREATED
    assert json.loads(res.content)["email"] == "mixed.case@example.com"
    user = get_user_model().objects.get(username=payload["username"])
    assert user.email == "mixed.case@example.com"  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
    assert EmailAddress.objects.get(user=user).email == "mixed.case@example.com"


@pytest.mark.django_db
def test_password_too_short_error(api_client: Client) -> None:
    """tests an error is returned if password < PASSWORD_MIN_LENGTH"""
    # use password shorter than minimum (currently 8 characters)
    short_password = "x" * (PASSWORD_MIN_LENGTH - 1)
    payload = create_register_payload(password=short_password)
    res = json_post(api_client, CREATE_USER_URL, cast(dict[str, object], payload))

    assert res.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    user_exists = get_user_model().objects.filter(username=payload["username"]).exists()
    assert not user_exists


@pytest.mark.django_db
def test_create_token_for_user_via_username(api_client: Client) -> None:
    """tests generating a token via username/pw for user authentication"""
    user_details = create_register_payload()
    create_user(**user_details)

    auth_payload = {"login": user_details["username"], "password": user_details["password"]}
    res = json_post(api_client, TOKEN_URL, cast(dict[str, object], auth_payload))
    assert res.status_code == HTTPStatus.OK


@pytest.mark.django_db
def test_create_token_for_user_via_email(api_client: Client) -> None:
    """tests generating a token via email/pw for user authentication"""
    user_details = create_register_payload()
    create_user(**user_details)

    auth_payload = {"login": user_details["email"], "password": user_details["password"]}
    res = json_post(api_client, TOKEN_URL, cast(dict[str, object], auth_payload))
    assert res.status_code == HTTPStatus.OK


@pytest.mark.django_db
def test_sign_in_by_email_ignores_case(api_client: Client) -> None:
    """a user who registered with capitals in the address signs in with it typed in any case"""
    payload = create_register_payload(email="Mixed.Case@Example.com")
    res = json_post(api_client, CREATE_USER_URL, cast(dict[str, object], payload))
    assert res.status_code == HTTPStatus.CREATED
    EmailAddress.objects.filter(user__username=payload["username"]).update(verified=True)

    for login in ["Mixed.Case@Example.com", "mixed.case@example.com", "MIXED.CASE@EXAMPLE.COM"]:
        auth_payload = {"login": login, "password": payload["password"]}
        res = json_post(api_client, TOKEN_URL, cast(dict[str, object], auth_payload))
        assert res.status_code == HTTPStatus.OK, login


@pytest.mark.django_db
def test_create_token_bad_password(api_client: Client) -> None:
    """tests that an error is returned if user password is invalid"""
    user_details = create_register_payload(password="goodPassword")
    create_user(**user_details)

    auth_payload = {"login": user_details["username"], "password": "badPassword"}
    res = json_post(api_client, TOKEN_URL, cast(dict[str, object], auth_payload))
    assert res.status_code == HTTPStatus.UNAUTHORIZED


@pytest.mark.django_db
def test_create_token_blank_username(api_client: Client) -> None:
    """tests that an error is returned if username is blank and no email provided"""
    auth_payload = {"login": "", "password": "testPassword"}
    res = json_post(api_client, TOKEN_URL, cast(dict[str, object], auth_payload))
    assert res.status_code == HTTPStatus.BAD_REQUEST


@pytest.mark.django_db
def test_create_token_blank_email(api_client: Client) -> None:
    """tests that an error is returned if email is blank and no username provided"""
    auth_payload = {"login": "", "password": "testPassword"}
    res = json_post(api_client, TOKEN_URL, cast(dict[str, object], auth_payload))
    assert res.status_code == HTTPStatus.BAD_REQUEST


@pytest.mark.django_db
def test_create_token_blank_password(api_client: Client) -> None:
    """tests that posting a blank password returns an error"""
    auth_payload = {"login": "testUser", "password": ""}
    res = json_post(api_client, TOKEN_URL, cast(dict[str, object], auth_payload))
    assert res.status_code == HTTPStatus.BAD_REQUEST


@pytest.mark.django_db
def test_retrieve_profile_unauthorized(api_client: Client) -> None:
    """tests that authentication is required to manage a user profile"""
    res: HttpResponse = api_client.get(ME_URL)
    assert res.status_code == HTTPStatus.UNAUTHORIZED


# =========================
# private user API tests
# =========================


@pytest.mark.django_db
def test_retrieve_profile_success(authenticated_user: tuple[Client, User]) -> None:
    """authenticated user can retrieve their profile (GET is not CSRF-protected).

    expect 200 OK.
    """
    client, user = authenticated_user

    res = client.get(ME_URL)
    assert res.status_code == HTTPStatus.OK
    data = json.loads(res.content.decode(res.charset or "utf-8"))
    assert data["username"] == user.username
    assert data["email"] == user.email
    assert data["first_name"] == user.first_name
    assert data["last_name"] == user.last_name


@pytest.mark.django_db
def test_only_a_demos_profile_says_when_it_ends(
    authenticated_user: tuple[Client, User],
) -> None:
    client, _ = authenticated_user
    assert client.get(ME_URL).json()["demo_ends_at"] is None

    demo = make_demo(started=datetime(2026, 12, 28, 9, tzinfo=UTC))
    access = SignInToken.for_user(cast("AbstractBaseUser", demo)).access_token
    profile = client.get(ME_URL, HTTP_AUTHORIZATION=f"Bearer {access}").json()
    assert profile["username"] == demo.username
    assert profile["demo_ends_at"] == "2026-12-29T10:30:00Z"
    assert (profile["email"], profile["email_verified"]) == ("", False)


@pytest.mark.django_db
def test_profile_cannot_be_changed_through_the_api(
    authenticated_user: tuple[Client, User],
) -> None:
    """the profile is read-only: a valid PATCH changes neither password, email nor name"""
    client, user = authenticated_user
    payload = {
        "password": "takenOver123",
        "email": "attacker@example.com",
        "first_name": "Changed",
    }

    res = client.patch(
        ME_URL,
        json.dumps(payload),
        content_type="application/json",
        HTTP_X_CSRFTOKEN=get_csrf_token(client),
    )

    assert res.status_code == HTTPStatus.METHOD_NOT_ALLOWED
    user.refresh_from_db()
    assert user.check_password("testpass123")  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
    assert user.email == "private@example.com"
    assert user.first_name == "Private"


@pytest.mark.django_db
def test_unauthenticated_profile_access(api_client: Client) -> None:
    """unauthenticated GET to profile endpoint.

    expect 401 Unauthorized.
    """
    res = api_client.get(ME_URL)
    assert res.status_code == HTTPStatus.UNAUTHORIZED


# =========================
# integration tests (Django Client)
# =========================


@pytest.mark.django_db
def test_token_obtain_sets_jwt_cookies(registered_user: tuple[Client, dict[str, str]]) -> None:
    """sign-in exposes only access credentials and renewal uses the refresh cookie"""
    client, _user_data = registered_user
    response = json_post(client, TOKEN_URL, {"login": "testuser", "password": "testpass123"})
    assert response.status_code == HTTPStatus.OK
    response_data: dict[str, object] = json.loads(response.content.decode())
    assert "refresh_token" not in response_data
    assert response_data["access_token"]
    assert "access_token" not in client.cookies
    refresh_cookie = response.cookies["refresh_token"]
    assert refresh_cookie.value
    assert refresh_cookie["httponly"] is True

    renewed = json_post(client, "/api/auth/refresh", {})
    assert renewed.status_code == HTTPStatus.OK
    renewed_data: dict[str, object] = json.loads(renewed.content.decode())
    assert "refresh_token" not in renewed_data
    access_token = renewed_data["access_token"]
    assert isinstance(access_token, str)
    assert access_token
    rotated_cookie = renewed.cookies["refresh_token"]
    assert rotated_cookie.value
    assert rotated_cookie.value != refresh_cookie.value
    assert rotated_cookie["httponly"] is True
    assert "access_token" not in renewed.cookies

    profile = client.get(ME_URL, HTTP_AUTHORIZATION=f"Bearer {access_token}")
    assert profile.status_code == HTTPStatus.OK
    assert json.loads(profile.content.decode())["username"] == "testuser"


@pytest.mark.django_db
def test_logout_clears_jwt_cookies(registered_user: tuple[Client, dict[str, str]]) -> None:
    """logout clears JWT cookies"""
    client, _user_data = registered_user

    # login first
    login_data = {"login": "testuser", "password": "testpass123"}
    json_post(client, TOKEN_URL, cast(dict[str, object], login_data))

    # logout
    logout_url = "/api/logout/"
    response = client.post(logout_url, content_type="application/json")
    assert response.status_code == 200
    access_cookie = response.cookies.get("access_token")
    refresh_cookie = response.cookies.get("refresh_token")
    if access_cookie:
        assert access_cookie.value == ""
    if refresh_cookie:
        assert refresh_cookie.value == ""


@pytest.mark.django_db
def test_refresh_token_cookie_updated(registered_user: tuple[Client, dict[str, str]]) -> None:
    """refresh endpoint updates the refresh token cookie"""
    client, _user_data = registered_user

    # login first
    login_data = {"login": "testuser", "password": "testpass123"}
    json_post(client, TOKEN_URL, cast(dict[str, object], login_data))

    # get current refresh token
    old_refresh_cookie = client.cookies.get("refresh_token")
    old_refresh = old_refresh_cookie.value if old_refresh_cookie else None
    refresh_url = "/api/auth/refresh"

    # refresh requests carry Django's csrftoken cookie and X-CSRFToken header
    csrf_token = "test_csrf_token"
    client.cookies["csrftoken"] = csrf_token  # Django's default CSRF_COOKIE_NAME
    response = client.post(
        refresh_url,
        {},
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,  # set matching header
    )
    assert response.status_code == 200
    new_refresh_cookie = response.cookies.get("refresh_token")
    new_refresh = new_refresh_cookie.value if new_refresh_cookie else None
    # assert the refresh token cookie value changed
    assert old_refresh != new_refresh


@pytest.mark.django_db
def test_csrf_token_endpoint_sets_cookie(api_client: Client) -> None:
    """CSRF token endpoint sets csrftoken cookie and returns token in body"""
    from django.conf import settings
    from django.test import Client

    csrf_url = "/api/csrf/"
    client = Client(enforce_csrf_checks=True)
    response = client.get(csrf_url)
    assert response.status_code == 200

    # check that Django's CSRF cookie is set (configurable via CSRF_COOKIE_NAME)
    csrf_cookie_name = settings.CSRF_COOKIE_NAME
    assert csrf_cookie_name in response.cookies, (
        f"Expected cookie '{csrf_cookie_name}' not found. "
        f"Available cookies: {list(response.cookies.keys())}"
    )

    # verify token is also returned in response body
    body = response.content.decode(response.charset or "utf-8")
    token_in_body = json.loads(body)["csrf_token"]
    # Django masks the response token; prove it validates against the cookie
    logout_response = client.post(
        "/api/logout/", content_type="application/json", HTTP_X_CSRFTOKEN=token_in_body
    )
    assert logout_response.status_code == 200


# =========================
# throttling smoke tests
# =========================


@pytest.mark.django_db
def test_throttling_bypassed_by_default(api_client: Client) -> None:
    """verify throttling is bypassed by default in tests.

    without @pytest.mark.enable_throttling, rapid requests should all succeed
    regardless of configured rate limits. this enables fast test execution.
    """
    user_data = {
        "username": "throttletest",
        "email": "throttle@example.com",
        "password": "testpass123",
    }
    # create user with verified email
    create_user(
        username=user_data["username"],
        email=user_data["email"],
        password=user_data["password"],
    )

    login_data = {"login": user_data["username"], "password": user_data["password"]}

    # make 10 rapid login attempts (exceeds 5/minute limit).
    # all should succeed because throttling is bypassed.
    for i in range(10):
        response = json_post(api_client, TOKEN_URL, cast(dict[str, object], login_data))
        assert response.status_code == HTTPStatus.OK, (
            f"Request {i + 1} failed with status {response.status_code}. "
            "Expected all requests to succeed (throttling should be bypassed)."
        )


@pytest.mark.django_db
def test_throttling_infrastructure_ready() -> None:
    """verify throttling infrastructure is properly configured.

    this test documents that:
    1. TestAwareAnonThrottle classes are imported correctly
    2. throttle parameters are properly configured on endpoints
    3. settings.TESTING flag controls throttling behavior

    Note: comprehensive rate limiting tests with actual throttling behavior
    are in test_rate_limiting.py using pytest.mark.enable_throttling decorator
    and LocMemCache for realistic throttle testing.

    this smoke test just confirms the infrastructure is in place and won't
    cause import errors or configuration issues.
    """
    # import throttle classes to verify they're properly defined
    from django.conf import settings

    from apps.authentication.throttles import TestAwareAnonThrottle, TestAwareUserThrottle

    # verify TESTING flag exists and is True in test environment
    assert getattr(settings, "TESTING", False), (
        "settings.TESTING should be True in test environment"
    )

    # verify throttle classes can be instantiated
    anon_throttle = TestAwareAnonThrottle("5/m")
    user_throttle = TestAwareUserThrottle("10/m")

    # verify throttle classes have allow_request method
    assert hasattr(anon_throttle, "allow_request"), (
        "TestAwareAnonThrottle should have allow_request method"
    )
    assert hasattr(user_throttle, "allow_request"), (
        "TestAwareUserThrottle should have allow_request method"
    )
