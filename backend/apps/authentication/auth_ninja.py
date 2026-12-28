"""Django Ninja authentication with Bearer JWTs or Django provider sessions"""

from __future__ import annotations

import logging
from typing import Any, cast

from django.contrib.auth import get_user_model
from django.contrib.auth.models import AbstractUser, AnonymousUser
from django.http import HttpRequest
from ninja.errors import HttpError
from ninja.security.http import HttpAuthBase
from ninja_jwt.exceptions import InvalidToken, TokenError
from ninja_jwt.settings import api_settings
from ninja_jwt.tokens import AccessToken

from apps.authentication.tokens import has_ended

# get logger for authentication events
logger = logging.getLogger("cinexplorer.auth")


class InvalidBearerTokenError(HttpError):
    """a supplied Bearer credential could not authenticate the request"""

    def __init__(self) -> None:
        super().__init__(401, "Invalid authentication credentials")


class SomeoneElseSignedInError(HttpError):
    """the person signed in isn't the one the request's page shows"""

    def __init__(self) -> None:
        super().__init__(412, "Signed in as someone else")


def get_token_from_request(request: HttpRequest) -> tuple[str | None, str]:
    """extract a Bearer token and retain whether the scheme was supplied"""
    auth_header = request.META.get("HTTP_AUTHORIZATION", "")
    scheme, _, value = auth_header.partition(" ")
    if scheme.lower() == "bearer":
        token = value.strip()
        logger.debug("Bearer authentication header supplied")
        return token or None, "header"

    logger.debug("No Bearer token found in Authorization header")
    return None, "none"


class JWTSessionAuth(HttpAuthBase):
    """authenticate a Bearer access token, or the Django session when none is sent.

    CsrfProtectionMiddleware owns CSRF validation for unsafe requests,
    including session-authenticated API operations.
    """

    openapi_scheme = "bearer"

    def __call__(self, request: HttpRequest) -> AbstractUser | None:
        # unlike HttpBearer, the session path also runs without an Authorization header
        return self.authenticate(request)

    def authenticate(self, request: HttpRequest) -> AbstractUser | None:
        """authenticate the request, and refuse it when its page shows someone else.

        a page names the person it shows. it can still show whoever signed in before, while the
        browser's shared token or session is already someone else's, and must not act as them.

        Raises:
            SomeoneElseSignedInError: the person signed in isn't the one the page shows
        """
        user = self._get_signed_in_user(request)
        shown = request.headers.get("X-Shown-User")
        if user and shown is not None and shown != str(user.pk):
            raise SomeoneElseSignedInError
        return user

    def _get_signed_in_user(self, request: HttpRequest) -> AbstractUser | None:
        """authenticate user from JWT token or Django session.

        two-pattern authentication priority:
        1. Authorization header (Bearer token from browser storage - email/password users)
        2. Django session (OAuth users via django-allauth), only when no Bearer token is sent

        this method is called by Django Ninja's security system and provides
        native integration with the framework.

        Args:
            request: the HTTP request object

        Returns:
            the authenticated user or None if authentication fails
        """
        # check the Bearer access token before the provider session
        token, source = get_token_from_request(request)

        if token:
            # get user model outside try block for exception handler scope
            User = get_user_model()  # noqa: N806

            try:
                # validate token using AccessToken class (django-ninja-jwt)
                validated_token = AccessToken(token)

                # get user from token payload
                user_id = validated_token.payload[api_settings.USER_ID_CLAIM]
                user = cast(
                    AbstractUser, User.objects.get(**{api_settings.USER_ID_FIELD: user_id})
                )

                if has_ended(validated_token.payload):
                    # a signed-out sign-in's token stops working before it expires
                    logger.info("JWT token from an ended sign-in | user_id=%s", user_id)
                elif not user.is_active:
                    # an inactive account's token stops working before it expires
                    logger.warning("JWT token for an inactive account | user_id=%s", user_id)
                elif user and hasattr(user, "id"):
                    username = getattr(cast(object, user), "username", "unknown")
                    logger.debug(f"Successfully authenticated user {username} (via JWT {source})")
                    return user
                else:
                    logger.warning("JWT token validated but no valid user found")
            except InvalidToken as e:
                logger.debug(f"Invalid JWT token from {source}: {e}")
            except TokenError as e:
                logger.warning(f"JWT token error from {source}: {e}")
            except User.DoesNotExist:
                logger.warning(f"JWT token from {source} valid but user not found in database")
            except Exception as e:
                logger.error(
                    "Unexpected JWT authentication failure | error_type=%s",
                    type(e).__name__,
                    extra={"error_type": type(e).__name__},
                )
            # the browser's session can belong to someone else, so a refused token never acts as it
            return None

        # without a token, use the Django session (OAuth users).
        # SessionMiddleware sets request.user to either authenticated User or AnonymousUser.
        # cast request.user to AbstractUser for type safety.
        user = cast(AbstractUser, request.user)  # pyright: ignore[reportUnknownMemberType]
        if user.is_authenticated:
            username = getattr(cast(object, user), "username", "unknown")
            logger.debug(f"Successfully authenticated user {username} (via Django session)")
            return user

        logger.debug("No JWT token or session found")
        return None


# global instance for use in endpoints and API configuration
jwt_session_auth = JWTSessionAuth()


# enhanced dependency injection functions with proper error handling
def get_current_user(request: HttpRequest) -> AbstractUser:
    """Django Ninja dependency function to get the authenticated user.

    checks the Bearer header, or the Django session when no Bearer token is sent.

    this function provides comprehensive error handling, logging, and integrates
    natively with Django Ninja's dependency injection system.

    Args:
        request: the HTTP request object

    Returns:
        the authenticated user

    Raises:
        HttpError: 401 if authentication fails or user is not authenticated,
            412 if the request's page shows someone else
    """
    try:
        # authenticate the Bearer token or provider session.
        # note: jwt_session_auth.authenticate() internally calls get_token_from_request().
        user = jwt_session_auth.authenticate(request)

        if not user:
            logger.info(f"Authentication failed for request to {request.path}")
            raise HttpError(401, "Authentication required")

        username = getattr(cast(object, user), "username", "unknown")
        logger.debug(f"User {username} authenticated for {request.path}")
        return user
    except HttpError:
        # re-raise HttpErrors as-is
        raise
    except Exception as e:
        logger.error(
            "Unexpected current-user authentication failure | error_type=%s",
            type(e).__name__,
            extra={"error_type": type(e).__name__},
        )
        raise HttpError(500, "Internal authentication error") from e


def get_current_user_optional(request: HttpRequest) -> AbstractUser | None:
    """Django Ninja dependency function to optionally get the authenticated user.

    checks the Bearer header, or the Django session when no Bearer token is sent.

    anonymous reads remain public when no Bearer credential was supplied.
    a supplied credential must authenticate, otherwise a 401 lets the client renew
    rather than silently lose user data. a request whose page shows someone else gets a 412.
    """
    try:
        user = jwt_session_auth.authenticate(request)
    except SomeoneElseSignedInError:
        raise
    except Exception as error:
        # authentication failures may quote credentials; log only the exception type
        logger.error(
            "Optional authentication failed | error_type=%s",
            type(error).__name__,
            extra={"error_type": type(error).__name__},
        )
        user = None

    if user:
        username = getattr(cast(object, user), "username", "unknown")
        logger.debug(f"Optional auth: User {username} authenticated")
    else:
        _, source = get_token_from_request(request)
        if source == "header":
            raise InvalidBearerTokenError
        logger.debug("Optional auth: No authenticated user (this is okay)")
    return user


def optional_session_auth(request: HttpRequest) -> AbstractUser | AnonymousUser:
    """resolve optional sign-in before Ninja checks an operation's limits"""
    return get_current_user_optional(request) or AnonymousUser()


# native Django Ninja integration utilities
def get_auth_error_responses() -> dict[int, dict[str, Any]]:
    """get standardized error response schemas for OpenAPI documentation

    Returns:
        dictionary mapping status codes to error response schemas
    """
    return {
        401: {
            "description": "Authentication required",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Authentication required",
                        "error_code": "AUTH_REQUIRED",
                        "type": "authentication_error",
                    }
                }
            },
        },
        500: {
            "description": "Internal authentication error",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Internal authentication error",
                        "error_code": "AUTH_INTERNAL_ERROR",
                        "type": "server_error",
                    }
                }
            },
        },
    }
