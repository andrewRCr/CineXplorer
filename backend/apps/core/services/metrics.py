"""lightweight metrics and monitoring service for CineXplorer.

provides a simple abstraction for recording metrics and errors that can be
extended to integrate with monitoring systems (Prometheus, Datadog, Sentry, etc.)
without requiring immediate infrastructure setup.

current implementation: structured logging with metric-friendly format.
future: can be extended to emit to Prometheus, StatsD, or other backends.
"""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


class MetricsService:
    """simple metrics service using structured logging.

    this provides a metrics abstraction that can be easily extended to integrate
    with monitoring backends (Prometheus, Datadog, Sentry, etc.) when needed.

    current implementation logs metrics in a structured format that can be
    parsed by log aggregation systems (ELK, Splunk, CloudWatch, etc.).
    """

    @staticmethod
    def increment(
        metric_name: str,
        labels: dict[str, Any] | None = None,  # Any: mixed types from monitoring systems
        value: int = 1,
    ) -> None:
        """increment a counter metric

        Args:
            metric_name: metric name (e.g., 'login_failed_total')
            labels: optional labels/tags (e.g., {'service': 'auth', 'user_id': 123})
            value: increment value (default: 1)

        Example:
            MetricsService.increment(
                'login_failed_total',
                labels={'service': 'authentication', 'user_id': 123}
            )
        """
        labels = labels or {}

        # log in structured format for metrics aggregation
        logger.info(
            f"METRIC_INCREMENT: {metric_name}",
            extra={
                "metric_type": "counter",
                "metric_name": metric_name,
                "metric_value": value,
                "metric_labels": labels,
            },
        )

        # TODO: add Prometheus/StatsD integration when monitoring backend is configured.
        # a connected Prometheus counter can record this metric.

    @staticmethod
    def record_error(
        error_type: str,
        error_message: str,
        context: dict[str, Any] | None = None,  # Any: error context accepts mixed diagnostic data
        exception: Exception | None = None,
    ) -> None:
        """record an error event for monitoring/alerting

        Args:
            error_type: error classification (e.g., 'authentication_failure')
            error_message: human-readable error description
            context: optional context data (user_id, request_id, etc.)
            exception: optional exception object for stack trace

        Example:
            MetricsService.record_error(
                'authentication_failure',
                'Failed to authenticate user',
                context={'user_id': 123, 'email': 'user@example.com'},
                exception=e
            )
        """
        context = context or {}

        # log error with structured context
        log_extra = {
            "error_type": error_type,
            "error_context": context,
        }

        if exception:
            logger.error(
                f"ERROR_EVENT: {error_type} - {error_message}", extra=log_extra, exc_info=exception
            )
        else:
            logger.error(f"ERROR_EVENT: {error_type} - {error_message}", extra=log_extra)

        # TODO: add Sentry/error tracking integration when configured.
        # a connected error tracker can capture this exception and context.


# singleton instance for convenience
_metrics = MetricsService()


def increment(
    metric_name: str,
    labels: dict[str, Any] | None = None,  # Any: labels accept mixed types from monitoring systems
    value: int = 1,
) -> None:
    """convenience function for incrementing metrics"""
    _metrics.increment(metric_name, labels, value)


def record_error(
    error_type: str,
    error_message: str,
    context: dict[str, Any] | None = None,  # Any: error context accepts mixed diagnostic data
    exception: Exception | None = None,
) -> None:
    """convenience function for recording errors"""
    _metrics.record_error(error_type, error_message, context, exception)
