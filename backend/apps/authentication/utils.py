"""authentication domain utilities for JWT token handling.

this module provides helper functions for JWT settings retrieval,
token management, cookie setting, and token blacklisting operations.
"""

import contextlib
from datetime import timedelta
from typing import Literal

import jwt
from django.conf import settings
from django.http import HttpResponse
from ninja_jwt.tokens import RefreshToken


class JWTSettings:
    """encapsulates JWT settings retrieval with typed access.

    provides type-safe access to JWT configuration from Django settings
    with caching to avoid repeated dictionary lookups.
    """

    def __init__(self) -> None:
        """initialize JWT settings from Django SIMPLE_JWT configuration"""
        jwt_config = settings.SIMPLE_JWT  # Django settings are dynamic
        self.refresh_token_name: str = str(jwt_config["REFRESH_TOKEN_NAME"])
        # Django settings dynamic types
        self.refresh_lifetime: timedelta = jwt_config["REFRESH_TOKEN_LIFETIME"]
        self.access_lifetime: timedelta = jwt_config["ACCESS_TOKEN_LIFETIME"]
        self.samesite: Literal["Lax", "Strict", "None"] = jwt_config.get(
            "JWT_COOKIE_SAMESITE", "Lax"
        )


def get_jwt_settings() -> JWTSettings:
    """get typed JWT settings from Django configuration

    Returns:
        JWTSettings instance with typed access to JWT configuration

    Example:
        >>> jwt_settings = get_jwt_settings()
        >>> print(jwt_settings.refresh_token_name)  # 'refresh_token'
        >>> print(jwt_settings.access_lifetime)  # timedelta(minutes=5)
    """
    return JWTSettings()


def set_auth_cookie(
    response: HttpResponse,
    token_name: str,
    token_value: str,
    lifetime: timedelta | None,
    samesite: Literal["Lax", "Strict", "None"] = "Lax",
) -> None:
    """set authentication token as HTTP-only secure cookie

    Args:
        response: HTTP response object to set cookie on
        token_name: cookie name (e.g., 'refresh_token')
        token_value: JWT token string
        lifetime: cookie lifetime, or None for a browser-session cookie
        samesite: SameSite cookie attribute ('Lax', 'Strict', or 'None')

    Example:
        >>> from apps.authentication.utils import set_auth_cookie, get_jwt_settings
        >>> jwt_settings = get_jwt_settings()
        >>> set_auth_cookie(
        ...     response,
        ...     jwt_settings.refresh_token_name,
        ...     refresh_token,
        ...     jwt_settings.refresh_lifetime,
        ...     jwt_settings.samesite,
        ... )
    """
    response.set_cookie(
        token_name,
        token_value,
        max_age=int(lifetime.total_seconds()) if lifetime is not None else None,
        httponly=True,
        secure=True,
        samesite=samesite,
    )


def extract_user_id_from_token(token_value: str) -> str | int:
    """extract user_id from JWT token payload without signature verification.

    useful for logging and attribution when handling blacklisted or
    invalid tokens. does not validate token authenticity.

    Args:
        token_value: JWT token string

    Returns:
        user ID from token payload, or 'unknown' if extraction fails

    Example:
        >>> token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
        >>> user_id = extract_user_id_from_token(token)
        >>> logger.warning(f"Invalid token from user_id={user_id}")
    """
    try:
        payload = jwt.decode(token_value, options={"verify_signature": False})
        return payload.get("user_id", "unknown")
    except jwt.InvalidTokenError:
        return "unknown"


def blacklist_token(token: RefreshToken) -> None:
    """blacklist a refresh token.

    a failed write raises, so a caller never treats a token that can still renew as revoked.

    Args:
        token: RefreshToken instance to blacklist
    """
    token.blacklist()


def check_token_blacklist(token: RefreshToken) -> None:
    """check if token is blacklisted (manual check with error suppression).

    attempts to check blacklist status. suppresses AttributeError if
    blacklist functionality is not available.

    Args:
        token: RefreshToken instance to check

    Raises:
        TokenError: if token is blacklisted (raised by ninja-jwt)

    Example:
        >>> refresh = RefreshToken(token_value)
        >>> check_token_blacklist(refresh)  # raises if blacklisted
    """
    with contextlib.suppress(AttributeError):
        # check_blacklist() not available in type stubs
        token.check_blacklist()  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
