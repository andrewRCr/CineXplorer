"""Protocol-based Redis adapter for type-safe atomic sorted-set operations.

provides a typed interface for atomic Redis sorted-set operations through Django's cache backend.
The adapter isolates type-unsafe access to Django and redis-py's sync/async return types.

architecture:
    - AtomicSortedSetOperations Protocol defines the type-safe interface
    - DjangoRedisAdapter implements the Protocol, handling all type conversions
    - business logic depends only on the Protocol, achieving zero type ignores

why this exists:
    Django's cache interface doesn't type raw Redis client access, and redis-py
    uses Union[Awaitable[T], T] return types to support both sync and async modes.
    this adapter isolates these typing issues to a single location.

usage:
    from apps.core.services.redis_client import get_atomic_set_client

    client = get_atomic_set_client()
    if client is not None:
        client.zadd_min_and_expire("my_set", 1, 2, 3, score=1, seconds=3600)
        members = client.members_before_score("my_set", 2)  # returns set[int]
        client.delete("my_set")
"""

from __future__ import annotations

import logging
from typing import Protocol

from django.core.cache import cache
from redis.exceptions import RedisError

logger = logging.getLogger("cinexplorer.redis")


class AtomicSortedSetOperations(Protocol):
    """type-safe interface for atomic Redis sorted-set operations.

    this Protocol defines the contract for session-based pagination tracking.
    any implementation (real Redis adapter, mock, fake) can satisfy this interface.

    members and scores are integers for session pagination.
    """

    def zadd_min_and_expire(self, key: str, *values: int, score: int, seconds: int) -> int:
        """atomically store the lowest score for each value and refresh the TTL.

        both happen or neither does, even when the caller stops waiting for Redis.

        Args:
            key: Redis key name
            *values: integer values to add
            score: score to use if the member is new or its current score is higher
            seconds: TTL in seconds

        Returns:
            number of new members added (not already in set)
        """
        ...

    def members_before_score(self, key: str, score: int) -> set[int]:
        """get members with scores strictly below the given score

        Args:
            key: Redis key name
            score: exclusive upper bound

        Returns:
            set of integer values, or empty set if key doesn't exist
        """
        ...

    def delete(self, key: str) -> bool:
        """delete a key

        Args:
            key: Redis key name

        Returns:
            True if key existed and was deleted, False otherwise
        """
        ...


class DjangoRedisAdapter:
    """adapter implementing AtomicSortedSetOperations using Django's Redis cache.

    ALL type ignores are contained in this class. business logic that depends
    on AtomicSortedSetOperations has zero type ignores.

    type ignores explained:
    - attr-defined: Django cache doesn't expose _cache or get_client() in types
    - union-attr: redis-py returns Union[Awaitable, T] for sync/async compatibility
    - arg-type: type conversions from redis-py's generic returns.
    """

    def __init__(self) -> None:
        """initialize adapter, acquiring Redis client from Django cache

        Raises:
            AttributeError: if cache backend doesn't support raw Redis access
        """
        self._client = self._get_redis_client()

    def _get_redis_client(self) -> object:
        """get underlying Redis client from Django cache.

        returns object type to avoid redis.Redis generic issues.
        we know it's a Redis client internally.
        """
        cache_backend = cache._cache  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        return cache_backend.get_client(write=True)  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]

    def zadd_min_and_expire(self, key: str, *values: int, score: int, seconds: int) -> int:
        """write the minimum observed member scores and TTL in one transaction"""
        if not values:
            return 0
        pipeline = self._client.pipeline(transaction=True)  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        pipeline.zadd(key, dict.fromkeys(values, score), lt=True)  # pyright: ignore[reportUnknownMemberType]
        pipeline.expire(key, seconds)  # pyright: ignore[reportUnknownMemberType]
        added, _ = pipeline.execute()  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
        return int(added)  # pyright: ignore[reportUnknownArgumentType]

    def members_before_score(self, key: str, score: int) -> set[int]:
        """get members with scores strictly below the given score"""
        raw_result = self._client.zrange(key, 0, score - 1, byscore=True)  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        # Redis returns bytes, convert to int
        return {int(member) for member in raw_result}  # pyright: ignore[reportUnknownArgumentType, reportUnknownVariableType]

    def delete(self, key: str) -> bool:
        """delete a key"""
        result = self._client.delete(key)  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
        return bool(result)  # pyright: ignore[reportUnknownArgumentType]


def get_atomic_set_client() -> AtomicSortedSetOperations | None:
    """factory function to get an AtomicSortedSetOperations implementation.

    returns None if Redis is unavailable (graceful degradation).
    callers should handle None by falling back to degraded behavior
    (e.g., skip cross-page deduplication).

    Returns:
        AtomicSortedSetOperations implementation, or None if unavailable

    Example:
        client = get_atomic_set_client()
        if client is not None:
            seen_ids = client.members_before_score("pagination:session123", 2)
            client.zadd_min_and_expire("pagination:session123", 1, 2, 3, score=1, seconds=3600)
    """
    try:
        return DjangoRedisAdapter()
    except AttributeError:
        logger.warning(
            "Cache backend does not support raw Redis client access. "
            "Ensure CACHES['default']['BACKEND'] is RedisCache."
        )
        return None
    except RedisError as e:
        logger.error(
            "Failed to initialize Redis adapter | error_type=%s",
            type(e).__name__,
            extra={"error_type": type(e).__name__},
        )
        return None
