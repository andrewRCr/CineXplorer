"""pagination and buffer management utilities for TMDB movie responses.

this module provides composable helper functions for paginated movie fetching,
filtering, and buffer management that tops up short pages.
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING

from apps.core.tmdb_models.tmdb_responses import TMDBMovieBase, TMDBPaginatedMovieResponse
from apps.movie.constants import TMDB_MAX_PAGE

from ...schemas import MovieListItemSchema, MovieListResponseSchema
from ..api_boundary import BrowseServiceParams, SearchServiceParams
from ..data_quality.filters import apply_data_quality_filters
from ..deduplication_tracker import DeduplicationTracker
from .response_builder import build_filtered_response

if TYPE_CHECKING:
    from collections.abc import Callable

# use TMDB-specific logger for consistency
logger = logging.getLogger("cinexplorer.tmdb")


def deduplicate_movies(
    movies: list[MovieListItemSchema], seen_ids: set[int]
) -> list[MovieListItemSchema]:
    """preserve the first occurrence and record IDs seen across buffer pages"""
    unique: list[MovieListItemSchema] = []
    for movie in movies:
        if movie.tmdb_id not in seen_ids:
            seen_ids.add(movie.tmdb_id)
            unique.append(movie)
    return unique


def apply_buffer_if_needed(
    filtered_movies: list[MovieListItemSchema],
    current_page: int,
    total_pages: int,
    params: BrowseServiceParams | SearchServiceParams,
    fetch_next_page_func: Callable[[int], TMDBPaginatedMovieResponse],
    dedup_tracker: DeduplicationTracker | None = None,
) -> tuple[list[MovieListItemSchema], int]:
    """top up a short page from the TMDB pages after it.

    smart buffer logic:
    - if we have >= 20 results: return them (full page achieved)
    - if we have < 20 results AND more pages available: keep fetching
      additional pages until we have at least 20 results or run out of pages
    - safety limit: maximum 5 additional page fetches to prevent pathological cases

    every unique movie read is returned, so a topped-up response can hold up to 39.
    the next request starts after the last page read, so a movie held back here
    would never be shown.

    Args:
        filtered_movies: movies from current page after filtering
        current_page: current page number
        total_pages: total pages reported by TMDB
        params: service params with filter values (BrowseServiceParams or SearchServiceParams)
        fetch_next_page_func: function to fetch next page (takes page number)
        dedup_tracker: optional tracker for cross-page session deduplication

    Returns:
        tuple of (movies, pages_consumed) where:
        - movies: every unique movie from the pages read
        - pages_consumed: total TMDB pages consumed (includes initial page)

    Note:
        deduplication by tmdb_id ensures no duplicates across page boundaries.
        session-based deduplication prevents duplicates across pagination requests.
        blacklist filtering is handled by apply_data_quality_filters().
    """
    # extract filter values from params.
    # BrowseServiceParams has min_vote_count and language; SearchServiceParams doesn't.
    year_min = params.year_min
    year_max = params.year_max
    rating_min = params.rating_min
    rating_max = params.rating_max
    min_vote_count = getattr(params, "min_vote_count", None)
    language_filter = getattr(params, "language", None)

    # get IDs already returned in this session (cross-page deduplication)
    session_ids: set[int] = dedup_tracker.get_returned_ids(params) if dedup_tracker else set()

    # initialize seen_ids with session IDs to exclude previously returned movies
    seen_ids: set[int] = set(session_ids)

    # filter out movies already returned in this session from initial results
    deduplicated_initial = deduplicate_movies(filtered_movies, seen_ids)

    # full page achieved - no top-up needed
    if len(deduplicated_initial) >= 20:
        # track new IDs returned (exclude session_ids we already had)
        new_ids = [m.tmdb_id for m in deduplicated_initial if m.tmdb_id not in session_ids]
        if dedup_tracker and new_ids:
            dedup_tracker.add_returned_ids(params, new_ids)
        return (deduplicated_initial, 1)

    # if we're on the last page TMDB serves, return what we have
    last_available_page = min(total_pages, TMDB_MAX_PAGE)
    if current_page >= last_available_page:
        # track new IDs returned
        new_ids = [m.tmdb_id for m in deduplicated_initial if m.tmdb_id not in session_ids]
        if dedup_tracker and new_ids:
            dedup_tracker.add_returned_ids(params, new_ids)
        return (deduplicated_initial, 1)

    # smart buffering: keep fetching pages until we have at least 20 unique results or run out
    combined_movies = deduplicated_initial
    next_page = current_page + 1
    max_buffer_pages = 5  # safety limit to prevent excessive API calls

    pages_fetched = 0
    while (
        len(combined_movies) < 20
        and next_page <= last_available_page
        and pages_fetched < max_buffer_pages
    ):
        # fetch next page and apply same filters
        buffer_response = fetch_next_page_func(next_page)
        buffer_movies = apply_data_quality_filters(
            buffer_response.results,
            year_min,
            year_max,
            rating_min,
            rating_max,
            min_vote_count,
            language_filter,
        )

        # add buffer movies, deduplicating against seen_ids (includes session + this request)
        combined_movies.extend(deduplicate_movies(buffer_movies, seen_ids))

        next_page += 1
        pages_fetched += 1

    # return every unique movie read + total pages consumed (initial + buffered). the next
    # request starts after the last page read, so nothing read may be held back.
    total_pages_consumed = 1 + pages_fetched

    # track new IDs returned (exclude session_ids we already had)
    new_ids = [m.tmdb_id for m in combined_movies if m.tmdb_id not in session_ids]
    if dedup_tracker and new_ids:
        dedup_tracker.add_returned_ids(params, new_ids)

    return (combined_movies, total_pages_consumed)


def fetch_with_filters_and_buffer(
    fetch_page_func: Callable[[int], TMDBPaginatedMovieResponse],
    page: int,
    params: BrowseServiceParams | SearchServiceParams,
    pre_filter_func: Callable[[list[TMDBMovieBase]], list[TMDBMovieBase]] | None = None,
    dedup_tracker: DeduplicationTracker | None = None,
) -> MovieListResponseSchema:
    """template function for paginated fetch-filter-buffer workflow.

    encapsulates the common pattern used across all paginated movie methods:
    1. fetch initial page using provided fetch function
    2. apply optional pre-filter (e.g., non-visual content filtering for search)
    3. check if year/rating filters are needed
    4. apply year/rating filters if needed
    5. apply buffer mechanism if needed (fetch page N+1 to backfill)
    6. build filtered response with pagination metadata

    this eliminates ~160 lines of duplication across discover_movies,
    search_movies, get_now_playing_movies, and get_upcoming_movies.

    Args:
        fetch_page_func: function to fetch a specific page (takes page_num: int)
            returns TMDBPaginatedMovieResponse
        page: current page number
        params: service params with filter values (BrowseServiceParams or SearchServiceParams).
            extracts: year_min/max, rating_min/max from both types.
            BrowseServiceParams also: tmdb_page_start, min_vote_count, language.
            SearchServiceParams also: query.
        pre_filter_func: optional pre-filter function (e.g., non-visual filtering)
            takes list[TMDBMovieBase], returns list[TMDBMovieBase]
            applied BEFORE year/rating filters
        dedup_tracker: optional tracker for cross-page session deduplication

    Returns:
        MovieListResponseSchema with filtered and buffered results, including
        next_tmdb_page_start metadata for pagination continuation

    Note:
        template method pattern: invariant workflow with variant behavior
        injection via fetch_page_func and pre_filter_func
    """
    # extract filter values from params.
    # BrowseServiceParams has tmdb_page_start, min_vote_count, language; Search doesn't.
    year_min = params.year_min
    year_max = params.year_max
    rating_min = params.rating_min
    rating_max = params.rating_max
    tmdb_page_start = getattr(params, "tmdb_page_start", None)

    # clear session on page 1 WITHOUT tmdb_page_start for fresh start.
    # this supports infinite scroll which sends page=1 on every request but uses
    # tmdb_page_start for continuation. only clear when truly starting fresh
    # (no cursor provided), not when continuing from a previous position.
    if page == 1 and tmdb_page_start is None and dedup_tracker:
        dedup_tracker.clear_session(params)
    min_vote_count = getattr(params, "min_vote_count", None)
    language_filter = getattr(params, "language", None)

    # step 1: fetch initial page (use tmdb_page_start if provided, otherwise use page)
    effective_page = tmdb_page_start if tmdb_page_start is not None else page
    tmdb_response = fetch_page_func(effective_page)

    # step 2: apply optional pre-filter (e.g., non-visual content for search)
    movies = tmdb_response.results
    if pre_filter_func is not None:
        movies = pre_filter_func(movies)

    # step 3: apply completeness and year/rating filters (completeness always applied).
    # note: completeness filter is ALWAYS applied for UI quality, even without other filters.
    original_count = len(movies)
    filtered_movies = apply_data_quality_filters(
        movies, year_min, year_max, rating_min, rating_max, min_vote_count, language_filter
    )
    filtered_count = len(filtered_movies)

    # log if any movies were filtered out (data quality issues)
    if filtered_count < original_count:
        removed_count = original_count - filtered_count
        logger.warning(
            f"Backend filtering removed {removed_count} movies from TMDB response "
            f"(TMDB sent {original_count}, we're returning {filtered_count})"
        )

    # step 5: apply buffer mechanism if needed.
    # if pre-filter exists, wrap fetch function to apply it to buffer too.
    if pre_filter_func is not None:

        def fetch_with_pre_filter(page_num: int) -> TMDBPaginatedMovieResponse:
            """fetch buffer page and apply pre-filter"""
            buffer_response = fetch_page_func(page_num)
            buffer_filtered = pre_filter_func(buffer_response.results)
            return TMDBPaginatedMovieResponse(
                page=buffer_response.page,
                total_pages=buffer_response.total_pages,
                total_results=buffer_response.total_results,
                results=buffer_filtered,
            )

        buffer_fetch_func = fetch_with_pre_filter
    else:
        buffer_fetch_func = fetch_page_func

    final_movies, pages_consumed = apply_buffer_if_needed(
        filtered_movies,
        effective_page,
        tmdb_response.total_pages,
        params,
        buffer_fetch_func,
        dedup_tracker,
    )

    # step 6: calculate next TMDB page start for pagination continuation
    calculated_next_page = effective_page + pages_consumed

    # step 6b: signal end-of-results when:
    # - we've exceeded TMDB's available pages, OR
    # - we returned 0 results (buffer exhausted with no unique movies found).
    # this ensures frontend hasNextPage becomes false cleanly.
    next_tmdb_page_start: int | None = None
    if (
        calculated_next_page <= min(tmdb_response.total_pages, TMDB_MAX_PAGE)
        and len(final_movies) > 0
    ):
        next_tmdb_page_start = calculated_next_page

    # step 7: build filtered response with pagination metadata
    return build_filtered_response(
        final_movies,
        page,
        tmdb_response.total_pages,
        tmdb_response.total_results,
        next_tmdb_page_start,
    )
