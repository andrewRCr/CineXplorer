"""DeduplicationTracker - session-based cross-page deduplication via Redis.

this module provides session-scoped tracking of returned movie IDs to prevent
duplicates across pagination boundaries. uses atomic Redis SET operations for
thread-safe concurrent request handling.

architecture:
    - session isolation: each user session has separate pagination state
    - context isolation: multi-tab support via X-Pagination-Context header
    - filter isolation: different filter combinations have separate state
    - atomic operations: SADD/SMEMBERS/DEL prevent race conditions

cache key format:
    pagination_session:{session_id}:{context_id}:{params_hash}

thread safety:
    uses Redis SADD (atomic set-add) instead of read-modify-write pattern.
    this prevents data loss when concurrent requests modify the same session:

    without SADD (race condition):
        request A reads {1-20}, Request B reads {1-20} (before A writes)
        A writes {1-40}, B writes {1-20, 41-60} -> IDs {21-40} lost!

    with SADD (atomic):
        both requests atomically add their IDs - no data loss.

type safety:
    this module achieves zero type ignores by:
    - depending on AtomicSetOperations Protocol (not raw Redis client)
    - using HashableParams Protocol (satisfied by any Pydantic model).
"""

from __future__ import annotations

import hashlib
import json
import logging
from typing import Protocol

from redis.exceptions import RedisError

from apps.core.services.redis_client import get_atomic_set_client

logger = logging.getLogger("cinexplorer.pagination")


class HashableParams(Protocol):
    """protocol for params that can be hashed for cache key generation.

    any Pydantic BaseModel satisfies this protocol automatically.
    this allows DeduplicationTracker to work with BrowseServiceParams,
    SearchServiceParams, or any future params type.
    """

    def model_dump(self, *, exclude_none: bool = False) -> dict[str, object]:
        """serialize params to dict for hashing"""
        ...


# constants
CACHE_KEY_PREFIX = "pagination_session"
SESSION_TTL_SECONDS = 3600  # 1 hour


class DeduplicationTracker:
    """tracks returned movie IDs for cross-page deduplication.

    manages session-scoped state to prevent duplicate movies when paginating
    through TMDB results. uses Redis SET operations for thread-safe concurrent
    request handling.

    Attributes:
        session_id: Django session key for user isolation
        context_id: optional tab isolation ID from X-Pagination-Context header

    Example:
        tracker = DeduplicationTracker(
            session_id=request.session.session_key,
            context_id=request.headers.get("X-Pagination-Context", "")
        )

        # Get previously returned IDs
        seen_ids = tracker.get_returned_ids(params)

        # After returning new movies, track them
        tracker.add_returned_ids(params, [movie.tmdb_id for movie in results])

        # On page 1, clear session for fresh start
        tracker.clear_session(params)
    """

    def __init__(self, session_id: str, context_id: str = "") -> None:
        """initialize deduplication tracker

        Args:
            session_id: Django session key (from request.session.session_key)
            context_id: optional tab isolation ID (from X-Pagination-Context header).
                       defaults to empty string for backwards compatibility.
        """
        self._session_id = session_id
        self._context_id = context_id

    def get_returned_ids(self, params: HashableParams) -> set[int]:
        """retrieve IDs of movies already returned in this session.

        uses Redis SMEMBERS for atomic retrieval of all set members.

        Args:
            params: service parameters (Pydantic-validated at API boundary)

        Returns:
            set of TMDB movie IDs previously returned, or empty set if none
            or Redis unavailable
        """
        cache_key = self._generate_cache_key(params)

        try:
            client = get_atomic_set_client()
            if client is None:
                return set()

            return client.smembers(cache_key)

        except (RedisError, ValueError) as e:
            logger.error(
                "Redis unavailable for get_returned_ids. "
                "Falling back to empty set (cross-page dedup disabled). | error_type=%s",
                type(e).__name__,
                extra={"error_type": type(e).__name__},
            )
            return set()

    def add_returned_ids(self, params: HashableParams, ids: list[int]) -> None:
        """add movie IDs to the session's returned set.

        uses Redis SADD for atomic set-add operation, preventing race conditions
        when concurrent requests modify the same session.

        Args:
            params: service parameters (Pydantic-validated at API boundary)
            ids: list of TMDB movie IDs to track as returned
        """
        if not ids:
            return

        cache_key = self._generate_cache_key(params)

        try:
            client = get_atomic_set_client()
            if client is None:
                return

            # SADD atomically adds members to set (no race conditions), and the TTL is
            # set or refreshed with it
            client.sadd_and_expire(cache_key, *ids, seconds=SESSION_TTL_SECONDS)

        except RedisError as e:
            logger.error(
                "Redis unavailable for add_returned_ids. "
                "Continuing without cross-page dedup tracking. | error_type=%s",
                type(e).__name__,
                extra={"error_type": type(e).__name__},
            )

    def clear_session(self, params: HashableParams) -> None:
        """clear all returned IDs for this filter combination.

        called when user navigates to page 1 for a fresh start.

        Args:
            params: service parameters (Pydantic-validated at API boundary)
        """
        cache_key = self._generate_cache_key(params)

        try:
            client = get_atomic_set_client()
            if client is None:
                return

            client.delete(cache_key)

        except RedisError as e:
            logger.error(
                "Redis unavailable for clear_session. "
                "Session may have stale state. | error_type=%s",
                type(e).__name__,
                extra={"error_type": type(e).__name__},
            )

    def _generate_cache_key(self, params: HashableParams) -> str:
        """generate cache key for this session + context + params combination.

        format: pagination_session:{session_id}:{context_id}:{params_hash}.

        Args:
            params: service parameters to include in key

        Returns:
            unique cache key string
        """
        params_hash = self._generate_params_hash(params)
        return f"{CACHE_KEY_PREFIX}:{self._session_id}:{self._context_id}:{params_hash}"

    def _generate_params_hash(self, params: HashableParams) -> str:
        """generate deterministic hash of service parameters.

        uses Pydantic's model_dump() for consistent serialization.
        excludes None values to ensure params with same non-None values hash equally.
        excludes pagination-related fields (tmdb_page_start) so the same filter
        combination shares a session across pages.

        Args:
            params: service parameters to hash

        Returns:
            8-character hex hash of parameters
        """
        # model_dump with exclude_none ensures consistent hashing
        # sort_keys in json.dumps ensures key order independence
        params_dict = params.model_dump(exclude_none=True)

        # exclude pagination-related fields from hash - these don't affect
        # which movies should be deduplicated, only which page we're on
        params_dict.pop("tmdb_page_start", None)

        sorted_json = json.dumps(params_dict, sort_keys=True, separators=(",", ":"))

        # generate short hash (8 chars is sufficient for uniqueness)
        return hashlib.sha256(sorted_json.encode()).hexdigest()[:8]
