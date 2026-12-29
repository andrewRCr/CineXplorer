"""API Response wrapper for consistent handling of HTTP responses.

this module provides a standardized way to handle API responses across
all HTTP clients in the application, ensuring consistent access to
response data, status codes, headers, timing, and error information.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

# shared mapping of standard rate limit headers to normalized keys
RATE_LIMIT_HEADER_MAPPING: dict[str, str] = {
    "x-ratelimit-limit": "limit",
    "x-ratelimit-remaining": "remaining",
    "x-ratelimit-reset": "reset",
    "retry-after": "retry_after",
}


@dataclass
class ApiResponse:
    """standardized wrapper for HTTP API responses.

    provides consistent access to response data, metadata, timing,
    and error information regardless of the underlying HTTP client.
    """

    # core response data
    status_code: int
    data: Mapping[str, object] | Sequence[object] | str | None = None
    headers: dict[str, str] | None = None

    # request metadata
    correlation_id: str | None = None
    duration_ms: int | None = None
    endpoint: str | None = None
    method: str = "GET"

    # error information
    error_message: str | None = None
    error_details: str | None = None
    error_category: str | None = None

    # raw response (for debugging)
    raw_response: object | None = None

    def is_success(self) -> bool:
        """check if the response indicates success (2xx status codes)"""
        return 200 <= self.status_code < 300

    def get_json_data(self) -> dict[str, object] | None:
        """get response data as JSON dictionary.

        returns None if data is not a dictionary.
        """
        if isinstance(self.data, dict):
            return self.data
        return None

    def __str__(self) -> str:
        """string representation for logging and debugging"""
        status_desc = "SUCCESS" if self.is_success() else "ERROR"
        return (
            f"ApiResponse({status_desc}, status={self.status_code}, "
            f"correlation_id={self.correlation_id}, duration={self.duration_ms}ms)"
        )
