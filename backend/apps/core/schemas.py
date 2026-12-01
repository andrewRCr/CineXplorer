"""Django Ninja schemas for core app endpoints.

This module provides Pydantic schemas for:
- Frontend logging API (receiving frontend log entries)
- Logging health check endpoint
- Error codes and categories (shared with frontend via OpenAPI)
"""

from __future__ import annotations

from enum import StrEnum
from typing import Literal

from ninja import Schema

# =============================================================================
# error codes and categories
# =============================================================================


class ErrorCode(StrEnum):
    """Standardized error codes for API responses.

    These codes are auto-generated to TypeScript via OpenAPI for type-safe
    error handling across the frontend/backend boundary.
    """

    # authentication errors
    EMAIL_NOT_VERIFIED = "email_not_verified"
    INVALID_CREDENTIALS = "invalid_credentials"
    ACCOUNT_DISABLED = "account_disabled"
    ACCOUNT_LOCKED = "account_locked"
    INVALID_AUTHORIZATION = "invalid_authorization"
    INVALID_REFRESH_TOKEN = "invalid_refresh_token"

    # user management errors
    USERNAME_EXISTS = "username_exists"
    EMAIL_EXISTS = "email_exists"
    INVALID_USERNAME = "invalid_username"
    WEAK_PASSWORD = "weak_password"

    # movie data errors
    MOVIE_NOT_FOUND = "movie_not_found"
    INVALID_RATING = "invalid_rating"
    DUPLICATE_RATING = "duplicate_rating"

    # general API errors
    VALIDATION_ERROR = "validation_error"
    PERMISSION_DENIED = "permission_denied"
    RESOURCE_NOT_FOUND = "resource_not_found"
    RATE_LIMITED = "rate_limited"


class ErrorCategory(StrEnum):
    """Error categories for grouping related error codes."""

    AUTHENTICATION = "authentication"
    USER_MANAGEMENT = "user_management"
    MOVIE_DATA = "movie_data"
    API_GENERAL = "api_general"


class ApiErrorSchema(Schema):
    """Standard API error structure for error responses.

    This schema is exposed in OpenAPI to enable type-safe error handling
    in the frontend with auto-generated TypeScript types.
    """

    code: ErrorCode
    message: str
    category: ErrorCategory | None = None
    field: str | None = None  # for validation errors on specific fields
    details: dict[str, object] | None = None


# frontend logging schemas


class FrontendLogEntrySchema(Schema):
    """Schema for frontend log entries sent to the backend.

    The frontend sends structured log data to enable centralized logging,
    monitoring, and debugging of client-side issues.
    """

    level: Literal["DEBUG", "INFO", "WARNING", "WARN", "ERROR", "CRITICAL"]  # required: log level
    message: str  # required: log message
    timestamp: str  # required: ISO format timestamp
    data: dict[str, object] | None = None  # optional: additional structured data
    correlation_id: str | None = None  # optional: request correlation ID
    user_agent: str | None = None  # optional: browser user agent
    url: str | None = None  # optional: frontend URL where log occurred
    user_id: int | None = None  # optional: authenticated user ID
    session_id: str | None = None  # optional: frontend session ID
    source: str = "frontend"  # default: log source identifier
    environment: str | None = None  # optional: environment (development, production)
    browser_info: dict[str, object] | None = None  # optional: browser context
    recent_interactions: list[object] | None = None  # optional: user interaction history


class FrontendLogSuccessResponse(Schema):
    """Response for successful log entry submission."""

    success: bool
    message: str


class FrontendLogErrorResponse(Schema):
    """Response for failed log entry submission."""

    success: bool
    error: str
    max_size_bytes: int | None = None  # only included for payload too large errors


# logging health check schemas


class LogHealthCheckResponse(Schema):
    """Response for logging system health check."""

    status: str  # "healthy" or "unhealthy"
    service: str  # "logging"
    correlation_id: str | None = None  # only included on success
    timestamp: str | None = None  # only included on success
    error: str | None = None  # only included on failure


# development console logging schemas


class DevConsoleLogRequest(Schema):
    """Request schema for development console log file writes."""

    log_line: str  # formatted log line to write to file


class DevConsoleLogResponse(Schema):
    """Response schema for development console log writes."""

    status: str  # "ok" or "error"
    file: str | None = None  # file name written to (on success)
    error: str | None = None  # error message (on failure)


__all__ = [
    "ApiErrorSchema",
    "DevConsoleLogRequest",
    "DevConsoleLogResponse",
    "ErrorCategory",
    "ErrorCode",
    "FrontendLogEntrySchema",
    "FrontendLogErrorResponse",
    "FrontendLogSuccessResponse",
    "LogHealthCheckResponse",
]


class HealthCheckResponse(Schema):
    """A successful readiness response."""

    status: Literal["healthy"]


class ServiceUnavailableResponse(Schema):
    """A readiness failure without internal connection details."""

    detail: str


class ErrorResponseSchema(Schema):
    """The error response sent by shared handlers."""

    detail: str
    code: ErrorCode | None = None
