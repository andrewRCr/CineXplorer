"""keep the earliest cursor that returned each film, within a browsing session.

A subsequent request filters out films from earlier cursors. Redis stores film
IDs as sorted-set members and the starting cursor of their response as scores.
Each update preserves the earliest cursor and refreshes the session's TTL.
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
CACHE_KEY_PREFIX = "pagination_session:v2"
SESSION_TTL_SECONDS = 3600  # 1 hour


class DeduplicationTracker:
    """track returned films by session, tab, and filter combination."""

    def __init__(self, session_id: str, context_id: str = "") -> None:
        """initialize deduplication tracker

        Args:
            session_id: Django session key (from request.session.session_key)
            context_id: optional tab isolation ID (from X-Pagination-Context header).
                       defaults to empty string for backwards compatibility.
        """
        self._session_id = session_id
        self._context_id = context_id

    def get_returned_ids(self, params: HashableParams, *, before_cursor: int) -> set[int]:
        """retrieve IDs recorded for requests starting before this cursor"""
        cache_key = self._generate_cache_key(params)

        try:
            client = get_atomic_set_client()
            if client is None:
                return set()

            return client.members_before_score(cache_key, before_cursor)

        except (RedisError, ValueError) as e:
            logger.error(
                "Redis unavailable for get_returned_ids. "
                "Falling back to empty set (cross-page dedup disabled). | error_type=%s",
                type(e).__name__,
                extra={"error_type": type(e).__name__},
            )
            return set()

    def add_returned_ids(self, params: HashableParams, ids: list[int], *, cursor: int) -> None:
        """record returned IDs at the cursor where this response began"""
        if not ids:
            return

        cache_key = self._generate_cache_key(params)

        try:
            client = get_atomic_set_client()
            if client is None:
                return

            client.zadd_min_and_expire(cache_key, *ids, score=cursor, seconds=SESSION_TTL_SECONDS)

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

        the version separates cursor scores from legacy unscored sets, which expire.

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
