"""configuration that depends on the deployment environment.

most cases load the real settings module in a subprocess; request cases use
override_settings.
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


@pytest.mark.parametrize(
    ("environment", "https_only", "hsts_seconds"),
    [("production", True, 31536000), ("staging", True, 3600), ("development", False, 0)],
)
def test_https_settings_match_environment(
    environment: str, https_only: bool, hsts_seconds: int
) -> None:
    assert load_settings(
        {"ENVIRONMENT": environment, "DEBUG": "False", "DJANGO_ALLOWED_HOSTS": "testserver"},
        [
            "SESSION_COOKIE_SECURE",
            "CSRF_COOKIE_SECURE",
            "SECURE_SSL_REDIRECT",
            "SECURE_HSTS_SECONDS",
        ],
    ) == {
        "SESSION_COOKIE_SECURE": https_only,
        "CSRF_COOKIE_SECURE": https_only,
        "SECURE_SSL_REDIRECT": https_only,
        "SECURE_HSTS_SECONDS": hsts_seconds,
    }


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
