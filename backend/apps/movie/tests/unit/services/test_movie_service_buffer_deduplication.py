"""unit tests for pagination module's buffer deduplication logic.

tests the apply_buffer_if_needed function to verify:
- buffer correctly deduplicates movies by tmdb_id
- buffer continues fetching to reach at least 20 unique movies when duplicates present
- buffer returns every unique movie it read, not only the first 20
- buffer respects max_buffer_pages safety limit
- deduplication preserves first occurrence order
- empty results after deduplication handled correctly.

"""

from __future__ import annotations

from unittest.mock import Mock

import pytest

from apps.core.tmdb_models.tmdb_responses import TMDBMovieBase, TMDBPaginatedMovieResponse
from apps.movie.schemas import MovieListItemSchema
from apps.movie.services.api_boundary import BrowseServiceParams
from apps.movie.services.pipelines.paginated import apply_buffer_if_needed
from apps.movie.tests.tmdb_test_builders import (
    create_paginated_tmdb_response,
    create_tmdb_movie,
)

# the data-quality filters read the blacklist from the database
pytestmark = pytest.mark.django_db

# ============================================================================
# test fixtures and helpers
# ============================================================================


def convert_to_schema(tmdb_movie: TMDBMovieBase) -> MovieListItemSchema:
    """convert TMDBMovieBase Pydantic model to MovieListItemSchema.

    mirrors the transformation done in pagination module (id → tmdb_id mapping).

    Args:
        tmdb_movie: validated TMDBMovieBase Pydantic model

    Returns:
        MovieListItemSchema with tmdb_id field
    """
    movie_dict = tmdb_movie.model_dump()
    # rename id to tmdb_id for MovieListItemSchema
    movie_dict["tmdb_id"] = movie_dict.pop("id")
    # normalize empty string dates to None (TMDB API quirk)
    if movie_dict.get("release_date") == "":
        movie_dict["release_date"] = None
    return MovieListItemSchema.model_validate(movie_dict)


def create_mock_fetch_func(page_responses: dict[int, TMDBPaginatedMovieResponse]) -> Mock:
    """create mock fetch function that returns TMDBPaginatedMovieResponse for each page.

    the buffer method expects fetch_func to return a TMDBPaginatedMovieResponse
    (Pydantic BaseModel with 'results', 'page', etc. attributes).

    Args:
        page_responses: mapping of page number to TMDBPaginatedMovieResponse Pydantic model

    Returns:
        Mock function that returns TMDBPaginatedMovieResponse for given page number
    """

    def fetch_page(page: int) -> TMDBPaginatedMovieResponse:
        if page not in page_responses:
            # return empty response for pages beyond what we defined
            return create_paginated_tmdb_response(
                movies=[],
                page=page,
                total_pages=max(page_responses.keys()) if page_responses else 1,
            )
        return page_responses[page]

    return Mock(side_effect=fetch_page)


# ============================================================================
# buffer deduplication tests
# ============================================================================


def test_buffer_no_duplicates_returns_first_20() -> None:
    """test buffer with no duplicates returns first 20 movies unchanged.

    scenario: page 1 has 20 unique movies, no buffering needed.
    expected: return first 20 movies, pages_consumed=1, no additional fetches.
    """
    # arrange: create 20 unique movies for page 1
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 21)
    ]
    filtered_movies = [convert_to_schema(movie) for movie in page1_movies]

    # create mock fetch function (should not be called)
    mock_fetch = Mock()

    # call buffer function directly from pagination module
    result_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies=filtered_movies,
        current_page=1,
        total_pages=5,
        params=BrowseServiceParams(),
        fetch_next_page_func=mock_fetch,
    )

    # assert: return first 20, no additional fetches
    assert len(result_movies) == 20
    assert pages_consumed == 1
    assert result_movies[0].tmdb_id == 1
    assert result_movies[19].tmdb_id == 20
    mock_fetch.assert_not_called()


def test_buffer_with_one_duplicate_fetches_additional_page() -> None:
    """test buffer with 1 duplicate fetches additional page to reach 20 unique.

    scenario: page 1 has 19 movies, page 2 has movie ID 19 (duplicate) + 20 new movies.
    expected: deduplication removes duplicate, fetches page 2, returns all 39 unique.
    """
    # arrange: create page 1 with 19 movies (IDs 1-19)
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 20)  # 1-19
    ]

    # create page 2: duplicate ID 19 at start + new movies 20-39
    page2_movies = [
        create_tmdb_movie(
            tmdb_id=19,  # DUPLICATE from page 1
            title="Movie 19",
            release_date="2023-01-01",
            vote_average=7.0,
        )
    ] + [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(20, 40)  # 20-39 (20 new movies)
    ]

    # setup page responses
    page_responses = {2: create_paginated_tmdb_response(page2_movies, page=2, total_pages=5)}
    mock_fetch = create_mock_fetch_func(page_responses)

    # convert page 1 to schemas
    filtered_movies = [convert_to_schema(movie) for movie in page1_movies]

    # act: call buffer method
    result_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies=filtered_movies,
        current_page=1,
        total_pages=5,
        params=BrowseServiceParams(),
        fetch_next_page_func=mock_fetch,
    )

    # assert: should deduplicate ID 19 and fetch page 2, keeping every unique movie read
    assert len(result_movies) == 39, "Should return 39 unique movies"
    assert pages_consumed == 2, "Should consume page 1 + page 2"

    # verify IDs are unique and in order (1-39)
    result_ids = [movie.tmdb_id for movie in result_movies]
    assert result_ids == list(range(1, 40)), "Should have movies 1-39 without duplicate"
    assert result_ids.count(19) == 1, "ID 19 should appear exactly once"

    # verify page 2 was fetched
    mock_fetch.assert_called_once_with(2)


def test_buffer_with_multiple_duplicates_continues_until_20_unique() -> None:
    """test buffer with duplicates across multiple pages continues until 20 unique.

    scenario: page 1 has 17 movies, pages 2-3 each have heavy duplicates.
    expected: continue fetching pages, deduplicating, until 20 unique movies achieved.
    """
    # arrange: page 1 with 17 movies (IDs 1-17)
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 18)  # 1-17
    ]

    # page 2: heavy duplicates (15-17 repeated) + only 1 new (18) = 4 total
    # after dedup: just ID 18 is new → Total unique so far: 18
    page2_movies = [
        create_tmdb_movie(
            tmdb_id=15, title="Movie 15", release_date="2023-01-01", vote_average=7.0
        ),
        create_tmdb_movie(
            tmdb_id=16, title="Movie 16", release_date="2023-01-01", vote_average=7.0
        ),
        create_tmdb_movie(
            tmdb_id=17, title="Movie 17", release_date="2023-01-01", vote_average=7.0
        ),
        create_tmdb_movie(
            tmdb_id=18, title="Movie 18", release_date="2023-01-01", vote_average=7.0
        ),
    ]

    # page 3: more duplicates (17, 18) + new 19-21 = 5 total
    # after dedup: IDs 19, 20, 21 are new → Total unique: 21 (finally >= 20)
    page3_movies = [
        create_tmdb_movie(
            tmdb_id=17, title="Movie 17", release_date="2023-01-01", vote_average=7.0
        ),
        create_tmdb_movie(
            tmdb_id=18, title="Movie 18", release_date="2023-01-01", vote_average=7.0
        ),
        create_tmdb_movie(
            tmdb_id=19, title="Movie 19", release_date="2023-01-01", vote_average=7.0
        ),
        create_tmdb_movie(
            tmdb_id=20, title="Movie 20", release_date="2023-01-01", vote_average=7.0
        ),
        create_tmdb_movie(
            tmdb_id=21, title="Movie 21", release_date="2023-01-01", vote_average=7.0
        ),
    ]

    # setup page responses
    page_responses = {
        2: create_paginated_tmdb_response(page2_movies, page=2, total_pages=5),
        3: create_paginated_tmdb_response(page3_movies, page=3, total_pages=5),
    }
    mock_fetch = create_mock_fetch_func(page_responses)

    # convert page 1 to schemas
    filtered_movies = [convert_to_schema(movie) for movie in page1_movies]

    # act: call buffer method
    result_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies=filtered_movies,
        current_page=1,
        total_pages=5,
        params=BrowseServiceParams(),
        fetch_next_page_func=mock_fetch,
    )

    # assert: should fetch pages 2 and 3, deduplicate, return all 21 unique
    assert len(result_movies) == 21, "Should return 21 unique movies"
    assert pages_consumed == 3, "Should consume pages 1, 2, and 3"

    # verify IDs are unique and in order (1-21)
    result_ids = [movie.tmdb_id for movie in result_movies]
    assert result_ids == list(range(1, 22)), "Should have movies 1-21 without duplicates"

    # verify all IDs are unique
    assert len(set(result_ids)) == 21, "All IDs should be unique"

    # verify both pages were fetched
    assert mock_fetch.call_count == 2
    mock_fetch.assert_any_call(2)
    mock_fetch.assert_any_call(3)


def test_buffer_respects_max_buffer_pages_limit() -> None:
    """test buffer respects max_buffer_pages safety limit even with duplicates.

    scenario: heavy duplication causes buffer to hit 5-page limit before reaching 20 unique.
    expected: stop at max_buffer_pages=5, return whatever unique movies collected.
    """
    # arrange: page 1 with 10 movies (IDs 1-10)
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 11)  # 1-10
    ]

    # create pages 2-6 each with heavy duplication (only 1 new movie per page)
    page_responses: dict[int, TMDBPaginatedMovieResponse] = {}
    for page_num in range(2, 7):  # pages 2-6 (5 buffer pages)
        # each page has 9 duplicates + 1 new movie
        page_movies = [
            create_tmdb_movie(
                tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
            )
            for i in range(1, 10)  # duplicates 1-9
        ] + [
            create_tmdb_movie(
                tmdb_id=10 + page_num - 1,  # one new movie per page
                title=f"Movie {10 + page_num - 1}",
                release_date="2023-01-01",
                vote_average=7.0,
            )
        ]
        page_responses[page_num] = create_paginated_tmdb_response(
            page_movies, page=page_num, total_pages=10
        )

    mock_fetch = create_mock_fetch_func(page_responses)

    # convert page 1 to schemas
    filtered_movies = [convert_to_schema(movie) for movie in page1_movies]

    # act: call buffer method
    result_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies=filtered_movies,
        current_page=1,
        total_pages=10,
        params=BrowseServiceParams(),
        fetch_next_page_func=mock_fetch,
    )

    # assert: should stop at max_buffer_pages=5 with only 15 unique movies (10 + 5 new)
    assert len(result_movies) == 15, (
        "Should return 15 unique movies (10 initial + 5 from buffer pages)"
    )
    assert pages_consumed == 6, "Should consume page 1 + 5 buffer pages (max limit)"

    # verify fetched exactly 5 buffer pages (pages 2-6)
    assert mock_fetch.call_count == 5, "Should fetch exactly 5 buffer pages (max limit)"

    # verify IDs are unique and in order (1-15)
    result_ids = [movie.tmdb_id for movie in result_movies]
    assert result_ids == list(range(1, 16)), "Should have movies 1-15"
    assert len(set(result_ids)) == 15, "All IDs should be unique"


def test_buffer_deduplication_preserves_first_occurrence_order() -> None:
    """test deduplication keeps first occurrence and maintains order.

    scenario: same movie appears on page 1 position 5 and page 2 position 1.
    expected: keep page 1 occurrence (first seen), maintain original ordering.
    """
    # arrange: page 1 with movies 1-19 (Spirited Away at position 19)
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 20)  # 1-19
    ]
    # make ID 19 "Spirited Away" for clarity
    page1_movies[-1] = create_tmdb_movie(
        tmdb_id=129, title="Spirited Away", release_date="2001-07-20", vote_average=8.5
    )

    # page 2: Spirited Away appears FIRST (duplicate) + new movies 20-39
    page2_movies = [
        create_tmdb_movie(
            tmdb_id=129,  # DUPLICATE - Spirited Away
            title="Spirited Away",
            release_date="2001-07-20",
            vote_average=8.5,
        )
    ] + [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(20, 40)  # 20-39
    ]

    # setup page responses
    page_responses = {2: create_paginated_tmdb_response(page2_movies, page=2, total_pages=5)}
    mock_fetch = create_mock_fetch_func(page_responses)

    # convert page 1 to schemas
    filtered_movies = [convert_to_schema(movie) for movie in page1_movies]

    # act: call buffer method
    result_movies, _pages_consumed = apply_buffer_if_needed(
        filtered_movies=filtered_movies,
        current_page=1,
        total_pages=5,
        params=BrowseServiceParams(),
        fetch_next_page_func=mock_fetch,
    )

    # assert: Spirited Away should appear at position 19 (from page 1), not moved
    assert len(result_movies) == 39
    assert result_movies[18].tmdb_id == 129, "Spirited Away should be at position 19 (index 18)"
    assert result_movies[18].title == "Spirited Away"

    # verify first 18 are IDs 1-18, position 19 is Spirited Away (129), then IDs 20-39
    result_ids = [movie.tmdb_id for movie in result_movies]
    assert result_ids[:18] == list(range(1, 19)), "First 18 should be movies 1-18"
    assert result_ids[18] == 129, "Position 19 should be Spirited Away (first occurrence)"
    assert result_ids[19:] == list(range(20, 40)), "Then movies 20-39 (page 2 after duplicate)"

    # verify no duplicate of ID 129
    assert result_ids.count(129) == 1, "Spirited Away should appear exactly once"


def test_buffer_empty_results_after_deduplication() -> None:
    """test buffer handles edge case of empty results after deduplication.

    scenario: page 1 has 10 movies, page 2 returns only duplicates (all 10 seen before).
    expected: continue past the all-duplicate page 2 to page 3 and return all 30 unique.
    """
    # arrange: page 1 with 10 movies (IDs 1-10)
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 11)  # 1-10
    ]

    # page 2: all duplicates (IDs 1-10 again)
    page2_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 11)  # same IDs 1-10
    ]

    # page 3: new movies 11-30
    page3_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(11, 31)  # 11-30 (20 new)
    ]

    # setup page responses
    page_responses = {
        2: create_paginated_tmdb_response(page2_movies, page=2, total_pages=5),
        3: create_paginated_tmdb_response(page3_movies, page=3, total_pages=5),
    }
    mock_fetch = create_mock_fetch_func(page_responses)

    # convert page 1 to schemas
    filtered_movies = [convert_to_schema(movie) for movie in page1_movies]

    # act: call buffer method
    result_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies=filtered_movies,
        current_page=1,
        total_pages=5,
        params=BrowseServiceParams(),
        fetch_next_page_func=mock_fetch,
    )

    # assert: should continue past empty page 2 to page 3, return 30 unique
    assert len(result_movies) == 30, "Should return 30 unique movies"
    assert pages_consumed == 3, "Should consume pages 1, 2 (all dupes), and 3"

    # verify IDs are 1-30 (10 from page 1, 0 new from page 2, 20 from page 3)
    result_ids = [movie.tmdb_id for movie in result_movies]
    assert result_ids == list(range(1, 31)), "Should have movies 1-30"
    assert len(set(result_ids)) == 30, "All IDs should be unique"

    # verify both buffer pages were fetched
    assert mock_fetch.call_count == 2
    mock_fetch.assert_any_call(2)
    mock_fetch.assert_any_call(3)


def test_buffer_deduplication_with_filters_applied_to_buffer_pages() -> None:
    """test buffer applies same filters to buffer pages during deduplication.

    scenario: year filter 2020-2024 active, buffer pages should respect this filter.
    expected: buffer pages filtered correctly, deduplication still works.
    """
    # arrange: page 1 with 15 movies from 2020-2024 (IDs 1-15)
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 16)  # 1-15
    ]

    # page 2: mix of old movies (filtered out) and new movies (2020-2024)
    # include duplicate ID 15 + movies from 2019 (filtered) + new 2023 movies
    page2_movies = [
        create_tmdb_movie(
            tmdb_id=15, title="Movie 15", release_date="2023-01-01", vote_average=7.0
        ),  # duplicate
        create_tmdb_movie(
            tmdb_id=100, title="Old Movie 1", release_date="2019-01-01", vote_average=7.0
        ),  # filtered
        create_tmdb_movie(
            tmdb_id=101, title="Old Movie 2", release_date="2018-01-01", vote_average=7.0
        ),  # filtered
    ] + [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(16, 36)  # 16-35 (20 new movies from 2023)
    ]

    # setup page responses
    page_responses = {2: create_paginated_tmdb_response(page2_movies, page=2, total_pages=5)}
    mock_fetch = create_mock_fetch_func(page_responses)

    # convert page 1 to schemas
    filtered_movies = [convert_to_schema(movie) for movie in page1_movies]

    # act: call buffer method with year filter
    result_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies=filtered_movies,
        current_page=1,
        total_pages=5,
        params=BrowseServiceParams(year_min=2020, year_max=2024),
        fetch_next_page_func=mock_fetch,
    )

    # assert: should deduplicate ID 15, filter out 2019/2018 movies,
    # return all 35 unique from 2020-2024
    assert len(result_movies) == 35, "Should return 35 unique movies"
    assert pages_consumed == 2, "Should consume pages 1 and 2"

    # verify IDs are 1-35 (no old movie IDs 100, 101)
    result_ids = [movie.tmdb_id for movie in result_movies]
    assert result_ids == list(range(1, 36)), "Should have movies 1-35"
    assert 100 not in result_ids, "Old movie 100 should be filtered out"
    assert 101 not in result_ids, "Old movie 101 should be filtered out"
    assert result_ids.count(15) == 1, "ID 15 should appear exactly once (deduplicated)"

    # verify all movies are from 2020-2024
    for movie in result_movies:
        assert movie.release_date is not None, f"Movie {movie.tmdb_id} should have release_date"
        year = movie.release_date.year
        assert 2020 <= year <= 2024, f"Movie {movie.tmdb_id} year {year} should be 2020-2024"


def test_buffer_keeps_every_title_from_the_page_it_tops_up_from() -> None:
    """a top-up returns every unique title it read, not only the first 20.

    the next request starts after the last page read, so a title held back here would never
    be shown.
    scenario: page 1 has 19 qualifying movies and page 2 has 20 more.
    """
    page1_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(1, 20)
    ]
    page2_movies = [
        create_tmdb_movie(
            tmdb_id=i, title=f"Movie {i}", release_date="2023-01-01", vote_average=7.0
        )
        for i in range(20, 40)
    ]
    mock_fetch = create_mock_fetch_func(
        {2: create_paginated_tmdb_response(page2_movies, page=2, total_pages=5)}
    )

    result_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies=[convert_to_schema(movie) for movie in page1_movies],
        current_page=1,
        total_pages=5,
        params=BrowseServiceParams(),
        fetch_next_page_func=mock_fetch,
    )

    assert [movie.tmdb_id for movie in result_movies] == list(range(1, 40))
    assert pages_consumed == 2
