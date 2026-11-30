"""Request limits for public movie reads."""

from __future__ import annotations

from django.contrib.auth.models import AbstractBaseUser
from django.http import HttpRequest

from apps.core.throttles import FixedWindowThrottle


class MovieReadThrottle(FixedWindowThrottle):
    """Count by account when signed in and by client address otherwise."""

    def __init__(self, counter: str, *, limit: int = 60, window_seconds: int = 60) -> None:
        super().__init__(limit=limit, window_seconds=window_seconds)
        self.counter = counter

    def get_cache_key(self, request: HttpRequest, window_start: int) -> str:
        user = getattr(request, "auth", None)
        if isinstance(user, AbstractBaseUser):
            return f"{self.counter}-account:{window_start}:{user.pk}"
        return f"{self.counter}-address:{window_start}:{self.get_ident(request)}"


class MovieSuggestionThrottle(MovieReadThrottle):
    """Use the existing suggestions counter namespace."""

    def __init__(self, limit: int, window_seconds: int) -> None:
        super().__init__("movie-suggestion", limit=limit, window_seconds=window_seconds)
