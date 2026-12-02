"""request logging middleware for CineXplorer.

this middleware provides:
- UUID-based correlation IDs for request tracking
- request start/completion logging with timing
- sensitive data filtering
- integration with the logging system for request correlation

usage:
    add 'middleware.logging.RequestLoggingMiddleware' to MIDDLEWARE in Django settings.
"""

import logging
import time
import uuid
from typing import Protocol, cast

from django.http import HttpRequest, HttpResponse
from django.utils.deprecation import MiddlewareMixin

from apps.core.utils.logging import sanitize_log_url


class RequestWithLogging(Protocol):
    """HttpRequest with logging middleware attributes"""

    correlation_id: str
    start_time: float


# get logger for request tracking
logger = logging.getLogger("cinexplorer.requests")


class RequestLoggingMiddleware(MiddlewareMixin):
    """middleware to log HTTP requests and responses with correlation IDs.

    this middleware:
    1. generates a unique correlation ID for each request
    2. logs request start with method and path
    3. logs request completion with status code and duration
    4. filters sensitive data from logs
    5. filters health check requests (unless they're unhealthy)
    6. provides utility to access correlation ID from request.
    """

    # sensitive header names to exclude from logs
    SENSITIVE_HEADERS = {
        "authorization",
        "cookie",
        "x-api-key",
        "x-auth-token",
        "x-csrf-token",
        "x-forwarded-authorization",
    }

    # sensitive parameter names to exclude from logs
    SENSITIVE_PARAMS = {
        "password",
        "token",
        "api_key",
        "secret",
        "auth",
        "csrf_token",
        "csrfmiddlewaretoken",
        "verify",
        "reset",
        "key",
        "code",
        "state",
        "access_token",
        "refresh_token",
        "id_token",
        "query",
    }

    # health check endpoints to filter (unless unhealthy)
    HEALTH_CHECK_PATHS = {
        "/api/health-check/",
        "/api/health-check",
        "/health/",
        "/health",
        "/healthz/",
        "/healthz",
    }

    def _is_health_check(self, request: HttpRequest) -> bool:
        """check if this is a health check request

        Args:
            request: the HTTP request

        Returns:
            bool: True if this is a health check request
        """
        return request.path in self.HEALTH_CHECK_PATHS

    def _sanitize_headers(self, request: HttpRequest) -> dict[str, str]:
        """sanitize request headers by redacting sensitive values

        Args:
            request: the HTTP request

        Returns:
            dict[str, str]: sanitized headers safe for logging
        """
        sanitized = {}
        for key, value in request.headers.items():
            # case-insensitive check for sensitive headers
            if key.lower() in self.SENSITIVE_HEADERS:
                sanitized[key] = "[REDACTED]"
            else:
                sanitized[key] = str(value)[:200]  # truncate long headers
        return sanitized

    def _sanitize_query_string(self, request: HttpRequest) -> str:
        """sanitize query string by redacting sensitive parameter values

        Args:
            request: the HTTP request

        Returns:
            str: sanitized query string safe for logging
        """
        query_string = request.META.get("QUERY_STRING", "")
        if not query_string:
            return query_string

        # parse query string and redact sensitive params
        from urllib.parse import parse_qsl, urlencode

        path = request.path_info.removesuffix("/")
        sensitive_params = self.SENSITIVE_PARAMS
        if path == "/admin" or path.startswith("/admin/"):
            # Django can carry the search inside preserved filters or a login return address
            sensitive_params = sensitive_params | {"q", "_changelist_filters"}
            if path == "/admin/login":
                sensitive_params.add("next")
            elif path == "/admin/autocomplete":
                sensitive_params.add("term")

        params = parse_qsl(query_string, keep_blank_values=True)
        sanitized_params = []
        for key, value in params:
            # case-insensitive check for sensitive params
            if key.lower() in sensitive_params:
                sanitized_params.append((key, "[REDACTED]"))
            else:
                sanitized_params.append((key, value))
        return urlencode(sanitized_params)

    def process_request(self, request: HttpRequest) -> None:
        """process incoming request - generate correlation ID and log request start

        Args:
            request: the incoming HTTP request
        """
        # generate unique correlation ID for this request
        correlation_id = str(uuid.uuid4())
        request.correlation_id = correlation_id

        # record request start time for duration calculation
        request.start_time = time.time()

        # build query string for full URL (sanitize for logging)
        sanitized_query_string = self._sanitize_query_string(request)
        query_suffix = f"?{sanitized_query_string}" if sanitized_query_string else ""
        full_url = f"{request.path}{query_suffix}"

        client_ip = self._get_client_ip(request)
        user_agent = request.META.get("HTTP_USER_AGENT", "")[:100]  # truncate long user agents

        # create concise, informative log message
        log_message = f"{request.method} {full_url} from {client_ip}"

        # log with structured data for detailed analysis but readable message
        is_ajax = request.headers.get("X-Requested-With") == "XMLHttpRequest"
        logger.info(
            log_message,
            extra={
                "correlation_id": correlation_id,
                "method": request.method,
                "path": request.path,
                "full_url": full_url,
                "query_string": sanitized_query_string,
                "client_ip": client_ip,
                "user_agent": user_agent,
                "referer": sanitize_log_url(request.META.get("HTTP_REFERER", "")),
                "event_type": "request_start",
                "is_ajax": is_ajax,
                "is_health_check": self._is_health_check(request),
            },
        )

    def process_response(self, request: HttpRequest, response: HttpResponse) -> HttpResponse:
        """process outgoing response - log request completion with timing

        Args:
            request: the HTTP request
            response: the HTTP response

        Returns:
            HttpResponse: the unmodified response
        """
        # calculate request duration
        duration: float | None = None
        if hasattr(request, "start_time"):
            duration = time.time() - request.start_time

        # get correlation ID (should exist from process_request)
        correlation_id = getattr(request, "correlation_id", "unknown")

        # determine log level based on status code
        log_level = self._get_log_level_for_status(response.status_code)

        # build query string for full URL (sanitize for logging)
        sanitized_query_string = self._sanitize_query_string(request)
        query_suffix = f"?{sanitized_query_string}" if sanitized_query_string else ""
        full_url = f"{request.path}{query_suffix}"

        # create concise, informative completion message
        if duration is not None:
            duration_str = f"{round(cast(float, duration) * 1000)}ms"
        else:
            duration_str = "?ms"
        if response.status_code < 400:
            status_emoji = "✅"
        elif response.status_code < 500:
            status_emoji = "⚠️"
        else:
            status_emoji = "❌"

        base_msg = f"{status_emoji} {response.status_code} {request.method}"
        log_message = f"{base_msg} {full_url} ({duration_str}) cid={correlation_id}"

        # add response size if significant
        response_size = len(response.content) if hasattr(response, "content") else 0
        if response_size > 1024:  # only log size if > 1KB
            size_kb = round(response_size / 1024, 1)
            log_message += f" [{size_kb}KB]"

        # calculate duration in milliseconds for logging
        duration_ms = None
        if duration is not None:
            duration_ms = round(cast(float, duration) * 1000, 2)

        # expose correlation ID to clients via response header
        response["X-Request-ID"] = correlation_id

        # log request completion with structured data
        logger.log(
            log_level,
            log_message,
            extra={
                "correlation_id": correlation_id,
                "method": request.method,
                "path": request.path,
                "full_url": full_url,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
                "response_size_bytes": response_size,
                "event_type": "request_complete",
                "is_health_check": self._is_health_check(request),
            },
        )

        return response

    def process_exception(self, request: HttpRequest, exception: Exception) -> None:
        """process unhandled exceptions - log with correlation ID

        Args:
            request: the HTTP request
            exception: the unhandled exception
        """
        # always log exceptions, even for health checks (they indicate real problems)

        # calculate duration if possible
        duration: float | None = None
        if hasattr(request, "start_time"):
            duration = time.time() - request.start_time

        correlation_id = getattr(request, "correlation_id", "unknown")

        # build query string for full URL (sanitize for logging)
        sanitized_query_string = self._sanitize_query_string(request)
        query_suffix = f"?{sanitized_query_string}" if sanitized_query_string else ""
        full_url = f"{request.path}{query_suffix}"

        # create informative exception message with correlation ID
        if duration is not None:
            duration_str = f"{round(cast(float, duration) * 1000)}ms"
        else:
            duration_str = "?ms"
        exception_msg = str(exception)[:200]
        log_message = (
            f"💥 EXCEPTION {request.method} {full_url} "
            f"({duration_str}) cid={correlation_id} - "
            f"{exception.__class__.__name__}: {exception_msg}"
        )

        # calculate duration in milliseconds for logging
        duration_ms = None
        if duration is not None:
            duration_ms = round(cast(float, duration) * 1000, 2)
        # log exception with full context
        logger.error(
            log_message,
            extra={
                "correlation_id": correlation_id,
                "method": request.method,
                "path": request.path,
                "full_url": full_url,
                "exception_type": exception.__class__.__name__,
                "exception_message": str(exception),
                "duration_ms": duration_ms,
                "event_type": "request_exception",
                "is_health_check": self._is_health_check(request),
            },
            exc_info=exception,  # preserve the exception passed to this middleware callback
        )

    def _get_client_ip(self, request: HttpRequest) -> str:
        """get client IP address, handling proxies

        Args:
            request: the HTTP request

        Returns:
            str: client IP address
        """
        # check for forwarded headers first (common in Docker/proxy setups)
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            return str(x_forwarded_for).split(",")[0].strip()

        x_real_ip = request.META.get("HTTP_X_REAL_IP")
        if x_real_ip:
            return str(x_real_ip)

        return str(request.META.get("REMOTE_ADDR", "unknown"))

    def _get_log_level_for_status(self, status_code: int) -> int:
        """determine appropriate log level based on HTTP status code

        Args:
            status_code: HTTP response status code

        Returns:
            int: logging level constant
        """
        if status_code >= 500:
            return logging.ERROR
        if status_code >= 400:
            return logging.WARNING
        return logging.INFO


def get_correlation_id(request: HttpRequest) -> str | None:
    """utility function to get correlation ID from request object.

    this function can be used throughout the application to access
    the correlation ID for the current request.

    Args:
        request: the HTTP request object

    Returns:
        str: the correlation ID, or None if not available

    Example:
        from middleware.logging import get_correlation_id

        def my_view(request):
            correlation_id = get_correlation_id(request)
            logger.info("Processing view", extra={'correlation_id': correlation_id})
    """
    return getattr(request, "correlation_id", None)
