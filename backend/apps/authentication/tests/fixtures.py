"""test data factory functions for authentication tests.

this module provides factory functions for creating test data with fine-grained
control over parameters. use these when you need multiple instances with custom
values in a single test (e.g., creating users with different email verification
states, custom credentials, or OAuth configurations).

for simple single-instance cases, use the pytest fixtures in conftest.py instead,
which wrap these factory functions for convenience.

pattern choice:
    - use pytest fixtures (conftest.py): single instance, standard configuration
    - use factory functions (this file): multiple instances, custom parameters.

Example:
    # factory pattern (this file) - for complex scenarios
    def test_email_verification_edge_cases():
        verified = create_user(email='verified@example.com', email_verified=True)
        unverified = create_user(email='unverified@example.com', email_verified=False)
        assert verified != unverified

    # fixture pattern (conftest.py) - for simple scenarios
    def test_user_profile(verified_user):
        assert verified_user.email == 'testuser@example.com'
"""

from http import HTTPStatus
from typing import TYPE_CHECKING, TypedDict, Unpack

from allauth.socialaccount.models import SocialAccount, SocialApp
from django.contrib.auth import get_user_model
from django.contrib.sites.models import Site
from django.test import Client

# import canonical create_user from core test helpers
from apps.core.tests.test_helpers import create_user

if TYPE_CHECKING:
    from apps.users.models import User as UserType

User = get_user_model()

# test data constants
# used across all authentication tests for consistency
TEST_USER_PASSWORD = "testpass123"


# type definitions for fixture parameters
class UserParams(TypedDict, total=False):
    """type for user creation parameters"""

    username: str
    email: str
    password: str
    first_name: str
    last_name: str


class RegisterPayload(TypedDict):
    """type for user registration payload"""

    username: str
    email: str
    password: str
    first_name: str
    last_name: str


class LoginPayload(TypedDict, total=False):
    """type for login payload (username or email)"""

    username: str
    email: str
    password: str


# user creation fixtures
# note: create_user is imported from apps.core.tests.test_helpers (canonical version)


def create_unverified_user(**params: Unpack[UserParams]) -> "UserType":
    """create a user with unverified email.

    convenience wrapper around create_user(email_verified=False).
    """
    return create_user(email_verified=False, **params)


def create_social_app(provider: str = "google", site_id: int = 1) -> SocialApp:
    """create a social auth app (OAuth provider) for testing

    Args:
        provider: provider name ('google', 'github', etc.)
        site_id: Site ID to link to (default: 1)

    Returns:
        created SocialApp instance
    """
    # get or create the site
    site = Site.objects.get_or_create(
        pk=site_id, defaults={"domain": "localhost:8444", "name": "CineXplorer Test"}
    )[0]

    # ensure single SocialApp per provider/site
    social_app, _ = SocialApp.objects.get_or_create(
        provider=provider,
        name=f"{provider.capitalize()} OAuth",
        defaults={
            "client_id": f"test_{provider}_client_id",
            "secret": f"test_{provider}_secret",
        },
    )
    social_app.sites.add(site)

    return social_app


def create_social_account(
    user: "UserType", provider: str = "google", uid: str | None = None
) -> SocialAccount:
    """create a social account linking a user to an OAuth provider

    Args:
        user: User to link
        provider: provider name ('google', 'github', etc.)
        uid: unique ID from provider (defaults to user's email)

    Returns:
        created SocialAccount instance
    """
    if uid is None:
        uid = user.email

    # ensure social app exists
    create_social_app(provider)

    return SocialAccount.objects.create(
        user=user,
        provider=provider,
        uid=uid,
        extra_data={
            "email": user.email,
            "name": f"{user.first_name} {user.last_name}",
            "picture": "https://example.com/avatar.jpg",
        },
    )


# payload creation fixtures
def create_register_payload(
    username: str = "testuser",
    email: str = "testuser@example.com",
    password: str = TEST_USER_PASSWORD,
    first_name: str = "Test",
    last_name: str = "User",
) -> RegisterPayload:
    """create a registration payload for API testing

    Args:
        username: username
        email: email address
        password: password
        first_name: first name
        last_name: last name

    Returns:
        registration payload dict
    """
    return {
        "username": username,
        "email": email,
        "password": password,
        "first_name": first_name,
        "last_name": last_name,
    }


def create_login_payload(
    identifier: str = "testuser", password: str = TEST_USER_PASSWORD, use_email: bool = False
) -> LoginPayload:
    """create a login payload for API testing

    Args:
        identifier: username or email (depending on use_email)
        password: password
        use_email: whether to use email login (default: False = username)

    Returns:
        login payload dict
    """
    if use_email:
        return {"email": identifier, "password": password}
    return {"username": identifier, "password": password}


# API interaction helpers
def get_resend_token_from_login(
    api_client: Client,
    username: str,
    password: str,
) -> str | None:
    """attempt login and extract resend_token from 403 response.

    when login fails due to unverified email, the API returns a 403 with a
    resend_token that can be used to request a new verification email.

    Args:
        api_client: Django test client
        username: username to attempt login with
        password: password to attempt login with

    Returns:
        the resend_token if login was rejected for unverified email, None otherwise
    """
    response = api_client.post(
        "/api/token/",
        data={"login": username, "password": password},
        content_type="application/json",
    )
    if response.status_code == HTTPStatus.FORBIDDEN:
        return response.json().get("resend_token")
    return None
