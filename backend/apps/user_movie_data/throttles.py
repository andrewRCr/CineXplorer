"""Atomic fixed-window counters for each authenticated user's saves."""

from __future__ import annotations

from django.contrib.auth.models import AbstractBaseUser
from django.http import HttpRequest

from apps.core.throttles import FixedWindowThrottle


class SaveThrottle(FixedWindowThrottle):
    """Count each authenticated user's save attempts."""

    _key_prefix = "movie-save"

    def get_cache_key(self, request: HttpRequest, window_start: int) -> str | None:
        user = getattr(request, "auth", None)
        if not isinstance(user, AbstractBaseUser):
            return None
        return f"{self._key_prefix}:{self.window_seconds}:{window_start}:{user.pk}"


class MoveThrottle(SaveThrottle):
    """Count list moves separately from saves."""

    _key_prefix = "movie-move"
