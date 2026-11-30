"""Fixed-window counters keep an expiry when Redis recreates a key."""

from __future__ import annotations

import time
from copy import deepcopy
from uuid import uuid4

import pytest
from django.conf import settings
from django.core.cache import caches
from django.http import HttpRequest
from django.test import RequestFactory, override_settings
from freezegun import freeze_time
from redis import Redis
from redis.typing import KeyT

from apps.core.tests.test_helpers import create_user
from apps.user_movie_data.throttles import SaveThrottle


@pytest.mark.django_db
def test_counter_recreated_by_increment_expires(monkeypatch: pytest.MonkeyPatch) -> None:
    user = create_user()
    request: HttpRequest = RequestFactory().patch("/api/user-movie-data/550")
    request.auth = user  # pyright: ignore[reportAttributeAccessIssue] - Ninja adds auth at runtime
    window_seconds = 60
    elapsed = 43
    throttle = SaveThrottle(limit=1, window_seconds=window_seconds)
    cache_settings = deepcopy(settings.CACHES)
    cache_settings["default"]["KEY_PREFIX"] = f"fixed-window-test-{uuid4().hex}"

    with (
        override_settings(CACHES=cache_settings, TESTING=False),
        freeze_time(f"2026-11-10 12:00:{elapsed}"),
    ):
        cache_backend = caches["default"]
        key = f"movie-save:{window_seconds}:{int(time.time()) - elapsed}:{user.pk}"
        redis_key = cache_backend.make_key(key)
        real_exists = Redis.exists
        deleted = False

        def delete_after_exists(client: Redis, *keys: KeyT) -> object:
            nonlocal deleted
            found = real_exists(client, *keys)
            if keys == (redis_key,) and found == 1 and not deleted:
                deleted = client.delete(redis_key) == 1
            return found

        # Django creates a new client for each cache operation.
        monkeypatch.setattr(Redis, "exists", delete_after_exists)
        redis_url = str(cache_settings["default"]["LOCATION"])
        try:
            assert throttle.allow_request(request) is True
            assert deleted
            assert cache_backend.get(key) == 1
            # redis-py leaves from_url's optional keyword arguments untyped.
            with Redis.from_url(redis_url) as redis_client:  # pyright: ignore[reportUnknownMemberType]
                ttl = redis_client.ttl(redis_key)
            assert isinstance(ttl, int)
            remaining = window_seconds - elapsed
            assert remaining - 1 <= ttl <= remaining
        finally:
            cache_backend.delete(key)
