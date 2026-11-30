"""Request limits for movie suggestions."""

from __future__ import annotations

from django.contrib.auth.models import AbstractBaseUser
from django.http import HttpRequest

from apps.core.throttles import FixedWindowThrottle


class MovieSuggestionThrottle(FixedWindowThrottle):
    """Count by account when signed in and by client address otherwise."""

    def get_cache_key(self, request: HttpRequest, window_start: int) -> str:
        user = getattr(request, "auth", None)
        if isinstance(user, AbstractBaseUser):
            return f"movie-suggestion-account:{window_start}:{user.pk}"
        return f"movie-suggestion-address:{window_start}:{self.get_ident(request)}"
