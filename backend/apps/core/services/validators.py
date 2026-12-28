"""response validation utilities for type-safe API response processing.

this module provides validators that bridge the gap between generic ApiResponse
objects and specific Pydantic model validation, ensuring type safety throughout
the service layer.
"""

from __future__ import annotations

import logging
from typing import NoReturn

from pydantic import BaseModel, ValidationError

from apps.core.exceptions import InvalidInputError, NotFoundError, UpstreamError

from .api_response import ApiResponse

logger = logging.getLogger(__name__)


def raise_upstream_error(response: ApiResponse, *, lookup: bool = False) -> NoReturn:
    """raise the client-facing error for a failed upstream response.

    neither TMDB's status nor its error text reaches the client; every error carries a
    fixed message. TMDB rejecting the request's parameters (400 or 422) is a 400, and
    on a lookup by ID its 404 is a 404. TMDB rate limiting the server's shared key is a
    503, a timeout is a 504, and every other failure is a 502, including TMDB rejecting
    the API key: passed through, that 401 would read as the visitor's own session
    expiring.

    Args:
        response: failed ApiResponse from the TMDB client
        lookup: True when the request fetched one resource by ID, so a 404 means that
            resource does not exist rather than that the integration is broken

    Raises:
        NotFoundError: 404, for a lookup TMDB answered with 404
        InvalidInputError: 400, when TMDB rejected the request's parameters
        UpstreamError: 503 when TMDB is busy, 504 on a timeout, 502 otherwise
    """
    status = response.status_code
    if status == 404 and lookup:
        raise NotFoundError("Resource not found")
    if status in (400, 422):
        raise InvalidInputError("Invalid request")
    if status == 429:
        raise UpstreamError("External API is busy, please try again later", status_code=503)
    if status == 504:
        raise UpstreamError("External API timed out", status_code=504)
    raise UpstreamError("External API error")


def _raise_unexpected_format(data: object, expected: str) -> NoReturn:
    logger.error(
        "TMDB response has the wrong format | expected=%s | data_type=%s",
        expected,
        type(data).__name__,
    )
    raise UpstreamError("TMDB returned an unexpected response format")


def validate_tmdb_response[T: BaseModel](response: ApiResponse, model: type[T]) -> T:
    """type-safe validation of TMDB API responses.

    bridges the gap between generic ApiResponse.data and specific Pydantic models
    by performing proper type narrowing and validation.

    Args:
        response: ApiResponse object from TMDB API call
        model: Pydantic model class to validate against

    Returns:
        validated Pydantic model instance

    Raises:
        InvalidInputError: if TMDB rejected the request's parameters (see raise_upstream_error)
        UpstreamError: if the response failed otherwise, or its data has the wrong format or
            fails validation
    """
    # check if the API call was successful
    if not response.is_success():
        raise_upstream_error(response)

    # type narrowing - ensure we have dict data
    if not isinstance(response.data, dict):
        _raise_unexpected_format(response.data, "object")

    # validate with Pydantic model
    try:
        return model.model_validate(response.data)
    except ValidationError as e:
        logger.error(
            "TMDB response validation failed | error_type=%s",
            type(e).__name__,
            extra={
                "model": model.__name__,
                "error_type": type(e).__name__,
                "error_count": e.error_count(),
            },
        )
        raise UpstreamError("TMDB response validation failed") from e


def validate_tmdb_list_response[T: BaseModel](
    response: ApiResponse, item_model: type[T]
) -> list[T]:
    """type-safe validation of TMDB API list responses.

    validates responses that contain lists of items, ensuring each item
    conforms to the expected Pydantic model.

    Args:
        response: ApiResponse object from TMDB API call
        item_model: Pydantic model class for list items

    Returns:
        list of validated Pydantic model instances

    Raises:
        InvalidInputError: if TMDB rejected the request's parameters (see raise_upstream_error)
        UpstreamError: if the response failed otherwise, or its data has the wrong format or
            fails validation
    """
    # check if the API call was successful
    if not response.is_success():
        raise_upstream_error(response)

    # type narrowing - ensure we have list data
    if not isinstance(response.data, list):
        _raise_unexpected_format(response.data, "array")

    # validate each item in the list
    try:
        return [item_model.model_validate(item) for item in response.data]
    except ValidationError as e:
        logger.error(
            "TMDB list response validation failed | error_type=%s",
            type(e).__name__,
            extra={
                "item_model": item_model.__name__,
                "list_length": len(response.data),
                "error_type": type(e).__name__,
                "error_count": e.error_count(),
            },
        )
        raise UpstreamError("TMDB list response validation failed") from e


def validate_tmdb_paginated_response[T: BaseModel](response: ApiResponse, model: type[T]) -> T:
    """type-safe validation of TMDB paginated responses.

    specifically for TMDB responses that contain pagination metadata
    along with results (like search results, discover results, etc.).

    Args:
        response: ApiResponse object from TMDB API call
        model: Pydantic model class for the paginated response structure

    Returns:
        validated Pydantic model instance containing results and pagination

    Raises:
        InvalidInputError: if TMDB rejected the request's parameters (see raise_upstream_error)
        UpstreamError: if the response failed otherwise, or its data has the wrong format or
            fails validation
    """
    # check if the API call was successful
    if not response.is_success():
        raise_upstream_error(response)

    # type narrowing - ensure we have dict data
    if not isinstance(response.data, dict):
        _raise_unexpected_format(response.data, "object")

    # validate the paginated response structure
    try:
        return model.model_validate(response.data)
    except ValidationError as e:
        logger.error(
            "TMDB paginated response validation failed | error_type=%s",
            type(e).__name__,
            extra={
                "model": model.__name__,
                "error_type": type(e).__name__,
                "error_count": e.error_count(),
            },
        )
        raise UpstreamError("TMDB paginated response validation failed") from e


__all__ = [
    "raise_upstream_error",
    "validate_tmdb_list_response",
    "validate_tmdb_paginated_response",
    "validate_tmdb_response",
]
