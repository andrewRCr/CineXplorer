"""root-level pytest configuration for CineXplorer backend tests.

provides common fixtures that can be used across all Django apps.
app-specific fixtures should be defined in their respective conftest.py files.

**test infrastructure hierarchy:**
    1. **core shared helpers**: `core/tests/test_helpers.py`
       - HTTP helpers (json_post, json_patch, json_put, get_csrf_token)
       - user creation (create_user)
       - auth helpers (login_and_get_tokens, authenticate_client, create_fresh_client)
       - types (HTTPStatus, UserParams)
    2. **root fixtures**: this file (api_client, user, auth_client)
    3. **domain fixtures**: `{app}/tests/conftest.py` (app-specific fixtures)
    4. **domain factories**: `{app}/tests/fixtures.py` (factory functions for test data)

fixtures:
    - worker_temporary_folder: a temporary folder for each test worker (autouse)
    - image_host: keeps still downloads off the network (autouse)
    - api_client: Django test client for API requests
    - user: test user instance with standard credentials
    - auth_client: authenticated Django test client
    - transactional_api_client: Client with transactional DB for session persistence

note on `client` vs `api_client`:
    pytest-django provides a built-in `client` fixture that returns `Client()`.
    our `api_client` fixture is identical but explicitly defined for clarity.
    some fixtures (like `transactional_api_client`) use the built-in `client`
    to avoid circular dependencies while achieving the same result.

type safety:
    all fixtures include full type annotations for Pyright strict mode.
    uses django-stubs for complete Django type coverage.
"""

from __future__ import annotations

import tempfile
from logging.config import DictConfigurator
from typing import TYPE_CHECKING, cast

import pytest
from freezegun import configure

from config.logging import get_logging_config

if TYPE_CHECKING:
    from collections.abc import Iterator
    from logging import Formatter

    from django.test import Client

    from apps.users.models import User


# pytest measures setup/call/teardown here; keep its clock real across frozen fixtures
configure(extend_ignore_list=["_pytest.timing"])


@pytest.fixture(autouse=True, scope="session")
def worker_temporary_folder(tmp_path_factory: pytest.TempPathFactory) -> Iterator[None]:
    """give each test worker its own temporary folder, so its own lock on detecting stills.

    set through the environment, so a process a test starts shares its worker's folder.
    """
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("TMPDIR", str(tmp_path_factory.mktemp("temporary")))
        # the folder is cached on its first use
        patch.setattr(tempfile, "tempdir", None)
        yield


@pytest.fixture(autouse=True)
def image_host(monkeypatch: pytest.MonkeyPatch) -> str:
    """refuse image downloads a test doesn't set up, and return the real host's address"""
    from apps.core.tests.test_helpers import closed_local_port
    from apps.movie.services.tmdb_image_client import TMDBImageClient

    address = TMDBImageClient.base_url
    monkeypatch.setattr(TMDBImageClient, "base_url", f"http://127.0.0.1:{closed_local_port()}")
    return address


@pytest.fixture
def production_formatter() -> Formatter:
    config = get_logging_config(environment="production")
    formatters = cast("dict[str, dict[str, object]]", config["formatters"])
    return DictConfigurator(config).configure_formatter(formatters["production"].copy())


@pytest.fixture
def api_client() -> Client:
    """provide Django test client for API requests.

    this is the base client fixture without authentication.
    use for testing public endpoints or when you need to
    explicitly handle authentication in the test.

    Returns:
        Django test client instance

    Example:
        def test_public_endpoint(api_client):
            response = api_client.get('/api/health-check/')
            assert response.status_code == 200
    """
    from django.test import Client

    return Client()


@pytest.fixture
def user(db: None) -> User:
    """create and return a test user with standard credentials.

    requires database access (uses db fixture from pytest-django).
    creates a user with predictable credentials for testing.

    Args:
        db: pytest-django database fixture (ensures DB access)

    Returns:
        created User instance

    Example:
        def test_user_profile(user, api_client):
            # user is already created and saved to DB
            assert user.email == "testuser@example.com"
    """
    from django.contrib.auth import get_user_model

    User = get_user_model()  # noqa: N806 - Django model naming convention

    # django-types limitation - UserManager.create_user type not inferred
    return cast(
        "User",
        User.objects.create_user(  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
            email="testuser@example.com",
            password="testpass123",
            username="testuser",
        ),
    )


@pytest.fixture
def auth_client(api_client: Client, user: User) -> Client:
    """provide authenticated Django test client.

    combines api_client and user fixtures to provide a client
    that's already authenticated with the test user. useful for
    testing protected endpoints without repetitive login code.

    Args:
        api_client: base Django test client
        user: test user instance

    Returns:
        authenticated Django test client (same instance as api_client)

    Example:
        def test_protected_endpoint(auth_client):
            response = auth_client.get('/api/me/')
            assert response.status_code == 200
    """
    # force login with the test user
    api_client.force_login(user)  # pyright: ignore[reportArgumentType]  # Django test client accepts AbstractBaseUser
    return api_client


@pytest.fixture
def transactional_api_client(client: Client, transactional_db: None) -> Client:
    """provide Django test client with transactional database access.

    use this fixture when tests require session persistence across multiple
    requests (e.g., cross-page deduplication tests). the transactional_db
    fixture ensures database writes are committed between requests, allowing
    SessionMiddleware to load sessions created in previous requests.

    without this fixture, sessions created via `request.session.create()` in
    one request won't be visible to subsequent requests because pytest-django
    wraps tests in transactions that aren't committed until test completion.

    Args:
        client: Django test client (built-in pytest-django fixture)
        transactional_db: pytest-django fixture ensuring real transactions

    Returns:
        Django test client with transactional DB support

    Example:
        def test_session_persists(transactional_api_client):
            response1 = transactional_api_client.get('/api/movies/?page=1')
            # session created and committed to DB

            response2 = transactional_api_client.get('/api/movies/?page=2')
            # SessionMiddleware loads session from previous request.
            # cross-page deduplication now works correctly.
    """
    return client
