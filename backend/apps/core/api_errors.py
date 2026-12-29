"""turn exceptions raised while answering an API request into JSON error responses.

every error body has the shape `{"detail": str, "code": str}`, with `code` only when
one applies. Ninja's own handlers already answer `HttpError` and `Http404` this way,
and keep doing so; services that raise `HttpError` move to the domain exceptions in
`apps.core.exceptions` as they change.
"""

from __future__ import annotations

import logging
from math import ceil

from django.core.exceptions import RequestDataTooBig
from django.http import HttpRequest, HttpResponse
from ninja import NinjaAPI
from ninja.errors import Throttled, ValidationError
from redis.exceptions import RedisError

from apps.authentication.auth_ninja import InvalidBearerTokenError
from apps.core.exceptions import DomainError
from apps.core.schemas import ErrorCode

logger = logging.getLogger(__name__)


def register_error_handlers(api: NinjaAPI) -> None:
    """register handlers for authentication, domain and request errors"""

    @api.exception_handler(InvalidBearerTokenError)
    def invalid_bearer_token(request: HttpRequest, exc: InvalidBearerTokenError) -> HttpResponse:
        response = api.create_response(request, error_body(exc.message), status=exc.status_code)
        response["WWW-Authenticate"] = 'Bearer error="invalid_token"'
        return response

    @api.exception_handler(Throttled)
    def throttled(request: HttpRequest, exc: Throttled) -> HttpResponse:
        response = api.create_response(request, error_body(exc.message), status=exc.status_code)
        if exc.wait is not None:
            response["Retry-After"] = str(ceil(exc.wait))
        return response

    @api.exception_handler(DomainError)
    def domain_error(request: HttpRequest, exc: DomainError) -> HttpResponse:
        return api.create_response(
            request, error_body(exc.detail, exc.code), status=exc.status_code
        )

    @api.exception_handler(ValidationError)
    def validation_error(request: HttpRequest, exc: ValidationError) -> HttpResponse:
        return api.create_response(
            request,
            error_body(describe_validation_errors(exc), ErrorCode.VALIDATION_ERROR),
            status=422,
        )

    @api.exception_handler(RequestDataTooBig)
    def request_too_large(request: HttpRequest, exc: RequestDataTooBig) -> HttpResponse:
        logger.warning("Request body exceeded upload memory limit")
        return api.create_response(request, error_body("Request body too large"), status=413)

    @api.exception_handler(RedisError)
    def redis_unavailable(request: HttpRequest, exc: RedisError) -> HttpResponse:
        # Redis errors' text can contain connection credentials
        logger.error(
            "Redis unavailable answering %s %s: %s",
            request.method,
            request.path,
            type(exc).__name__,
        )
        detail = "This isn't available right now. Try again in a few minutes."
        return api.create_response(request, error_body(detail), status=503)

    @api.exception_handler(Exception)
    def unhandled_error(request: HttpRequest, exc: Exception) -> HttpResponse:
        # the client gets a fixed message whatever the setting of DEBUG; the log keeps the
        # traceback, since an unexpected error can't be diagnosed without it
        logger.error("Unhandled error answering %s %s", request.method, request.path, exc_info=exc)
        return api.create_response(request, error_body("Internal server error"), status=500)


def error_body(detail: str, code: ErrorCode | None = None) -> dict[str, str]:
    """build an error response body, leaving `code` out when there is none"""
    if code is None:
        return {"detail": detail}
    return {"detail": detail, "code": code.value}


def describe_validation_errors(exc: ValidationError) -> str:
    """name each invalid field with Pydantic's message for it, such as "page: ..."."""
    parts: list[str] = []
    for error in exc.errors:
        location = error.get("loc", ())
        message = error.get("msg", "Invalid value")
        parts.append(f"{location[-1]}: {message}" if location else str(message))
    return "; ".join(parts)
