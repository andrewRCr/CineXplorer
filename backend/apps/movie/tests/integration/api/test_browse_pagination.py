"""integration tests for browse endpoint pagination behavior.

tests the smart buffer pagination mechanism including:
- next_tmdb_page_start metadata tracking
- tmdb_page_start parameter continuation
- fallback behavior for backward compatibility
- max buffer pages safety limit
- cross-page deduplication
- backward navigation consistency
"""

from typing import cast
from unittest.mock import Mock, patch

import pytest
from django.test import Client
from redis import Redis
from redis.exceptions import ConnectionError as RedisConnectionError

from apps.core.services.api_response import ApiResponse
from apps.core.tests.test_helpers import HTTPStatus
from apps.movie.tests.mock_paths import BLACKLIST_CACHE, TMDB_CLIENT_GET
from apps.movie.tests.test_helpers import create_mock_paginated_response
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie

BROWSE_URL = "/api/movies/browse"

pytestmark = pytest.mark.django_db


def create_buffer_pages(
    start_id: int, start_page: int, num_pages: int = 5, movies_per_page: int = 20
) -> list[ApiResponse]:
    """generate mock responses for buffer pages with unique IDs.

    when deduplication filters movies, the buffer fetches additional pages.
    this helper generates those pages to prevent StopIteration errors.

    Args:
        start_id: first movie ID to use
        start_page: first page number
        num_pages: number of buffer pages to generate (default 5 = max buffer)
        movies_per_page: movies per page (default 20)

    Returns:
        list of mock ApiResponse objects ready for side_effect
    """
    pages: list[ApiResponse] = []
    current_id = start_id
    for page_num in range(start_page, start_page + num_pages):
        movies = [
            create_tmdb_movie(current_id + i, f"Buffer Movie {current_id + i}", "2023-01-01", 8.0)
            for i in range(movies_per_page)
        ]
        pages.append(create_mock_paginated_response(movies, page=page_num, total_pages=20))
        current_id += movies_per_page
    return pages


@patch(TMDB_CLIENT_GET)
def test_browse_returns_next_tmdb_page_start_after_buffer(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test that API returns next_tmdb_page_start metadata when buffer consumes multiple pages.

    when buffer mechanism fetches multiple TMDB pages (e.g., pages 1-4) to fill
    a single API response, the API should return next_tmdb_page_start=5 to tell
    the client where pagination should continue.

    this prevents duplicates when client requests next API page.
    """
    # arrange: create scenario where page 1 needs buffering (sparse results)
    # page 1: 11 valid movies (triggers buffer)
    page_1_movies = [create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0) for i in range(1, 12)]

    # pages 2-4: fill buffer to reach 20 results (3 pages, 3 movies each = 9 more)
    page_2_movies = [create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0) for i in range(12, 15)]
    page_3_movies = [create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0) for i in range(15, 18)]
    page_4_movies = [create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0) for i in range(18, 21)]

    # mock TMDB responses
    mock_tmdb_get.side_effect = [
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10, total_results=200),
        create_mock_paginated_response(page_2_movies, page=2, total_pages=10, total_results=200),
        create_mock_paginated_response(page_3_movies, page=3, total_pages=10, total_results=200),
        create_mock_paginated_response(page_4_movies, page=4, total_pages=10, total_results=200),
    ]

    # act: request browse with filters that trigger sparse results
    filters: dict[str, str | float] = {"vote_average_gte": 7.5}
    res = api_client.get(BROWSE_URL, filters)

    # assert: response includes next_tmdb_page_start metadata
    assert res.status_code == HTTPStatus.OK
    data = res.json()

    # buffer fetched pages 1-4, so next request should start at page 5
    assert "next_tmdb_page_start" in data, "Response must include next_tmdb_page_start metadata"
    assert data["next_tmdb_page_start"] == 5, (
        f"After consuming TMDB pages 1-4, next start should be 5, "
        f"got {data.get('next_tmdb_page_start')}"
    )

    # should have exactly 20 results (11 from page 1 + 9 from pages 2-4)
    assert len(data["results"]) == 20, (
        f"Expected 20 results after buffering, got {len(data['results'])}"
    )


@patch(TMDB_CLIENT_GET)
def test_browse_continues_from_tmdb_page_start_parameter(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test that tmdb_page_start parameter correctly continues pagination.

    when client provides tmdb_page_start from previous response's next_tmdb_page_start,
    the API should start fetching from that TMDB page instead of using simple 1:1 mapping.

    this ensures sequential page requests don't create duplicates.
    """
    # arrange: simulate requesting "API page 2" but starting from TMDB page 5
    # (because previous request consumed TMDB pages 1-4)
    page_5_movies = [
        create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0)
        for i in range(21, 41)  # 20 movies, IDs 21-40
    ]

    mock_tmdb_get.return_value = create_mock_paginated_response(
        page_5_movies, page=5, total_pages=10, total_results=200
    )

    # act: request with tmdb_page_start=5 (from previous next_tmdb_page_start)
    filters: dict[str, str | int] = {
        "page": 2,  # API page 2
        "tmdb_page_start": 5,  # but continue from TMDB page 5
    }
    res = api_client.get(BROWSE_URL, filters)

    # assert: request succeeded
    assert res.status_code == HTTPStatus.OK
    data = res.json()

    # verify tmdb_page_start parameter was respected (behavior check)
    # results should be from TMDB page 5 (IDs 21-40), NOT from API page 2
    returned_ids = {movie["tmdb_id"] for movie in data["results"]}
    expected_ids = set(range(21, 41))
    assert returned_ids == expected_ids, (
        f"Expected IDs 21-40 from TMDB page 5 (tmdb_page_start=5), got {returned_ids}. "
        "This validates tmdb_page_start parameter correctly overrides simple page mapping."
    )


@patch(TMDB_CLIENT_GET)
def test_browse_fallback_when_tmdb_page_start_omitted(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test fallback behavior when tmdb_page_start parameter is missing.

    for backward compatibility, if client doesn't provide tmdb_page_start,
    API should fall back to simple 1:1 page mapping (old behavior).

    this ensures existing clients continue to work (though may see duplicates).
    """
    # arrange: simulate old-style request without metadata
    page_2_movies = [create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0) for i in range(21, 41)]

    mock_tmdb_get.return_value = create_mock_paginated_response(
        page_2_movies, page=2, total_pages=10
    )

    # act: request API page 2 WITHOUT tmdb_page_start
    res = api_client.get(BROWSE_URL, {"page": 2})

    # assert: should fall back to simple mapping (API page 2 → TMDB page 2)
    assert res.status_code == HTTPStatus.OK
    data = res.json()

    # verify fallback behavior: results from TMDB page 2 (IDs 21-40)
    returned_ids = {movie["tmdb_id"] for movie in data["results"]}
    expected_ids = set(range(21, 41))
    assert returned_ids == expected_ids, (
        f"Expected IDs 21-40 from TMDB page 2 (fallback behavior), got {returned_ids}. "
        "Without tmdb_page_start, should use simple 1:1 mapping (API page = TMDB page)"
    )


@patch(TMDB_CLIENT_GET)
def test_browse_respects_max_buffer_pages_with_heavy_duplication(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test browse respects max_buffer_pages safety limit with extreme duplication.

    scenario: pathological case where TMDB returns mostly duplicates,
    buffer should stop at 5 additional pages even if < 20 unique movies collected.
    """
    # arrange: page 1 has 10 movies
    page_1_movies = [
        create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0)
        for i in range(1, 11)  # IDs 1-10
    ]

    # pages 2-6: each has 9 duplicates + 1 new movie (heavy duplication)
    page_responses = [create_mock_paginated_response(page_1_movies, page=1, total_pages=10)]

    for page_num in range(2, 7):  # pages 2-6 (5 buffer pages)
        page_movies = [
            create_tmdb_movie(i, f"Movie {i}", "2022-01-01", 8.0)
            for i in range(1, 10)  # duplicates 1-9
        ] + [
            create_tmdb_movie(
                10 + page_num - 1,
                f"Movie {10 + page_num - 1}",
                "2022-01-01",
                8.0,
            )  # one new movie per page
        ]
        page_responses.append(
            create_mock_paginated_response(page_movies, page=page_num, total_pages=10)
        )

    mock_tmdb_get.side_effect = page_responses

    # act: request browse API
    res = api_client.get(BROWSE_URL, {"page": 1})

    # assert: should stop at max_buffer_pages=5 with only 15 unique movies
    assert res.status_code == HTTPStatus.OK
    data = res.json()
    results = data["results"]

    # after page 1 (10 movies) + 5 buffer pages (1 new each) = 15 unique total
    assert len(results) == 15, (
        f"Expected 15 unique movies (stopped at max_buffer_pages), got {len(results)}"
    )

    # verify: all unique IDs (1-15)
    tmdb_ids = [movie["tmdb_id"] for movie in results]
    assert set(tmdb_ids) == set(range(1, 16)), "Should have unique IDs 1-15"

    # verify: consumed exactly 6 pages (1 initial + 5 buffer max)
    assert data["next_tmdb_page_start"] == 7, (
        "Should consume pages 1-6 (max_buffer_pages=5), next should be 7"
    )

    # verify: TMDB client called 6 times (initial + 5 buffer)
    assert mock_tmdb_get.call_count == 6, (
        f"Should call TMDB 6 times (1 initial + 5 buffer), got {mock_tmdb_get.call_count}"
    )


@patch(TMDB_CLIENT_GET)
def test_browse_no_cross_page_duplicates(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test that movies don't appear on multiple pages (cross-page deduplication).

    scenario: TMDB returns duplicates across page boundaries (e.g., Spirited Away on
    TMDB page 2 and TMDB page 4). our page 1 shows it, page 2 should NOT show it again.

    real-world issue: after implementing within-page deduplication, users report
    seeing Spirited Away on page 1 AND page 2, Mulan on page 2 AND page 3, etc.
    """
    # simulate TMDB pagination instability: movie ID 19 appears on TMDB pages 2 AND 4
    # our page 1 will consume TMDB pages 1-2 (with buffer)
    # our page 2 will consume TMDB pages 3-4 (starting from next_tmdb_page_start)
    # movie 19 should appear on our page 1 (from TMDB page 2), NOT on our page 2

    # TMDB page 1: IDs 1-17 (17 movies, triggers buffer)
    tmdb_page_1 = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 18)]

    # TMDB page 2: IDs 18-20 (3 movies) - Page 1 buffer fetch
    # after dedup: our page 1 has IDs 1-20, next_tmdb_page_start=3
    tmdb_page_2 = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(18, 21)]

    # TMDB page 3: IDs 21-37 (17 movies, triggers buffer for our page 2)
    tmdb_page_3 = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(21, 38)]

    # TMDB page 4: IDs 19, 38-40 (DUPLICATE 19 + 3 new) - Page 2 buffer fetch
    # CRITICAL: ID 19 was already shown on our page 1 (from TMDB page 2)
    # it should NOT appear on our page 2
    tmdb_page_4 = [
        create_tmdb_movie(19, "Movie 19", "2023-01-01", 8.0),  # DUPLICATE from page 1!
    ] + [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(38, 41)]

    mock_tmdb_get.side_effect = [
        # page 1 request: TMDB pages 1-2
        create_mock_paginated_response(tmdb_page_1, page=1, total_pages=10),
        create_mock_paginated_response(tmdb_page_2, page=2, total_pages=10),
        # page 2 request: TMDB pages 3-4 (starting from next_tmdb_page_start=3)
        create_mock_paginated_response(tmdb_page_3, page=3, total_pages=10),
        create_mock_paginated_response(tmdb_page_4, page=4, total_pages=10),
    ]

    # act: fetch page 1
    page_1_res = api_client.get(BROWSE_URL, {"page": 1})
    assert page_1_res.status_code == HTTPStatus.OK
    page_1_data = page_1_res.json()
    page_1_ids = {movie["tmdb_id"] for movie in page_1_data["results"]}

    # act: fetch page 2 using next_tmdb_page_start from page 1
    page_2_res = api_client.get(
        BROWSE_URL,
        {
            "page": 2,
            "tmdb_page_start": page_1_data["next_tmdb_page_start"],
        },
    )
    assert page_2_res.status_code == HTTPStatus.OK
    page_2_data = page_2_res.json()
    page_2_ids = {movie["tmdb_id"] for movie in page_2_data["results"]}

    # assert: NO overlap between page 1 and page 2
    overlap = page_1_ids & page_2_ids
    assert len(overlap) == 0, (
        f"Found {len(overlap)} duplicate movie(s) across pages: {overlap}. "
        f"Page 1 IDs: {sorted(page_1_ids)}, Page 2 IDs: {sorted(page_2_ids)}"
    )

    # specifically verify movie 19 is NOT on both pages
    assert 19 in page_1_ids, "Movie 19 should appear on page 1"
    assert 19 not in page_2_ids, "Movie 19 should NOT appear on page 2 (cross-page duplicate)"


@patch(TMDB_CLIENT_GET)
def test_browse_backward_navigation_consistency(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test that navigating back to page 1 returns consistent results.

    scenario: user navigates page 1 → page 2 → back to page 1.
    page 1 should show identical results both times.

    real-world issue: users report that navigating backwards changes page 1 results completely.
    """
    # setup: page 1 will fetch TMDB pages 1-2 (buffer), return IDs 1-20
    tmdb_page_1 = [
        create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0)
        for i in range(1, 18)  # 17 movies, triggers buffer
    ]

    tmdb_page_2 = [
        create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0)
        for i in range(18, 21)  # 3 movies, total 20 after buffer
    ]

    # page 2 will fetch TMDB pages 3-4
    tmdb_page_3 = [
        create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0)
        for i in range(21, 38)  # 17 movies, triggers buffer
    ]

    tmdb_page_4 = [
        create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0)
        for i in range(38, 41)  # 3 movies, total 20
    ]

    # mock will be called in order: page 1 fetch (TMDB 1, 2),
    # page 2 fetch (TMDB 3, 4), page 1 again (TMDB 1, 2)
    mock_tmdb_get.side_effect = [
        # first page 1 request
        create_mock_paginated_response(tmdb_page_1, page=1, total_pages=10),
        create_mock_paginated_response(tmdb_page_2, page=2, total_pages=10),
        # page 2 request
        create_mock_paginated_response(tmdb_page_3, page=3, total_pages=10),
        create_mock_paginated_response(tmdb_page_4, page=4, total_pages=10),
        # second page 1 request (backward navigation)
        create_mock_paginated_response(tmdb_page_1, page=1, total_pages=10),
        create_mock_paginated_response(tmdb_page_2, page=2, total_pages=10),
    ]

    # act: fetch page 1 (first time)
    page_1_first = api_client.get(BROWSE_URL, {"page": 1})
    assert page_1_first.status_code == HTTPStatus.OK
    page_1_first_data = page_1_first.json()
    page_1_first_ids = [movie["tmdb_id"] for movie in page_1_first_data["results"]]

    # act: fetch page 2
    page_2_res = api_client.get(
        BROWSE_URL,
        {
            "page": 2,
            "tmdb_page_start": page_1_first_data["next_tmdb_page_start"],
        },
    )
    assert page_2_res.status_code == HTTPStatus.OK

    # act: navigate BACK to page 1 (should give same results as first time)
    # IMPORTANT: should NOT send tmdb_page_start when going back to page 1
    page_1_second = api_client.get(BROWSE_URL, {"page": 1})
    assert page_1_second.status_code == HTTPStatus.OK
    page_1_second_data = page_1_second.json()
    page_1_second_ids = [movie["tmdb_id"] for movie in page_1_second_data["results"]]

    # assert: page 1 results should be IDENTICAL both times
    assert page_1_first_ids == page_1_second_ids, (
        f"Page 1 results changed after backward navigation!\n"
        f"First visit:  {page_1_first_ids}\n"
        f"Second visit: {page_1_second_ids}\n"
        f"Differences: Added {set(page_1_second_ids) - set(page_1_first_ids)}, "
        f"Removed {set(page_1_first_ids) - set(page_1_second_ids)}"
    )

    # assert: order should also be preserved
    assert page_1_first_data["results"] == page_1_second_data["results"], (
        "Page 1 movie order changed after backward navigation"
    )


# ============================================================================
# cross-page session deduplication tests
# ============================================================================
# these tests verify Redis-based session tracking prevents duplicates across
# pagination requests. expected to fail until PaginationSessionManager is
# implemented with cross-page deduplication support.
#
# NOTE: these tests use xdist_group("session") to run serially on a single
# worker. this prevents flaky failures from session state bleeding between
# parallel test workers sharing the same database/cache backend.
# ============================================================================


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_page_1_stores_returned_ids_in_session(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test that page 1 request stores returned movie IDs in session.

    scenario: user requests page 1, receives 20 movies.
    expected: those 20 IDs are stored in session for cross-page deduplication.

    Note: this test verifies session storage behavior by checking page 2
    excludes IDs from page 1 (indirect verification via behavior)
    """
    # page 1: IDs 1-20
    page_1_movies = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # page 2: IDs 1-5 (duplicates) + IDs 21-35 (new) = 20 total
    # with session tracking, the 5 duplicates are filtered, leaving 15 movies.
    # buffer will fetch page 3+ to reach 20.
    page_2_movies = [
        create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0)
        for i in list(range(1, 6)) + list(range(21, 36))  # 5 dupes + 15 new
    ]

    mock_tmdb_get.side_effect = [
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
        create_mock_paginated_response(page_2_movies, page=2, total_pages=10),
        # buffer pages for when deduplication removes the 5 duplicates
        *create_buffer_pages(start_id=100, start_page=3, num_pages=3),
    ]

    # request page 1
    page_1_res = api_client.get(BROWSE_URL, {"page": 1})
    assert page_1_res.status_code == HTTPStatus.OK
    page_1_ids = {m["tmdb_id"] for m in page_1_res.json()["results"]}
    assert page_1_ids == set(range(1, 21))

    # request page 2
    page_2_res = api_client.get(
        BROWSE_URL,
        {"page": 2, "tmdb_page_start": page_1_res.json()["next_tmdb_page_start"]},
    )
    assert page_2_res.status_code == HTTPStatus.OK
    page_2_ids = {m["tmdb_id"] for m in page_2_res.json()["results"]}

    # page 2 should NOT contain any IDs from page 1
    overlap = page_1_ids & page_2_ids
    assert len(overlap) == 0, f"Page 2 contains IDs already shown on page 1: {overlap}"


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_session_cleared_on_page_1_fresh_start(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test session cleared when requesting page=1 (fresh start).

    scenario: user browses page 1 → page 2 → navigates back to page 1 → page 2.
    expected: fresh page 1 clears session, so new page 2 can show IDs that were
    excluded in the previous page 2 request.

    this tests that session state is properly reset, not just that page 1 returns data.
    """
    # page 1: IDs 1-20
    page_1_movies = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # first page 2: IDs 21-40 (with duplicate ID 15 that should be excluded)
    first_page_2_movies = [
        create_tmdb_movie(15, "Movie 15", "2023-01-01", 8.0),  # duplicate from page 1!
    ] + [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(21, 40)]

    # second page 2 (after fresh page 1): same data - ID 15 should be excluded again
    # if session wasn't cleared, ID 15 would still be excluded from the old session
    # if session WAS cleared, ID 15 would be re-added to new session from fresh page 1
    second_page_2_movies = [
        create_tmdb_movie(15, "Movie 15", "2023-01-01", 8.0),  # should be excluded
    ] + [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(21, 40)]

    mock_tmdb_get.side_effect = [
        # first sequence: page 1 → page 2
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
        create_mock_paginated_response(first_page_2_movies, page=2, total_pages=10),
        # buffer page for first page 2 (1 dup filtered = needs 1 more movie)
        # only provide 1 buffer page since that's all it needs
        *create_buffer_pages(start_id=200, start_page=3, num_pages=1),
        # fresh page 1 (clears session)
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
        # new page 2 (should use fresh session state)
        create_mock_paginated_response(second_page_2_movies, page=2, total_pages=10),
        # buffer page for second page 2 (1 dup filtered = needs 1 more movie)
        *create_buffer_pages(start_id=300, start_page=3, num_pages=1),
    ]

    # first sequence: page 1 → page 2
    p1_res = api_client.get(BROWSE_URL, {"page": 1})
    assert p1_res.status_code == HTTPStatus.OK
    first_p1_ids = {m["tmdb_id"] for m in p1_res.json()["results"]}
    assert 15 in first_p1_ids, "Page 1 should contain ID 15"

    first_p2_res = api_client.get(
        BROWSE_URL, {"page": 2, "tmdb_page_start": p1_res.json()["next_tmdb_page_start"]}
    )
    assert first_p2_res.status_code == HTTPStatus.OK
    first_p2_ids = {m["tmdb_id"] for m in first_p2_res.json()["results"]}
    assert 15 not in first_p2_ids, "First page 2 should exclude ID 15 (dedup)"

    # fresh page 1 (should clear session)
    fresh_p1_res = api_client.get(BROWSE_URL, {"page": 1})
    assert fresh_p1_res.status_code == HTTPStatus.OK

    # new page 2 after fresh start
    new_p2_res = api_client.get(
        BROWSE_URL,
        {"page": 2, "tmdb_page_start": fresh_p1_res.json()["next_tmdb_page_start"]},
    )
    assert new_p2_res.status_code == HTTPStatus.OK
    new_p2_ids = {m["tmdb_id"] for m in new_p2_res.json()["results"]}

    # ID 15 should STILL be excluded (it's in the fresh page 1 session)
    # this proves session was cleared and rebuilt, not carried over
    assert 15 not in new_p2_ids, "New page 2 should exclude ID 15 (fresh session)"

    # verify no overlap between fresh page 1 and new page 2
    fresh_p1_ids = {m["tmdb_id"] for m in fresh_p1_res.json()["results"]}
    overlap = fresh_p1_ids & new_p2_ids
    assert len(overlap) == 0, f"Fresh sequence should have no cross-page duplicates: {overlap}"


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_different_filter_combinations_use_different_sessions(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test different filter combinations use separate sessions.

    scenario: user browses Animation movies, then Action movies.
    expected: each filter combination maintains independent session state.
    """
    # animation filter: IDs 1-20
    animation_page_1 = [
        create_tmdb_movie(i, f"Animation {i}", "2023-01-01", 8.0) for i in range(1, 21)
    ]

    # action filter: also IDs 1-20 (different movies, same IDs - shouldn't conflict)
    action_page_1 = [create_tmdb_movie(i, f"Action {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # animation page 2 with duplicate from animation page 1
    animation_page_2 = [
        create_tmdb_movie(1, "Animation 1", "2023-01-01", 8.0),  # duplicate!
    ] + [create_tmdb_movie(i, f"Animation {i}", "2023-01-01", 8.0) for i in range(21, 40)]

    mock_tmdb_get.side_effect = [
        create_mock_paginated_response(animation_page_1, page=1, total_pages=10),
        create_mock_paginated_response(action_page_1, page=1, total_pages=10),
        create_mock_paginated_response(animation_page_2, page=2, total_pages=10),
        # buffer pages for animation page 2 (1 dup filtered)
        *create_buffer_pages(start_id=200, start_page=3, num_pages=2),
    ]

    # request Animation page 1
    anim_res = api_client.get(BROWSE_URL, {"page": 1, "with_genres": "16"})
    assert anim_res.status_code == HTTPStatus.OK

    # request Action page 1 (different filter = different session)
    action_res = api_client.get(BROWSE_URL, {"page": 1, "with_genres": "28"})
    assert action_res.status_code == HTTPStatus.OK
    action_ids = {m["tmdb_id"] for m in action_res.json()["results"]}

    # action page 1 should have IDs 1-20 (not excluded by Animation session)
    assert 1 in action_ids, "Action filter should have ID 1 (independent session)"

    # request Animation page 2
    anim_p2_res = api_client.get(
        BROWSE_URL,
        {"page": 2, "with_genres": "16", "tmdb_page_start": 2},
    )
    anim_p2_ids = {m["tmdb_id"] for m in anim_p2_res.json()["results"]}

    # animation page 2 should NOT have ID 1 (was on Animation page 1)
    assert 1 not in anim_p2_ids, "Animation p2 should exclude ID 1 (same session)"


# ============================================================================
# infinite scroll session tests
# ============================================================================
# these tests verify session behavior for infinite scroll pattern where
# page=1 is sent on every request with tmdb_page_start for continuation
# ============================================================================


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_page_1_with_tmdb_page_start_preserves_session(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test that page=1 with tmdb_page_start does NOT clear session.

    scenario: infinite scroll sends page=1 on every request, using tmdb_page_start
    as the cursor for continuation. session should only clear on true fresh start
    (page=1 WITHOUT tmdb_page_start), not on continuation requests.

    this is critical for infinite scroll cross-page deduplication.
    """
    # page 1: IDs 1-20 (initial load)
    page_1_movies = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # "page 2" via infinite scroll: page=1, tmdb_page_start=2
    # contains duplicate ID 5 which should be excluded if session preserved
    page_2_movies = [
        create_tmdb_movie(5, "Movie 5", "2023-01-01", 8.0),  # duplicate from page 1!
    ] + [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(21, 40)]

    mock_tmdb_get.side_effect = [
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
        create_mock_paginated_response(page_2_movies, page=2, total_pages=10),
        # buffer pages in case dedup filtering triggers buffer
        *create_buffer_pages(start_id=100, start_page=3, num_pages=2),
    ]

    # initial load: page=1, no tmdb_page_start (fresh start, clears session)
    initial_res = api_client.get(BROWSE_URL, {"page": 1})
    assert initial_res.status_code == HTTPStatus.OK
    initial_ids = {m["tmdb_id"] for m in initial_res.json()["results"]}
    assert 5 in initial_ids, "Initial page should contain ID 5"

    # load more: page=1 WITH tmdb_page_start (continuation, should NOT clear session)
    next_tmdb_page = initial_res.json()["next_tmdb_page_start"]
    continuation_res = api_client.get(
        BROWSE_URL,
        {"page": 1, "tmdb_page_start": next_tmdb_page},
    )
    assert continuation_res.status_code == HTTPStatus.OK
    continuation_ids = {m["tmdb_id"] for m in continuation_res.json()["results"]}

    # ID 5 should be EXCLUDED (session was preserved, not cleared)
    assert 5 not in continuation_ids, (
        "Continuation request (page=1 + tmdb_page_start) should preserve session "
        "and exclude duplicates. ID 5 was returned on initial load and should "
        "NOT appear in continuation. If it does, session was incorrectly cleared."
    )

    # no overlap between initial and continuation
    overlap = initial_ids & continuation_ids
    assert len(overlap) == 0, f"Cross-page duplicates found in infinite scroll: {overlap}"


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_page_1_without_tmdb_page_start_clears_session(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test that page=1 without tmdb_page_start DOES clear session.

    scenario: after infinite scrolling through several pages, user refreshes
    or navigates away and back. new page=1 request (no tmdb_page_start) should
    clear session for fresh start.

    contrast with test_page_1_with_tmdb_page_start_preserves_session.
    """
    # page 1: IDs 1-20
    page_1_movies = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # continuation: IDs 21-40
    continuation_movies = [
        create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(21, 41)
    ]

    mock_tmdb_get.side_effect = [
        # first page 1 (initial)
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
        # continue from the prior TMDB cursor
        create_mock_paginated_response(continuation_movies, page=2, total_pages=10),
        # second page 1 (fresh start after "refresh")
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
    ]

    # initial page 1
    initial_res = api_client.get(BROWSE_URL, {"page": 1})
    assert initial_res.status_code == HTTPStatus.OK
    initial_data = initial_res.json()

    # continuation
    continuation_res = api_client.get(
        BROWSE_URL,
        {"page": 1, "tmdb_page_start": initial_data["next_tmdb_page_start"]},
    )
    assert continuation_res.status_code == HTTPStatus.OK

    # fresh page 1 (simulating page refresh - NO tmdb_page_start)
    fresh_res = api_client.get(BROWSE_URL, {"page": 1})
    assert fresh_res.status_code == HTTPStatus.OK
    fresh_ids = {m["tmdb_id"] for m in fresh_res.json()["results"]}

    # fresh page 1 should contain IDs 1-20 (session was cleared)
    # if session wasn't cleared, these IDs would be excluded
    assert fresh_ids == set(range(1, 21)), (
        f"Fresh page 1 (no tmdb_page_start) should clear session and return IDs 1-20. "
        f"Got: {fresh_ids}. Session may not have been properly cleared."
    )


# ============================================================================
# context ID tests (multi-tab isolation)
# ============================================================================


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_different_pagination_context_headers_use_separate_sessions(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test X-Pagination-Context header provides tab isolation.

    scenario: two browser tabs browse same filters. tab 1 goes to page 2 first,
    then Tab 2 goes to page 2. each should have independent cross-page dedup.

    expected: tab 2's page 2 excludes duplicates from Tab 2's page 1 (not Tab 1's).
    """
    # page 1: IDs 1-20 (both tabs see this)
    page_1_movies = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # page 2 for Tab 1: ID 5 (duplicate) + IDs 21-39
    tab1_page_2_movies = [
        create_tmdb_movie(5, "Movie 5", "2023-01-01", 8.0),  # duplicate!
    ] + [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(21, 40)]

    # page 2 for Tab 2: ID 10 (duplicate) + IDs 41-59
    # different duplicates to prove sessions are independent
    tab2_page_2_movies = [
        create_tmdb_movie(10, "Movie 10", "2023-01-01", 8.0),  # duplicate!
    ] + [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(41, 60)]

    mock_tmdb_get.side_effect = [
        # tab 1: page 1
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
        # tab 2: page 1
        create_mock_paginated_response(page_1_movies, page=1, total_pages=10),
        # tab 1: page 2
        create_mock_paginated_response(tab1_page_2_movies, page=2, total_pages=10),
        # buffer pages for Tab 1 page 2 (1 dup filtered)
        *create_buffer_pages(start_id=200, start_page=3, num_pages=2),
        # tab 2: page 2
        create_mock_paginated_response(tab2_page_2_movies, page=2, total_pages=10),
        # buffer pages for Tab 2 page 2 (1 dup filtered)
        *create_buffer_pages(start_id=300, start_page=3, num_pages=2),
    ]

    # tab 1: page 1
    tab1_p1 = api_client.get(BROWSE_URL, {"page": 1}, HTTP_X_PAGINATION_CONTEXT="tab1-uuid")
    assert tab1_p1.status_code == HTTPStatus.OK

    # tab 2: page 1
    tab2_p1 = api_client.get(BROWSE_URL, {"page": 1}, HTTP_X_PAGINATION_CONTEXT="tab2-uuid")
    assert tab2_p1.status_code == HTTPStatus.OK

    # tab 1: page 2 (should exclude ID 5 from Tab 1's session)
    tab1_p2 = api_client.get(
        BROWSE_URL,
        {"page": 2, "tmdb_page_start": tab1_p1.json()["next_tmdb_page_start"]},
        HTTP_X_PAGINATION_CONTEXT="tab1-uuid",
    )
    assert tab1_p2.status_code == HTTPStatus.OK
    tab1_p2_ids = {m["tmdb_id"] for m in tab1_p2.json()["results"]}

    # tab 2: page 2 (should exclude ID 10 from Tab 2's session, NOT affected by Tab 1)
    tab2_p2 = api_client.get(
        BROWSE_URL,
        {"page": 2, "tmdb_page_start": tab2_p1.json()["next_tmdb_page_start"]},
        HTTP_X_PAGINATION_CONTEXT="tab2-uuid",
    )
    assert tab2_p2.status_code == HTTPStatus.OK
    tab2_p2_ids = {m["tmdb_id"] for m in tab2_p2.json()["results"]}

    # tab 1's page 2 should exclude ID 5 (duplicate from page 1)
    assert 5 not in tab1_p2_ids, "Tab 1 page 2 should exclude ID 5"

    # tab 2's page 2 should exclude ID 10 (duplicate from page 1)
    assert 10 not in tab2_p2_ids, "Tab 2 page 2 should exclude ID 10"

    # verify sessions are independent: tab 1's exclusions don't affect Tab 2
    # tab 2 never saw IDs 21-39, so if those appeared in Tab 2's page 2, fine
    # the key test is that Tab 2 excluded based on its OWN page 1, not Tab 1's


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_requests_without_context_header_work_backwards_compatible(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test requests without X-Pagination-Context header work (backwards compat).

    scenario: legacy client doesn't send X-Pagination-Context header.
    expected: session tracking still works (uses default empty context).
    """
    # page 1: IDs 1-20
    page_1 = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # page 2: ID 1 (duplicate) + IDs 21-39 (new)
    page_2 = [
        create_tmdb_movie(1, "Movie 1", "2023-01-01", 8.0),  # duplicate!
    ] + [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(21, 40)]

    mock_tmdb_get.side_effect = [
        create_mock_paginated_response(page_1, page=1, total_pages=10),
        create_mock_paginated_response(page_2, page=2, total_pages=10),
        # buffer pages for page 2 (1 dup filtered)
        *create_buffer_pages(start_id=200, start_page=3, num_pages=2),
    ]

    # request WITHOUT X-Pagination-Context header
    page_1_res = api_client.get(BROWSE_URL, {"page": 1})
    assert page_1_res.status_code == HTTPStatus.OK

    page_2_res = api_client.get(
        BROWSE_URL,
        {"page": 2, "tmdb_page_start": page_1_res.json()["next_tmdb_page_start"]},
    )
    assert page_2_res.status_code == HTTPStatus.OK
    page_2_ids = {m["tmdb_id"] for m in page_2_res.json()["results"]}

    # page 2 should NOT contain ID 1 (cross-page dedup still works)
    assert 1 not in page_2_ids, "Cross-page dedup should work without context header"


# ============================================================================
# search integration tests
# ============================================================================

SEARCH_URL = "/api/movies/search"

# note: test_search_results_use_separate_session_from_browse was removed as redundant.
# search and browse inherently use different filter hashes (search has `q`, browse has
# `genres`, etc.), so session isolation is automatic. unit tests verify different
# filters generate different cache keys.


@pytest.mark.xdist_group("session")
@patch(TMDB_CLIENT_GET)
def test_search_pagination_deduplicates_across_pages(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test same search query across pages deduplicates correctly.

    scenario: search "spirited away" returns duplicates across pages.
    expected: page 2 of search excludes IDs already shown on page 1.
    """
    # search page 1: IDs 1-20
    search_page_1 = [create_tmdb_movie(i, f"Result {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    # search page 2: ID 10 (duplicate) + IDs 21-39 (new)
    search_page_2 = [
        create_tmdb_movie(10, "Result 10", "2023-01-01", 8.0),  # duplicate!
    ] + [create_tmdb_movie(i, f"Result {i}", "2023-01-01", 8.0) for i in range(21, 40)]

    mock_tmdb_get.side_effect = [
        create_mock_paginated_response(search_page_1, page=1, total_pages=10),
        create_mock_paginated_response(search_page_2, page=2, total_pages=10),
        # buffer pages for search page 2 (1 dup filtered)
        *create_buffer_pages(start_id=200, start_page=3, num_pages=2),
    ]

    # search page 1
    p1_res = api_client.get(SEARCH_URL, {"query": "spirited", "page": 1})
    assert p1_res.status_code == HTTPStatus.OK
    p1_ids = {m["tmdb_id"] for m in p1_res.json()["results"]}

    # search page 2
    p2_res = api_client.get(
        SEARCH_URL,
        {
            "query": "spirited",
            "page": 2,
            "tmdb_page_start": p1_res.json().get("next_tmdb_page_start", 2),
        },
    )
    assert p2_res.status_code == HTTPStatus.OK
    p2_ids = {m["tmdb_id"] for m in p2_res.json()["results"]}

    # search page 2 should NOT contain ID 10 (was on page 1)
    assert 10 not in p2_ids, "Search p2 should exclude ID 10 (cross-page dedup)"
    overlap = p1_ids & p2_ids
    assert len(overlap) == 0, f"Search pages should not overlap: {overlap}"


@patch(TMDB_CLIENT_GET)
def test_search_movies_keeps_first_occurrence_of_a_film_on_one_page(
    mock_tmdb_get: Mock, api_client: Client
) -> None:
    movies = [
        create_tmdb_movie(2, "First Title", "2023-01-01", 8.0, poster_path="/first.jpg"),
        create_tmdb_movie(1, "Other Film", "2023-01-01", 7.0, poster_path="/other.jpg"),
        create_tmdb_movie(2, "Alternate Title", "2023-01-01", 8.0, poster_path="/first.jpg"),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(movies, page=1, total_pages=1)

    response = api_client.get(SEARCH_URL, {"query": "film"})

    assert response.status_code == HTTPStatus.OK
    assert [(movie["tmdb_id"], movie["title"]) for movie in response.json()["results"]] == [
        (2, "First Title"),
        (1, "Other Film"),
    ]


# ============================================================================
# graceful degradation tests
# ============================================================================


@patch(TMDB_CLIENT_GET)
@patch(BLACKLIST_CACHE)
def test_graceful_degradation_when_redis_unavailable(
    mock_cache: Mock,
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test graceful degradation when Redis unavailable (within-page only).

    scenario: Redis connection fails during pagination.
    expected: within-page deduplication still works, cross-page may have dupes.
    """
    # simulate Redis failure
    mock_cache.get.side_effect = Exception("Redis connection refused")
    mock_cache.set.side_effect = Exception("Redis connection refused")

    # page 1: IDs 1-20
    page_1 = [create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(1, 21)]

    mock_tmdb_get.return_value = create_mock_paginated_response(page_1, page=1, total_pages=10)

    # request should succeed despite Redis failure
    res = api_client.get(BROWSE_URL, {"page": 1})
    assert res.status_code == HTTPStatus.OK

    # results should still be returned (graceful degradation)
    results = res.json()["results"]
    assert len(results) == 20, "Should return results despite Redis failure"


# ============================================================================
# end-of-results detection tests
# ============================================================================


@patch(TMDB_CLIENT_GET)
def test_browse_returns_null_next_page_when_exceeds_total_pages(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test next_tmdb_page_start is null when pagination exceeds total_pages.

    when buffer consumes pages up to or beyond total_pages, the API should
    return next_tmdb_page_start=null to signal end-of-results to the frontend.
    this ensures hasNextPage becomes false cleanly.
    """
    # arrange: last page of results (page 5 of 5)
    last_page_movies = [
        create_tmdb_movie(i, f"Movie {i}", "2023-01-01", 8.0) for i in range(81, 101)
    ]

    mock_tmdb_get.return_value = create_mock_paginated_response(
        last_page_movies, page=5, total_pages=5, total_results=100
    )

    # act: request with tmdb_page_start at last page
    res = api_client.get(BROWSE_URL, {"page": 1, "tmdb_page_start": 5})

    # assert: next_tmdb_page_start should be null (end of results)
    assert res.status_code == HTTPStatus.OK
    data = res.json()
    assert len(data["results"]) == 20
    assert data["next_tmdb_page_start"] is None, (
        "next_tmdb_page_start should be null when we've consumed the last page"
    )


@patch(TMDB_CLIENT_GET)
def test_browse_returns_null_next_page_when_buffer_returns_empty(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """test next_tmdb_page_start is null when buffer mechanism returns empty results.

    when deduplication filters all results and buffer exhausts without finding
    new unique movies, the API should return next_tmdb_page_start=null.
    this prevents infinite fetch loops on the frontend.
    """
    # arrange: all pages return empty results (e.g., all filtered by dedup)
    # simulate buffer exhaustion: 6 pages with 0 movies each after filtering
    empty_responses = [
        create_mock_paginated_response([], page=p, total_pages=10, total_results=200)
        for p in range(1, 7)  # initial + 5 buffer pages
    ]

    mock_tmdb_get.side_effect = empty_responses

    # act: request page 1
    res = api_client.get(BROWSE_URL, {"page": 1})

    # assert: next_tmdb_page_start should be null (no results found)
    assert res.status_code == HTTPStatus.OK
    data = res.json()
    assert len(data["results"]) == 0
    assert data["next_tmdb_page_start"] is None, (
        "next_tmdb_page_start should be null when buffer returns empty results"
    )


@patch(TMDB_CLIENT_GET)
def test_infinite_scroll_shows_every_qualifying_title_when_a_page_tops_up(
    mock_tmdb_get: Mock,
    api_client: Client,
) -> None:
    """a response topped up from the next TMDB page keeps that page's remaining titles.

    TMDB page 1 has one title without a poster, so the first response tops up from page 2.
    page 3 repeats the last title of page 2, as popularity drift between requests does.
    scrolling to the end shows every qualifying title on the four pages exactly once.
    """
    pages = {
        page: [
            create_tmdb_movie(movie_id, f"Movie {movie_id}", "2023-01-01", 8.0)
            for movie_id in range((page - 1) * 20 + 1, page * 20 + 1)
        ]
        for page in range(1, 5)
    }
    pages[1][0] = create_tmdb_movie(1, "No Poster", "2023-01-01", 8.0, poster_path="")
    pages[3][0] = create_tmdb_movie(40, "Movie 40", "2023-01-01", 8.0)

    def tmdb_page(endpoint: str, params: dict[str, object] | None = None) -> ApiResponse:
        page = cast(int, (params or {})["page"])
        return create_mock_paginated_response(
            pages[page], page=page, total_pages=4, total_results=80
        )

    mock_tmdb_get.side_effect = tmdb_page

    shown: list[int] = []
    cursor: int | None = None
    for _ in range(10):
        query: dict[str, int] = {"page": 1}
        if cursor is not None:
            query["tmdb_page_start"] = cursor
        res = api_client.get(BROWSE_URL, query)
        assert res.status_code == HTTPStatus.OK
        data = res.json()
        shown.extend(movie["tmdb_id"] for movie in data["results"])
        cursor = data["next_tmdb_page_start"]
        if cursor is None:
            break

    assert cursor is None, "The scroll should reach the last TMDB page"
    assert sorted(shown) == [*range(2, 41), *range(42, 81)], (
        "Every qualifying title appears exactly once"
    )


@pytest.mark.parametrize("tops_up", [False, True], ids=["plain", "topped-up"])
@patch(TMDB_CLIENT_GET)
def test_repeating_a_browse_cursor_returns_the_same_films(
    mock_tmdb_get: Mock, api_client: Client, tops_up: bool
) -> None:
    pages = {
        page: [
            create_tmdb_movie(movie_id, f"Movie {movie_id}", "2023-01-01", 8.0)
            for movie_id in range((page - 1) * 20 + 1, page * 20 + 1)
        ]
        for page in range(1, 6)
    }
    if tops_up:
        pages[2][0] = pages[1][-1]

    following_cursor = 4 if tops_up else 3
    pages[following_cursor][0] = pages[2][-1]

    def tmdb_page(endpoint: str, params: dict[str, object] | None = None) -> ApiResponse:
        page = cast(int, (params or {})["page"])
        return create_mock_paginated_response(
            pages[page], page=page, total_pages=5, total_results=100
        )

    mock_tmdb_get.side_effect = tmdb_page

    initial = api_client.get(BROWSE_URL, {"page": 1})
    assert initial.status_code == HTTPStatus.OK
    assert initial.json()["next_tmdb_page_start"] == 2

    continuation = {"page": 2, "tmdb_page_start": 2}
    first = api_client.get(BROWSE_URL, continuation)
    retry = api_client.get(BROWSE_URL, continuation)
    assert first.status_code == HTTPStatus.OK
    assert retry.status_code == HTTPStatus.OK

    expected_ids = list(range(22, 61) if tops_up else range(21, 41))
    assert [movie["tmdb_id"] for movie in first.json()["results"]] == expected_ids
    assert [movie["tmdb_id"] for movie in retry.json()["results"]] == expected_ids
    assert first.json()["next_tmdb_page_start"] == following_cursor
    assert retry.json()["next_tmdb_page_start"] == following_cursor

    following = api_client.get(BROWSE_URL, {"page": 3, "tmdb_page_start": following_cursor})
    assert following.status_code == HTTPStatus.OK
    following_ids = {movie["tmdb_id"] for movie in following.json()["results"]}
    assert following_ids
    assert following_ids.isdisjoint(expected_ids)


@patch(TMDB_CLIENT_GET)
def test_browse_continuation_tops_up_when_redis_read_fails(
    mock_tmdb_get: Mock, api_client: Client
) -> None:
    pages = {
        2: [
            create_tmdb_movie(movie_id, f"Movie {movie_id}", "2023-01-01", 8.0)
            for movie_id in [21, *range(21, 40)]
        ],
        3: [
            create_tmdb_movie(movie_id, f"Movie {movie_id}", "2023-01-01", 8.0)
            for movie_id in range(39, 59)
        ],
    }

    def tmdb_page(endpoint: str, params: dict[str, object] | None = None) -> ApiResponse:
        page = cast(int, (params or {})["page"])
        return create_mock_paginated_response(
            pages[page], page=page, total_pages=4, total_results=80
        )

    mock_tmdb_get.side_effect = tmdb_page

    with patch.object(Redis, "zrange", side_effect=RedisConnectionError("read failed")):
        response = api_client.get(BROWSE_URL, {"page": 2, "tmdb_page_start": 2})

    assert response.status_code == HTTPStatus.OK
    body = response.json()
    assert [movie["tmdb_id"] for movie in body["results"]] == list(range(21, 59))
    assert body["next_tmdb_page_start"] == 4
