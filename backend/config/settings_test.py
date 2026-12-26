"""test settings for Django tests.

uses Django's in-memory email backend to capture emails without sending.
"""

import os

from .settings import *  # noqa: F403
from .settings import build_headless_frontend_urls

# avoid production password-hashing cost when creating and authenticating test users
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

# use Django's in-memory email backend for tests.
# emails are captured in django.core.mail.outbox for assertion.
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"  # pyright: ignore[reportConstantRedefinition]
# expiry settings (1 day for faster tests)
# - EMAIL_VERIFICATION_EXPIRY_DAYS: custom app setting
# - ACCOUNT_EMAIL_CONFIRMATION_EXPIRE_DAYS: Django-allauth setting
EMAIL_VERIFICATION_EXPIRY_DAYS = 1  # pyright: ignore[reportConstantRedefinition]
ACCOUNT_EMAIL_CONFIRMATION_EXPIRE_DAYS = EMAIL_VERIFICATION_EXPIRY_DAYS  # pyright: ignore[reportConstantRedefinition]
# disable email confirmation and password-reset rate limiting for tests.
# production default is "1/180s/key" (1 email per 3 minutes per address)
# which causes test failures when the same test runs multiple times
# because rate limit state persists in Redis between test runs.
# setting to empty string disables the rate limit for this action.
ACCOUNT_RATE_LIMITS = {  # pyright: ignore[reportConstantRedefinition]
    "confirm_email": "",  # disable rate limiting for email confirmation in tests
    "login_failed": "",  # a test of this limit turns it on, with a cache of its own
    "reset_password": "",  # password-request tests also reuse addresses across runs
}
FRONTEND_URL = "http://testserver"  # pyright: ignore[reportConstantRedefinition]
HEADLESS_FRONTEND_URLS = build_headless_frontend_urls(FRONTEND_URL)  # pyright: ignore[reportConstantRedefinition]

# add missing settings for tests
FORBIDDEN_USERNAMES = ["admin", "root", "superuser", "administrator"]  # pyright: ignore[reportConstantRedefinition]

# environment-aware database configuration
# check if we're in CI (GitHub Actions) or local development
IS_CI = os.getenv("CI") == "true" or os.getenv("GITHUB_ACTIONS") == "true"

# also check database credentials as a fallback
DB_USER = os.getenv("POSTGRES_USER", "devUser")
DB_PASSWORD = os.getenv("POSTGRES_PASSWORD", "devPassword")
DB_NAME = os.getenv("POSTGRES_DB", "devDB")

# if we're using postgres credentials, assume we're in CI
if DB_USER == "postgres" and DB_PASSWORD == "postgres":
    IS_CI = True  # pyright: ignore[reportConstantRedefinition]

if IS_CI:
    # CI environment uses postgres credentials
    DATABASES = {  # pyright: ignore[reportConstantRedefinition]
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": DB_NAME,
            "USER": DB_USER,
            "PASSWORD": DB_PASSWORD,
            "HOST": "dev-db",
            "PORT": "5432",
        }
    }
else:
    # local development uses dev credentials
    DATABASES = {  # pyright: ignore[reportConstantRedefinition]
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": DB_NAME,
            "USER": DB_USER,
            "PASSWORD": DB_PASSWORD,
            "HOST": "dev-db",
            "PORT": "5432",
        }
    }

# add TESTING flag for environment detection
# Django Ninja's TestAware throttles automatically bypass when TESTING=True
# (see authentication/throttles.py for implementation)
TESTING = True  # pyright: ignore[reportConstantRedefinition]

# note: logging configuration is now handled by the unified config in config/logging.py.
# the unified config works well for both development and test environments.
# tests use the same logging setup as development, which provides good debugging capability.
