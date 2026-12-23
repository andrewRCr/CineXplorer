"""unit tests for DeduplicationTracker helper class.

tests session-based cross-page deduplication via Redis cache:
- core functionality: get/add/clear returned IDs, TTL, graceful degradation
- session scoping: user isolation via different session IDs
- context ID: multi-tab isolation via X-Pagination-Context header
- params hash: deterministic hashing of BrowseServiceParams
- atomic operations: ZADD/a score range/DEL for thread safety

all tests mock the AtomicSetOperations Protocol interface, not the raw Redis
client. the adapter handles bytes↔int conversion internally.
"""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from apps.movie.services.api_boundary.browse_service_params import BrowseServiceParams
from apps.movie.services.deduplication_tracker import DeduplicationTracker
from apps.movie.tests.mock_paths import DEDUP_GET_CLIENT

# alias for backwards compatibility with existing tests
GET_CLIENT_PATH = DEDUP_GET_CLIENT


# ============================================================================
# test fixtures
# ============================================================================


@pytest.fixture
def mock_client() -> MagicMock:
    """create a mock AtomicSetOperations client for isolated unit testing.

    returns a MagicMock that simulates the AtomicSetOperations Protocol interface.
    unlike raw Redis, members_before_score returns set[int] (adapter handles conversion).
    """
    client = MagicMock()
    client.members_before_score.return_value = set()  # default: empty set of ints
    client.zadd_min_and_expire.return_value = 0  # default: no new elements added
    client.delete.return_value = False  # default: key didn't exist
    return client


@pytest.fixture
def sample_params() -> BrowseServiceParams:
    """standard params combination for testing"""
    return BrowseServiceParams(
        genres="16,10751",
        sort_by="popularity.desc",
        year_min=2020,
        year_max=2024,
    )


@pytest.fixture
def sample_params_with_search() -> BrowseServiceParams:
    """params combination including search-like filters"""
    return BrowseServiceParams(
        keywords="spirited,away",
        sort_by="relevance",
    )


# ============================================================================
# core functionality tests
# ============================================================================


class TestGetReturnedIds:
    """tests for get_returned_ids() method"""

    def test_returns_empty_set_for_new_session(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test get_returned_ids() returns empty set for new session.

        scenario: first request for a session with no prior pagination.
        expected: return empty set (no IDs have been returned yet).
        """
        mock_client.members_before_score.return_value = set()  # no cached data

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="new_session")
            result = manager.get_returned_ids(sample_params, before_cursor=2)

        assert result == set()
        mock_client.members_before_score.assert_called_once()

    def test_retrieves_stored_ids_correctly(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test get_returned_ids() retrieves stored IDs correctly.

        scenario: session has previously returned movie IDs 1-20.
        expected: return the set of stored IDs.
        """
        # protocol adapter returns set[int] directly (not bytes)
        stored_ids = {1, 2, 3, 4, 5, 10, 15, 20, 100, 129}
        mock_client.members_before_score.return_value = stored_ids

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="existing_session")
            result = manager.get_returned_ids(sample_params, before_cursor=2)

        assert result == stored_ids
        assert isinstance(result, set)


class TestAddReturnedIds:
    """tests for add_returned_ids() method"""

    def test_stores_movie_ids_in_cache(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test add_returned_ids() stores movie IDs via Redis ZADD.

        scenario: first page returns movie IDs 1-20.
        expected: IDs stored via ZADD for this session + params combination.
        """
        new_ids = list(range(1, 21))  # [1, 2, ..., 20]

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.add_returned_ids(sample_params, new_ids, cursor=1)

        # verify ZADD was called with all IDs
        mock_client.zadd_min_and_expire.assert_called_once()
        call_args = mock_client.zadd_min_and_expire.call_args
        # first arg is key, rest are IDs
        added_ids = set(call_args[0][1:])
        assert added_ids == set(new_ids)

    def test_appends_to_existing_ids(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test add_returned_ids() appends to existing IDs (page 2 scenario).

        scenario: page 1 returned IDs 1-20, page 2 returns 21-40.
        expected: ZADD adds new IDs to existing set (atomic, no read needed).

        note: with atomic ZADD, we don't need to read existing IDs first.
        Redis handles the union internally.
        """
        new_ids = list(range(21, 41))  # [21, 22, ..., 40]

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.add_returned_ids(sample_params, new_ids, cursor=1)

        # verify ZADD was called (atomic add, no read required)
        mock_client.zadd_min_and_expire.assert_called_once()
        call_args = mock_client.zadd_min_and_expire.call_args
        added_ids = set(call_args[0][1:])
        assert added_ids == set(new_ids)

    def test_handles_duplicate_ids_in_input(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test add_returned_ids() handles duplicate IDs in input gracefully.

        scenario: input list contains duplicate IDs (shouldn't happen, but defensive).
        expected: ZADD handles duplicates naturally (set semantics).
        """
        ids_with_dupes = [1, 2, 3, 1, 2, 3, 4, 5]

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.add_returned_ids(sample_params, ids_with_dupes, cursor=1)

        # ZADD called - Redis handles dedup internally
        mock_client.zadd_min_and_expire.assert_called_once()


class TestClearSession:
    """tests for clear_session() method"""

    def test_removes_all_ids_for_params_combination(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test clear_session() removes all IDs for params combination.

        scenario: user navigates back to page 1 (fresh start).
        expected: session state cleared via Redis DELETE.
        """
        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.clear_session(sample_params)

        mock_client.delete.assert_called_once()


class TestSessionTTL:
    """tests for session TTL (time-to-live) behavior"""

    def test_session_ttl_set_correctly(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test session TTL set correctly (1 hour default).

        scenario: store IDs in session.
        expected: TTL of 3600 seconds (1 hour) set via EXPIRE.
        """
        new_ids = [1, 2, 3]

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.add_returned_ids(sample_params, new_ids, cursor=1)

        # verify the IDs were added with a TTL of 3600 seconds
        mock_client.zadd_min_and_expire.assert_called_once()
        ttl = mock_client.zadd_min_and_expire.call_args.kwargs["seconds"]
        assert ttl == 3600, f"Expected TTL of 3600 seconds (1 hour), got {ttl}"


class TestGracefulDegradation:
    """tests for graceful degradation when Redis is unavailable"""

    def test_get_returns_empty_set_when_redis_unavailable(
        self,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test graceful degradation when Redis unavailable (get).

        scenario: Redis connection fails during get_returned_ids().
        expected: return empty set, don't crash (within-page dedup still works).
        """
        with patch(GET_CLIENT_PATH, return_value=None):
            manager = DeduplicationTracker(session_id="test_session")
            result = manager.get_returned_ids(sample_params, before_cursor=2)

        assert result == set()

    def test_add_silently_fails_when_redis_unavailable(
        self,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test graceful degradation when Redis unavailable (add).

        scenario: Redis connection fails during add_returned_ids().
        expected: silently fail, don't crash (pagination continues without cross-page dedup).
        """
        with patch(GET_CLIENT_PATH, return_value=None):
            manager = DeduplicationTracker(session_id="test_session")
            # should not raise exception
            manager.add_returned_ids(sample_params, [1, 2, 3], cursor=1)

    def test_clear_silently_fails_when_redis_unavailable(
        self,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test graceful degradation when Redis unavailable (clear).

        scenario: Redis connection fails during clear_session().
        expected: silently fail, don't crash.
        """
        with patch(GET_CLIENT_PATH, return_value=None):
            manager = DeduplicationTracker(session_id="test_session")
            # should not raise exception
            manager.clear_session(sample_params)


# ============================================================================
# session scoping tests (issue #1 - user isolation)
# ============================================================================


class TestSessionScoping:
    """tests for session-based isolation (different users get different state)"""

    def test_different_session_ids_generate_different_cache_keys(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test different session IDs generate different cache keys.

        scenario: two users (different session IDs) browse with same params.
        expected: each user's session state is isolated (different cache keys).
        """
        cache_keys_used: list[str] = []

        def capture_key(key: str, *args: int, score: int, seconds: int) -> int:
            cache_keys_used.append(key)
            return len(args)  # return number of IDs added

        mock_client.zadd_min_and_expire.side_effect = capture_key

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            # user 1
            manager1 = DeduplicationTracker(session_id="user1_session_abc")
            manager1.add_returned_ids(sample_params, [1, 2, 3], cursor=1)

            # user 2
            manager2 = DeduplicationTracker(session_id="user2_session_xyz")
            manager2.add_returned_ids(sample_params, [4, 5, 6], cursor=1)

        assert len(cache_keys_used) == 2
        assert cache_keys_used[0] != cache_keys_used[1], "Session isolation violated"

    def test_same_session_same_params_same_state(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test same session ID + same params = same session state.

        scenario: same user makes multiple requests with same params.
        expected: all requests share the same session state (same cache key).
        """
        cache_keys_used: list[str] = []

        def capture_key_for_score(key: str, score: int) -> set[int]:
            cache_keys_used.append(key)
            return set()

        mock_client.members_before_score.side_effect = capture_key_for_score

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="same_session")
            manager.get_returned_ids(sample_params, before_cursor=2)
            manager.get_returned_ids(sample_params, before_cursor=2)
            manager.get_returned_ids(sample_params, before_cursor=2)

        assert len(cache_keys_used) == 3
        assert all(k == cache_keys_used[0] for k in cache_keys_used), "Same key expected"

    def test_same_session_different_params_different_state(
        self,
        mock_client: MagicMock,
    ) -> None:
        """test same session ID + different params = different session state.

        scenario: same user browses with different genre params.
        expected: different params combinations have separate session state.
        """
        params1 = BrowseServiceParams(genres="16", sort_by="popularity.desc")
        params2 = BrowseServiceParams(genres="28", sort_by="popularity.desc")

        cache_keys_used: list[str] = []

        def capture_key(key: str, *args: int, score: int, seconds: int) -> int:
            cache_keys_used.append(key)
            return len(args)

        mock_client.zadd_min_and_expire.side_effect = capture_key

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="same_session")
            manager.add_returned_ids(params1, [1, 2, 3], cursor=1)
            manager.add_returned_ids(params2, [4, 5, 6], cursor=1)

        assert len(cache_keys_used) == 2
        assert cache_keys_used[0] != cache_keys_used[1], "Params isolation violated"


# ============================================================================
# context ID tests (issue #2 - multi-tab isolation)
# ============================================================================


class TestContextIdIsolation:
    """tests for multi-tab isolation via X-Pagination-Context header"""

    def test_different_context_ids_generate_different_cache_keys(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test different context IDs generate different cache keys.

        scenario: same user with two browser tabs browsing same params.
        expected: each tab has isolated pagination state.
        """
        cache_keys_used: list[str] = []

        def capture_key(key: str, *args: int, score: int, seconds: int) -> int:
            cache_keys_used.append(key)
            return len(args)

        mock_client.zadd_min_and_expire.side_effect = capture_key

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            # tab 1
            manager1 = DeduplicationTracker(session_id="user_session", context_id="tab1_uuid")
            manager1.add_returned_ids(sample_params, [1, 2, 3], cursor=1)

            # tab 2
            manager2 = DeduplicationTracker(session_id="user_session", context_id="tab2_uuid")
            manager2.add_returned_ids(sample_params, [4, 5, 6], cursor=1)

        assert len(cache_keys_used) == 2
        assert cache_keys_used[0] != cache_keys_used[1], "Context isolation violated"

    def test_same_session_same_context_same_params_same_state(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test same session + same context + same params = same session state.

        scenario: multiple requests from same tab with same params.
        expected: all share the same session state.
        """
        cache_keys_used: list[str] = []

        def capture_key_for_score(key: str, score: int) -> set[int]:
            cache_keys_used.append(key)
            return set()

        mock_client.members_before_score.side_effect = capture_key_for_score

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="user_session", context_id="tab1")
            manager.get_returned_ids(sample_params, before_cursor=2)
            manager.get_returned_ids(sample_params, before_cursor=2)

        assert len(cache_keys_used) == 2
        assert cache_keys_used[0] == cache_keys_used[1]

    def test_same_session_different_context_same_params_different_state(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test same session + different context + same params = different state.

        scenario: two tabs with same params but different context IDs.
        expected: tabs have isolated pagination state.
        """
        cache_keys_used: list[str] = []

        def capture_key(key: str, *args: int, score: int, seconds: int) -> int:
            cache_keys_used.append(key)
            return len(args)

        mock_client.zadd_min_and_expire.side_effect = capture_key

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager1 = DeduplicationTracker(session_id="same_session", context_id="context_A")
            manager1.add_returned_ids(sample_params, [1, 2, 3], cursor=1)

            manager2 = DeduplicationTracker(session_id="same_session", context_id="context_B")
            manager2.add_returned_ids(sample_params, [4, 5, 6], cursor=1)

        assert cache_keys_used[0] != cache_keys_used[1]

    def test_context_id_optional_backwards_compatibility(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test context ID is optional (backwards compatibility).

        scenario: request without X-Pagination-Context header (legacy client).
        expected: works correctly, context_id defaults to empty string.
        """
        mock_client.members_before_score.return_value = set()

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            # no context_id provided (defaults to empty string)
            manager = DeduplicationTracker(session_id="test_session")
            result = manager.get_returned_ids(sample_params, before_cursor=2)

        assert result == set()
        mock_client.members_before_score.assert_called_once()

    def test_explicit_empty_context_id_same_as_default(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test explicit empty context_id behaves same as default.

        scenario: context_id="" vs not provided.
        expected: generate same cache key.
        """
        cache_keys_used: list[str] = []

        def capture_key_for_score(key: str, score: int) -> set[int]:
            cache_keys_used.append(key)
            return set()

        mock_client.members_before_score.side_effect = capture_key_for_score

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            # without context_id (default)
            manager1 = DeduplicationTracker(session_id="test_session")
            manager1.get_returned_ids(sample_params, before_cursor=2)

            # with explicit empty context_id
            manager2 = DeduplicationTracker(session_id="test_session", context_id="")
            manager2.get_returned_ids(sample_params, before_cursor=2)

        assert cache_keys_used[0] == cache_keys_used[1]


# ============================================================================
# params hash tests
# ============================================================================


class TestParamsHash:
    """tests for params hash generation (deterministic hashing)"""

    def test_same_params_generate_same_hash(
        self,
        mock_client: MagicMock,
    ) -> None:
        """test same params generate same cache key.

        scenario: identical BrowseServiceParams instances.
        expected: generate same cache key.
        """
        params1 = BrowseServiceParams(genres="16,28", sort_by="popularity.desc", year_min=2020)
        params2 = BrowseServiceParams(genres="16,28", sort_by="popularity.desc", year_min=2020)

        cache_keys_used: list[str] = []

        def capture_key_for_score(key: str, score: int) -> set[int]:
            cache_keys_used.append(key)
            return set()

        mock_client.members_before_score.side_effect = capture_key_for_score

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.get_returned_ids(params1, before_cursor=2)
            manager.get_returned_ids(params2, before_cursor=2)

        assert cache_keys_used[0] == cache_keys_used[1], "Same params should hash equally"

    def test_different_params_generate_different_keys(
        self,
        mock_client: MagicMock,
    ) -> None:
        """test different params generate different session keys.

        scenario: different param values (e.g., different genres).
        expected: different cache keys.
        """
        params1 = BrowseServiceParams(genres="16", sort_by="popularity.desc")
        params2 = BrowseServiceParams(genres="28", sort_by="popularity.desc")
        params3 = BrowseServiceParams(genres="16", sort_by="vote_average.desc")

        cache_keys_used: list[str] = []

        def capture_key_for_score(key: str, score: int) -> set[int]:
            cache_keys_used.append(key)
            return set()

        mock_client.members_before_score.side_effect = capture_key_for_score

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.get_returned_ids(params1, before_cursor=2)
            manager.get_returned_ids(params2, before_cursor=2)
            manager.get_returned_ids(params3, before_cursor=2)

        # all three should be different
        assert len(set(cache_keys_used)) == 3, "Different params should generate different keys"

    def test_none_values_excluded_from_hash(
        self,
        mock_client: MagicMock,
    ) -> None:
        """test None values are excluded from hash (exclude_none=True).

        scenario: params with explicit None vs params without field.
        expected: both hash the same (None values excluded).
        """
        # BrowseServiceParams has many optional fields that default to None
        params_minimal = BrowseServiceParams(genres="16")
        params_explicit_none = BrowseServiceParams(genres="16", sort_by=None, year_min=None)

        cache_keys_used: list[str] = []

        def capture_key_for_score(key: str, score: int) -> set[int]:
            cache_keys_used.append(key)
            return set()

        mock_client.members_before_score.side_effect = capture_key_for_score

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.get_returned_ids(params_minimal, before_cursor=2)
            manager.get_returned_ids(params_explicit_none, before_cursor=2)

        assert cache_keys_used[0] == cache_keys_used[1], "None values should not affect hash"


# ============================================================================
# atomic Redis operations tests (thread safety)
# ============================================================================


class TestAtomicRedisOperations:
    """tests for atomic Redis operations (race condition prevention).

    these tests verify that add_returned_ids() uses atomic ZADD operation
    rather than read-modify-write (get -> union -> set), which has race conditions.

    without atomic operations, concurrent requests can lose data:
    - request A reads {1-20}, Request B reads {1-20} (before A writes)
    - A writes {1-40}, B writes {1-20, 41-60} -> IDs {21-40} lost!

    with ZADD, both requests atomically add their IDs - no data loss.
    """

    def test_add_returned_ids_uses_atomic_zadd(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test add_returned_ids() uses atomic ZADD command.

        scenario: add IDs to session.
        expected: implementation calls ZADD directly (not get -> union -> set).
        """
        mock_client.zadd_min_and_expire.return_value = 3  # number of new elements added

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.add_returned_ids(sample_params, [1, 2, 3], cursor=1)

        # verify ZADD was called (atomic operation)
        mock_client.zadd_min_and_expire.assert_called_once()
        call_args = mock_client.zadd_min_and_expire.call_args

        # first arg is the key, rest are the IDs to add
        assert 1 in call_args[0] or 1 in call_args[0][1:], "ZADD should include ID 1"
        assert 2 in call_args[0] or 2 in call_args[0][1:], "ZADD should include ID 2"
        assert 3 in call_args[0] or 3 in call_args[0][1:], "ZADD should include ID 3"

        # verify TTL was set
        assert call_args.kwargs["seconds"] == 3600
        assert call_args.kwargs["score"] == 1

    def test_get_returned_ids_uses_score_range(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test get_returned_ids() uses a score range command.

        scenario: retrieve IDs from session.
        expected: implementation calls a score range to get set members.
        """
        # protocol adapter returns set[int] directly
        mock_client.members_before_score.return_value = {1, 2, 3}

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            result = manager.get_returned_ids(sample_params, before_cursor=2)

        assert mock_client.members_before_score.call_args.args[1] == 2

        # verify result is a set of integers
        assert result == {1, 2, 3}

    def test_clear_session_uses_delete(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test clear_session() uses DELETE command.

        scenario: clear session state.
        expected: implementation calls DELETE to remove the key.
        """
        mock_client.delete.return_value = True  # key existed and was deleted

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")
            manager.clear_session(sample_params)

        # verify DELETE was called
        mock_client.delete.assert_called_once()

    def test_concurrent_adds_preserve_all_ids(
        self,
        mock_client: MagicMock,
        sample_params: BrowseServiceParams,
    ) -> None:
        """test concurrent add operations preserve all IDs (ZADD is atomic).

        scenario: two "concurrent" requests add different IDs to same session.
        expected: all IDs preserved (no data loss from race condition).

        note: this simulates the concurrent scenario by calling add_returned_ids
        twice with the underlying mock tracking cumulative ZADD calls.
        True concurrency testing would require threading, but this verifies
        the implementation uses the atomic pattern.
        """
        added_ids: list[int] = []

        def track_zadd(key: str, *ids: int, score: int, seconds: int) -> int:
            added_ids.extend(ids)
            return len(ids)

        mock_client.zadd_min_and_expire.side_effect = track_zadd

        with patch(GET_CLIENT_PATH, return_value=mock_client):
            manager = DeduplicationTracker(session_id="test_session")

            # simulate two "concurrent" requests adding different IDs
            manager.add_returned_ids(sample_params, [1, 2, 3, 4, 5], cursor=1)
            manager.add_returned_ids(sample_params, [6, 7, 8, 9, 10], cursor=1)

        # with atomic ZADD, all IDs should be added (no overwrite/loss)
        assert set(added_ids) == {1, 2, 3, 4, 5, 6, 7, 8, 9, 10}, (
            "Atomic ZADD should preserve all IDs from both requests"
        )
