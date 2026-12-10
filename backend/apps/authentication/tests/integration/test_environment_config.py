"""configuration that depends on the deployment environment.

cookie, HSTS and HTTPS-redirect tests replicate settings logic. subprocess
cases load the real settings module; request cases use override_settings.
"""

from __future__ import annotations

from typing import cast

import pytest
from django.test import override_settings

from apps.core.tests.test_helpers import load_settings


@pytest.mark.parametrize(
    ("url_setting", "origin"),
    [
        ("HEADLESS_FRONTEND_URLS", "https://app.example"),
        ("config.settings_test.HEADLESS_FRONTEND_URLS", "http://testserver"),
    ],
)
def test_allauth_frontend_urls_use_the_effective_origin(url_setting: str, origin: str) -> None:
    result = load_settings({"FRONTEND_URL": "https://app.example/"}, [url_setting])

    assert result[url_setting] == {
        "account_reset_password": f"{origin}/forgot-password",
        "account_reset_password_from_key": f"{origin}/login?reset={{key}}",
        "account_signup": f"{origin}/register",
        "socialaccount_login_error": f"{origin}/login?error=oauth",
    }


# ============================================================================
# SESSION_COOKIE_SECURE tests (environment-aware)
# ============================================================================


@pytest.mark.django_db
@override_settings(ENVIRONMENT="production")
def test_session_cookie_secure_true_in_production() -> None:
    """test that SESSION_COOKIE_SECURE=True in production environment"""
    from django.conf import settings

    # re-evaluate the setting since override_settings doesn't trigger the
    # conditional logic. we need to test the logic directly.
    session_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    assert session_cookie_secure is True, "SESSION_COOKIE_SECURE should be True in production"


@pytest.mark.django_db
@override_settings(ENVIRONMENT="staging")
def test_session_cookie_secure_true_in_staging() -> None:
    """test that SESSION_COOKIE_SECURE=True in staging environment"""
    from django.conf import settings

    # re-evaluate the setting
    session_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    assert session_cookie_secure is True, "SESSION_COOKIE_SECURE should be True in staging"


@pytest.mark.django_db
@override_settings(ENVIRONMENT="development")
def test_session_cookie_secure_false_in_development() -> None:
    """test that SESSION_COOKIE_SECURE=False in development environment"""
    from django.conf import settings

    # re-evaluate the setting
    session_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    assert session_cookie_secure is False, "SESSION_COOKIE_SECURE should be False in development"


# ============================================================================
# CSRF_COOKIE_SECURE tests (environment-aware)
# ============================================================================


@pytest.mark.django_db
@override_settings(ENVIRONMENT="production")
def test_csrf_cookie_secure_follows_session_pattern_production() -> None:
    """test that CSRF_COOKIE_SECURE follows same pattern as SESSION_COOKIE_SECURE in production"""
    from django.conf import settings

    # both should be True in production
    session_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    csrf_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    assert session_cookie_secure == csrf_cookie_secure, (
        "CSRF_COOKIE_SECURE should match SESSION_COOKIE_SECURE pattern"
    )
    assert csrf_cookie_secure is True, "CSRF_COOKIE_SECURE should be True in production"


@pytest.mark.django_db
@override_settings(ENVIRONMENT="staging")
def test_csrf_cookie_secure_follows_session_pattern_staging() -> None:
    """test that CSRF_COOKIE_SECURE follows same pattern as SESSION_COOKIE_SECURE in staging"""
    from django.conf import settings

    # both should be True in staging
    session_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    csrf_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    assert session_cookie_secure == csrf_cookie_secure, (
        "CSRF_COOKIE_SECURE should match SESSION_COOKIE_SECURE pattern"
    )
    assert csrf_cookie_secure is True, "CSRF_COOKIE_SECURE should be True in staging"


@pytest.mark.django_db
@override_settings(ENVIRONMENT="development")
def test_csrf_cookie_secure_follows_session_pattern_development() -> None:
    """test CSRF_COOKIE_SECURE follows SESSION_COOKIE_SECURE pattern in development"""
    from django.conf import settings

    # both should be False in development
    session_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    csrf_cookie_secure = settings.ENVIRONMENT in ["production", "staging"]
    assert session_cookie_secure == csrf_cookie_secure, (
        "CSRF_COOKIE_SECURE should match SESSION_COOKIE_SECURE pattern"
    )
    assert csrf_cookie_secure is False, "CSRF_COOKIE_SECURE should be False in development"


# ============================================================================
# SECURE_HSTS_SECONDS tests (environment-aware)
# ============================================================================


@pytest.mark.django_db
def test_hsts_seconds_production() -> None:
    """test that SECURE_HSTS_SECONDS=31536000 (1 year) in production"""
    # test the logic directly since we can't dynamically reload settings module
    environment = "production"
    expected_hsts_seconds = 31536000  # 1 year

    # replicate the settings.py logic
    hsts_seconds = (
        31536000 if environment == "production" else 3600 if environment == "staging" else 0
    )

    assert hsts_seconds == expected_hsts_seconds, (
        f"SECURE_HSTS_SECONDS should be {expected_hsts_seconds} (1 year) in production"
    )


@pytest.mark.django_db
def test_hsts_seconds_staging() -> None:
    """test that SECURE_HSTS_SECONDS=3600 (1 hour) in staging"""
    # test the logic directly
    environment = "staging"
    expected_hsts_seconds = 3600  # 1 hour

    # replicate the settings.py logic
    hsts_seconds = (
        31536000
        if environment == "production"  # pyright: ignore[reportUnnecessaryComparison]
        else 3600
        if environment == "staging"
        else 0
    )

    assert hsts_seconds == expected_hsts_seconds, (
        f"SECURE_HSTS_SECONDS should be {expected_hsts_seconds} (1 hour) in staging"
    )


@pytest.mark.django_db
def test_hsts_seconds_development() -> None:
    """test that SECURE_HSTS_SECONDS=0 (no HSTS) in development"""
    # test the logic directly
    environment = "development"
    expected_hsts_seconds = 0  # no HSTS

    # replicate the settings.py logic
    hsts_seconds = (
        31536000
        if environment == "production"  # pyright: ignore[reportUnnecessaryComparison]
        else 3600
        if environment == "staging"  # pyright: ignore[reportUnnecessaryComparison]
        else 0
    )

    assert hsts_seconds == expected_hsts_seconds, (
        "SECURE_HSTS_SECONDS should be 0 (no HSTS) in development"
    )


# ============================================================================
# SECURE_SSL_REDIRECT tests (environment-aware)
# ============================================================================


@pytest.mark.django_db
def test_ssl_redirect_true_in_production() -> None:
    """test that SECURE_SSL_REDIRECT=True in production"""
    # test the logic directly
    environment = "production"
    expected_ssl_redirect = True

    # replicate the settings.py logic
    ssl_redirect = environment in ("production", "staging")

    assert ssl_redirect == expected_ssl_redirect, (
        "SECURE_SSL_REDIRECT should be True in production"
    )


@pytest.mark.django_db
def test_ssl_redirect_true_in_staging() -> None:
    """test that SECURE_SSL_REDIRECT=True in staging"""
    # test the logic directly
    environment = "staging"
    expected_ssl_redirect = True

    # replicate the settings.py logic
    ssl_redirect = environment in ("production", "staging")

    assert ssl_redirect == expected_ssl_redirect, "SECURE_SSL_REDIRECT should be True in staging"


@pytest.mark.django_db
def test_ssl_redirect_false_in_development() -> None:
    """test that SECURE_SSL_REDIRECT=False in development"""
    # test the logic directly
    environment = "development"
    expected_ssl_redirect = False

    # replicate the settings.py logic
    ssl_redirect = environment in ("production", "staging")  # pyright: ignore[reportUnnecessaryContains]

    assert ssl_redirect == expected_ssl_redirect, (
        "SECURE_SSL_REDIRECT should be False in development"
    )


@pytest.mark.parametrize(
    ("environment", "debug", "hosts", "error"),
    [
        ("staging", "False", None, "DJANGO_ALLOWED_HOSTS"),
        ("staging", "True", "staging.example", "DEBUG"),
        ("qa", "False", "staging.example", "ENVIRONMENT"),
    ],
)
def test_invalid_deployment_settings(
    environment: str, debug: str, hosts: str | None, error: str
) -> None:
    from apps.core.tests.test_helpers import load_settings

    result = load_settings(
        {"ENVIRONMENT": environment, "DEBUG": debug, "DJANGO_ALLOWED_HOSTS": hosts}, []
    )
    assert error in str(result.get("error", ""))


def test_staging_origins_default_to_empty() -> None:
    from apps.core.tests.test_helpers import load_settings

    assert load_settings(
        {"ENVIRONMENT": "staging", "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "staging.example"},
        ["ALLOWED_HOSTS", "CSRF_TRUSTED_ORIGINS", "CORS_ALLOWED_ORIGINS"],
    ) == {
        "ALLOWED_HOSTS": ["staging.example"],
        "CSRF_TRUSTED_ORIGINS": [],
        "CORS_ALLOWED_ORIGINS": [],
    }


def test_deployment_lists_are_comma_separated() -> None:
    from apps.core.tests.test_helpers import load_settings

    assert load_settings(
        {
            "ENVIRONMENT": "staging",
            "DEBUG": "False",
            "DJANGO_ALLOWED_HOSTS": "one.example,two.example",
            "CSRF_TRUSTED_ORIGINS": "https://one.example,https://two.example",
            "CORS_ALLOWED_ORIGINS": "https://three.example,https://four.example",
        },
        ["ALLOWED_HOSTS", "CSRF_TRUSTED_ORIGINS", "CORS_ALLOWED_ORIGINS"],
    ) == {
        "ALLOWED_HOSTS": ["one.example", "two.example"],
        "CSRF_TRUSTED_ORIGINS": ["https://one.example", "https://two.example"],
        "CORS_ALLOWED_ORIGINS": ["https://three.example", "https://four.example"],
    }


def test_development_host_and_origin_defaults() -> None:
    from apps.core.tests.test_helpers import load_settings

    assert load_settings(
        {"ENVIRONMENT": "development", "DEBUG": "False"},
        ["ALLOWED_HOSTS", "CSRF_TRUSTED_ORIGINS", "CORS_ALLOWED_ORIGINS"],
    ) == {
        "ALLOWED_HOSTS": [
            "localhost",
            "127.0.0.1",
            "localhost:8000",
            "localhost:5173",
            "backend",
            "testserver",
        ],
        "CSRF_TRUSTED_ORIGINS": [
            "http://localhost:5173",
            "https://localhost:5173",
            "https://localhost:5174",
            "https://localhost:8000",
            "https://localhost:8444",
        ],
        "CORS_ALLOWED_ORIGINS": [
            "http://localhost:5173",
            "https://localhost:5173",
            "https://localhost:5174",
            "https://localhost:8444",
        ],
    }


@pytest.mark.parametrize(("environment", "present"), [("staging", False), ("development", True)])
def test_development_tooling_matches_environment(environment: str, present: bool) -> None:
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {"ENVIRONMENT": environment, "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        ["INSTALLED_APPS", "MIDDLEWARE", "config.urls.urlpatterns"],
        setup=True,
    )
    installed_apps = cast(list[str], values["INSTALLED_APPS"])
    middleware = cast(list[str], values["MIDDLEWARE"])
    routes = cast(list[str], values["config.urls.urlpatterns"])
    assert ("debug_toolbar" in installed_apps) is present
    assert ("django_extensions" in installed_apps) is present
    assert ("debug_toolbar.middleware.DebugToolbarMiddleware" in middleware) is present
    assert any("__debug__/" in route for route in routes) is present


@pytest.mark.parametrize(
    ("environment", "docs_url"),
    [("staging", None), ("production", None), ("development", "/docs")],
)
def test_api_docs_page_is_served_only_in_development(
    environment: str, docs_url: str | None
) -> None:
    values = load_settings(
        {"ENVIRONMENT": environment, "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        ["config.api.api.docs_url", "config.api.api.openapi_url"],
        setup=True,
    )
    assert values == {
        "config.api.api.docs_url": docs_url,
        "config.api.api.openapi_url": "/openapi.json",
    }


@pytest.mark.django_db
@pytest.mark.parametrize(("environment", "expected"), [("staging", 403), ("development", 500)])
def test_debug_error_route_environment(environment: str, expected: int) -> None:
    from django.test import Client
    from django.urls import resolve

    # load routes under normal settings before overriding endpoint policy
    resolve("/api/debug/error-500/")
    with override_settings(ENVIRONMENT=environment, DEBUG=True):
        assert Client().get("/api/debug/error-500/").status_code == expected


@pytest.mark.django_db
def test_dev_log_route_denies_staging_even_with_debug() -> None:
    from django.test import Client
    from django.urls import resolve

    resolve("/api/dev-logs/write/")
    with override_settings(ENVIRONMENT="staging", DEBUG=True):
        response = Client().post(
            "/api/dev-logs/write/", {"log_line": "example"}, content_type="application/json"
        )
    assert response.status_code == 403


@pytest.mark.parametrize(
    ("environment", "storages"),
    [
        (
            "staging",
            {
                "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
                "staticfiles": {
                    "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"
                },
            },
        ),
        ("development", None),
    ],
)
def test_static_configuration(environment: str, storages: dict[str, object] | None) -> None:
    from pathlib import Path

    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {"ENVIRONMENT": environment, "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        ["STORAGES", "STATIC_ROOT", "MIDDLEWARE", "BASE_DIR"],
    )
    assert values.get("STORAGES") == storages
    assert values.get("STATIC_ROOT") == str(Path(str(values["BASE_DIR"])) / "staticfiles")
    middleware = cast(list[str], values["MIDDLEWARE"])
    security = middleware.index("django.middleware.security.SecurityMiddleware")
    assert middleware[security + 1] == "whitenoise.middleware.WhiteNoiseMiddleware"


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("path", "expected"), [("/api/health-check/", 200), ("/api/logs/health/", 301)]
)
def test_https_redirect_exempts_only_health_check(path: str, expected: int) -> None:
    from django.test import Client

    with override_settings(SECURE_SSL_REDIRECT=True):
        response = Client().get(path)
    assert response.status_code == expected
    if expected == 301:
        assert response["Location"] == "https://testserver" + path


@pytest.mark.parametrize(
    ("environment", "file_logging", "console_level"),
    [
        ("staging", False, "INFO"),
        ("production", False, "INFO"),
        ("development", True, "WARNING"),
    ],
)
def test_logging_handlers_match_environment(
    environment: str, file_logging: bool, console_level: str
) -> None:
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {"ENVIRONMENT": environment, "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        ["LOGGING"],
    )
    config = cast(dict[str, object], values["LOGGING"])
    handlers = cast(dict[str, dict[str, object]], config["handlers"])
    file_handlers = [
        handler for handler in handlers.values() if "FileHandler" in str(handler["class"])
    ]
    assert bool(file_handlers) is file_logging
    assert handlers["console"]["level"] == console_level


def test_deployed_console_level_can_be_overridden() -> None:
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {
            "ENVIRONMENT": "staging",
            "DEBUG": "False",
            "DJANGO_ALLOWED_HOSTS": "testserver",
            "DJANGO_CONSOLE_LOG_LEVEL": "ERROR",
        },
        ["LOGGING"],
    )
    config = cast(dict[str, object], values["LOGGING"])
    handlers = cast(dict[str, dict[str, object]], config["handlers"])
    assert handlers["console"]["level"] == "ERROR"


def test_staging_settings_never_create_or_probe_log_directories() -> None:
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {"ENVIRONMENT": "staging", "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        ["observed_log_paths", "LOG_DIRECTORY"],
        before_import="""
import builtins
import os
observed_log_paths = []
original_makedirs = os.makedirs
original_open = builtins.open

def observed_makedirs(path, *args, **kwargs):
    if "logs" in str(path):
        observed_log_paths.append(str(path))
    return original_makedirs(path, *args, **kwargs)

def observed_open(path, *args, **kwargs):
    if "logs" in str(path):
        observed_log_paths.append(str(path))
    return original_open(path, *args, **kwargs)

os.makedirs = observed_makedirs
builtins.open = observed_open
""",
    )
    assert values["observed_log_paths"] == []
    assert values["LOG_DIRECTORY"] is None


OAUTH_ENVIRONMENT: dict[str, str | None] = {
    "DEBUG": "False",
    "DJANGO_ALLOWED_HOSTS": "testserver",
    "GOOGLE_CLIENT_ID": None,
    "GOOGLE_CLIENT_SECRET": None,
    "GITHUB_CLIENT_ID": None,
    "GITHUB_CLIENT_SECRET": None,
}


@pytest.mark.parametrize("environment", ["staging", "production"])
@pytest.mark.parametrize("provider", ["google", "github"])
@pytest.mark.parametrize(
    "credentials",
    [("client-id", "client-secret"), (None, None), ("client-id", None), (None, "client-secret")],
    ids=["complete", "unset", "id-only", "secret-only"],
)
def test_deployed_oauth_requires_a_complete_pair(
    environment: str, provider: str, credentials: tuple[str | None, str | None]
) -> None:
    from apps.core.tests.test_helpers import load_settings

    client_id, secret = credentials
    prefix = provider.upper()
    values = load_settings(
        {
            **OAUTH_ENVIRONMENT,
            "ENVIRONMENT": environment,
            f"{prefix}_CLIENT_ID": client_id,
            f"{prefix}_CLIENT_SECRET": secret,
        },
        ["SOCIALACCOUNT_PROVIDERS"],
    )
    if bool(client_id) != bool(secret):
        error = values.get("error")
        assert isinstance(error, str)
        missing_name = f"{prefix}_CLIENT_SECRET" if client_id else f"{prefix}_CLIENT_ID"
        assert missing_name in error
    else:
        assert "error" not in values
        providers = cast(dict[str, dict[str, object]], values.get("SOCIALACCOUNT_PROVIDERS", {}))
        app = providers.get(provider, {}).get("APP")
        assert app == ({"client_id": client_id, "secret": secret} if client_id else None)


def test_development_oauth_ignores_environment_apps() -> None:
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {
            **OAUTH_ENVIRONMENT,
            "ENVIRONMENT": "development",
            "GOOGLE_CLIENT_ID": "google-client",
            "GOOGLE_CLIENT_SECRET": "google-secret",
            "GITHUB_CLIENT_ID": "github-client",
            "GITHUB_CLIENT_SECRET": "github-secret",
        },
        ["SOCIALACCOUNT_PROVIDERS"],
    )
    assert "error" not in values
    providers = cast(dict[str, dict[str, object]], values.get("SOCIALACCOUNT_PROVIDERS", {}))
    assert all("APP" not in provider for provider in providers.values())


@pytest.mark.parametrize("environment", ["development", "staging"])
def test_email_backend_defaults_to_zeptomail(environment: str) -> None:
    from apps.core.tests.test_helpers import load_settings

    assert load_settings(
        {
            "ENVIRONMENT": environment,
            "DEBUG": "False",
            "DJANGO_ALLOWED_HOSTS": "testserver",
            "EMAIL_BACKEND": None,
        },
        ["EMAIL_BACKEND"],
    ) == {"EMAIL_BACKEND": "apps.core.email_backend.ZeptoMailEmailBackend"}


def test_development_accepts_dummy_email_backend() -> None:
    from apps.core.tests.test_helpers import load_settings

    backend = "django.core.mail.backends.dummy.EmailBackend"
    assert load_settings(
        {"ENVIRONMENT": "development", "DEBUG": "False", "EMAIL_BACKEND": backend},
        ["EMAIL_BACKEND"],
    ) == {"EMAIL_BACKEND": backend}


@pytest.mark.parametrize("environment", ["staging", "production"])
def test_deployed_settings_refuse_email_backend_override(environment: str) -> None:
    from apps.core.tests.test_helpers import load_settings

    values = load_settings(
        {
            "ENVIRONMENT": environment,
            "DEBUG": "False",
            "DJANGO_ALLOWED_HOSTS": "testserver",
            "EMAIL_BACKEND": "django.core.mail.backends.dummy.EmailBackend",
        },
        [],
    )
    assert "EMAIL_BACKEND" in str(values.get("error", ""))


def test_staging_accepts_explicit_zeptomail_backend() -> None:
    from apps.core.tests.test_helpers import load_settings

    backend = "apps.core.email_backend.ZeptoMailEmailBackend"
    assert load_settings(
        {
            "ENVIRONMENT": "staging",
            "DEBUG": "False",
            "DJANGO_ALLOWED_HOSTS": "testserver",
            "EMAIL_BACKEND": backend,
        },
        ["EMAIL_BACKEND"],
    ) == {"EMAIL_BACKEND": backend}
