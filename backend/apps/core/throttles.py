"""Rate limits for API requests."""

from __future__ import annotations

import logging
import math
import time
from abc import ABC, abstractmethod
from threading import local

from django.conf import settings
from django.core.cache import cache
from django.http import HttpRequest
from ninja.throttling import BaseThrottle

from apps.authentication.throttles import TestAwareAnonThrottle

logger = logging.getLogger(__name__)


class _FixedWindowRequestState(local):
    wait_seconds: int


class FixedWindowThrottle(BaseThrottle, ABC):
    """Count attempts in the shared cache and allow requests through on cache errors."""

    def __init__(self, limit: int, window_seconds: int) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._state = _FixedWindowRequestState()

    @abstractmethod
    def get_cache_key(self, request: HttpRequest, window_start: int) -> str | None:
        """Return a key for the request's subject and window, or None to skip counting."""

    def allow_request(self, request: HttpRequest) -> bool:
        if getattr(settings, "TESTING", False) and not getattr(
            request, "_test_enable_throttling", False
        ):
            return True
        now = time.time()
        start = int(now // self.window_seconds) * self.window_seconds
        key = self.get_cache_key(request, start)
        if key is None:
            return True
        remaining = max(1, math.ceil(start + self.window_seconds - now))
        self._state.wait_seconds = remaining
        try:
            for attempt in range(2):
                cache.add(key, 0, timeout=remaining)
                try:
                    count = cache.incr(key)
                except ValueError:
                    # Expiry or eviction can remove a key after add and before incr.
                    if attempt:
                        raise
                    continue
                if count == 1:
                    # Redis can recreate a key without expiry after Django checks it exists.
                    cache.touch(key, timeout=remaining)
                return count <= self.limit
        except Exception as error:  # noqa: BLE001 - this boundary must never raise
            # Throttle evaluation is outside Ninja's error handler. Cache errors must
            # never escape; their text can contain connection credentials.
            logger.error(  # noqa: TRY400
                "Fixed-window counter unavailable for %s: %s",
                type(self).__name__,
                type(error).__name__,
            )
        return True

    def wait(self) -> float:
        return self._state.wait_seconds


class FrontendLogThrottle(TestAwareAnonThrottle):
    """Keep frontend log history separate from authentication attempts.

    Reports are accepted while Redis is unavailable, when they matter most.
    """

    scope = "frontend_logs"
    allow_when_unavailable = True
