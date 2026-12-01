"""HTTP utilities for request/response handling.

this module provides helper functions for extracting client information,
building error responses, and other HTTP-related operations used across
the API layer.
"""

from django.conf import settings
from django.http import HttpRequest


def get_client_info(request: HttpRequest) -> tuple[str, str]:
    """extract client IP and user agent from request for logging

    Args:
        request: the Django HTTP request object

    Returns:
        tuple of (client_ip, user_agent) where unknown values default to 'unknown'

    Example:
        >>> client_ip, user_agent = get_client_info(request)
        >>> logger.info("User action", extra={"client_ip": client_ip, "user_agent": user_agent})
    """
    client_ip = request.META.get("REMOTE_ADDR", "unknown")
    user_agent = request.META.get("HTTP_USER_AGENT", "unknown")
    return client_ip, user_agent


def build_error_response(
    error: str,
    *,
    debug_detail: str | None = None,
) -> dict[str, object]:
    """build standardized error response with optional DEBUG detail.

    creates a consistent error response structure that includes debug
    information only when DEBUG mode is enabled.

    Args:
        error: the user-facing error message
        debug_detail: additional technical detail (only included if DEBUG=True)

    Returns:
        dictionary with error message and optional debug detail

    Example:
        >>> response = build_error_response(
        ...     "Token has been revoked", debug_detail="Token blacklisted at 2025-10-20 14:30:00"
        ... )
        >>> # in production (DEBUG=False): {"error": "Token has been revoked"}
        >>> # in dev (DEBUG=True): {"error": "...", "detail": "Token blacklisted..."}
    """
    error_response: dict[str, object] = {"error": error}
    if settings.DEBUG and debug_detail is not None:
        error_response["detail"] = debug_detail
    return error_response
