from __future__ import annotations

import logging
import random
from collections.abc import Callable, Sequence
from datetime import UTC, datetime, timedelta
from typing import cast

from django.conf import settings
from django.utils import timezone
from pydantic import ValidationError

from apps.core.exceptions import UpstreamError
from apps.core.models import Movie
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.services.validators import (
    validate_tmdb_paginated_response,
    validate_tmdb_response,
)
from apps.core.tmdb_models.tmdb_responses import (
    TMDBGenreListResponse,
    TMDBPaginatedMovieResponse,
)
from apps.core.types.api_types import TMDBParams

from ..featured import FEATURED_FILMS, FeaturedFilm
from ..helpers import (
    NOW_PLAYING_PROTECTED_KEYS,
    UPCOMING_PROTECTED_KEYS,
    merge_with_preset,
)
from ..schemas import (
    FeaturedMovieSchema,
    GenreSchema,
    MovieDetailSchema,
    MovieListResponseSchema,
    StillAimSchema,
)
from .api_boundary import BrowseServiceParams, SearchServiceParams
from .base_service import BaseTMDBService
from .data_quality.filters import filter_non_visual_content
from .data_quality.policy import VoteCountPolicy
from .deduplication_tracker import DeduplicationTracker
from .pipelines.paginated import fetch_with_filters_and_buffer
from .still_aim_service import StillAimService
from .tmdb_api_boundary.query_params import build_tmdb_params
from .tmdb_api_boundary.response_factories import (
    create_featured_movie_from_tmdb,
    create_genre_list_from_tmdb,
    create_movie_detail_from_tmdb,
    handle_tmdb_api_error,
    movie_card_fields,
)

# use TMDB-specific logger for better log organization
logger = logging.getLogger("cinexplorer.tmdb")


class MovieService(BaseTMDBService):
    """movie service with dependency injection for TMDB integration.

    this service encapsulates all TMDB API interactions with constructor-based
    dependency injection, enabling testability and maintaining separation of
    concerns. all business logic for movie discovery, search, and retrieval
    is centralized in this service layer.

    inherits from BaseTMDBService for common DI pattern and logging.

    usage:
        # production usage (default client)
        service = MovieService()
        movies = service.search_movies("inception")

        # testing with mock client
        mock_client = MockTMDBApiClient()
        service = MovieService(tmdb_client=mock_client)
        movies = service.search_movies("test")
    """

    def __init__(
        self,
        tmdb_client: TMDBApiClient | None = None,
        still_aim_service: StillAimService | None = None,
        choose_film: Callable[[Sequence[FeaturedFilm]], FeaturedFilm] = random.choice,
        featured_films: Sequence[FeaturedFilm] = FEATURED_FILMS,
    ) -> None:
        super().__init__(tmdb_client)
        self._still_aim_service = (
            still_aim_service if still_aim_service is not None else StillAimService()
        )
        self._choose_film = choose_film
        self._featured_films = featured_films

    def get_featured_movie(self, film: int | None = None) -> FeaturedMovieSchema:
        """read the homepage film and director names in one TMDB request"""
        selected = (
            next(
                (entry for entry in self._featured_films if entry.tmdb_id == film),
                FeaturedFilm(film),
            )
            if settings.DEBUG and film is not None
            else self._choose_film(self._featured_films)
        )
        movie_id = selected.tmdb_id
        response = self._tmdb_client.get_movie_details(movie_id, append_to_response="credits")
        if not response.is_success():
            handle_tmdb_api_error(
                response, operation="get_featured_movie", lookup=True, movie_id=movie_id
            )
        data = response.get_json_data()
        if data is None:
            raise UpstreamError("Invalid movie data from external API")
        try:
            return create_featured_movie_from_tmdb(
                data,
                selected.focus_point,
                selected.backdrop_path,
                selected.title,
                selected.mirrored,
            )
        except ValidationError as error:
            raise UpstreamError("Invalid movie data from external API") from error

    # ========================================================================
    # core discovery methods
    # ========================================================================

    def discover_movies(
        self,
        page: int = 1,
        params: BrowseServiceParams | None = None,
        dedup_tracker: DeduplicationTracker | None = None,
    ) -> MovieListResponseSchema:
        """core TMDB discover wrapper with full filtering capabilities.

        this is the foundational discovery method that other service methods build upon.
        date-constrained methods (get_now_playing_movies, get_upcoming_movies) call this
        method internally with preset filters to create curated endpoints.

        architecture:
            - service layer handles all business logic (presets, filter merging)
            - API layer is thin (HTTP concerns only, delegates to service methods)
            - this method is the internal workhorse for all discovery operations.

        Args:
            page: page number for pagination
            params: BrowseServiceParams model containing:
                backend filtering (second-pass data hygiene):
                - year_min/year_max: release year range (inclusive)
                - rating_min/rating_max: rating range (inclusive)
                - tmdb_page_start: starting TMDB page for smart buffer continuation
                - min_vote_count: minimum vote count filter (None to disable)

                TMDB API filters:
                - sort_by: sort order (popularity.desc, release_date.desc, etc.)
                - genres: comma-separated genre IDs
                - year: release year
                - vote_average_gte/lte: rating range
                - keywords: comma-separated keyword IDs
                - people: comma-separated person IDs
                - release_date_gte/lte: release date range
                - with_release_type: release type (2|3 for theatrical)
                - certification: certification rating
            dedup_tracker: optional tracker for cross-page deduplication

        Returns:
            MovieListResponseSchema with discovered movies, including
            next_tmdb_page_start metadata for pagination continuation

        Raises:
            InvalidInputError: if TMDB rejected the request parameters
            UpstreamError: if TMDB failed otherwise or returned invalid data

        Note:
            newest-first without an explicit year or date constraint defaults to
            films released through today in UTC. caller-owned params are preserved.
            runtime filtering is disabled due to TMDB API limitations.
            year and rating filters use two-pass architecture: TMDB API (primary)
            + backend filtering (catches data quality issues).
        """
        # use empty params if none provided
        if params is None:
            params = BrowseServiceParams()

        # unfiltered newest-first discovery shows released films, including today
        if (
            params.sort_by in ("release_date.desc", "primary_release_date.desc")
            and params.year is None
            and params.year_min is None
            and params.year_max is None
            and params.release_date_gte is None
            and params.release_date_lte is None
        ):
            params = params.model_copy(
                update={"release_date_lte": datetime.now(tz=UTC).date().isoformat()}
            )

        # extract backend filtering params (used for TMDB API first-pass and logging)
        year_min = params.year_min
        year_max = params.year_max
        rating_min = params.rating_min
        rating_max = params.rating_max
        min_vote_count = params.min_vote_count  # None = disabled, int = threshold

        logger.debug(
            f"Discover movies request: page={page}, year_min={year_min}, year_max={year_max}, "
            f"rating_min={rating_min}, rating_max={rating_max}, params={params}"
        )

        # build TMDB API parameters using filtering module
        # pass min_vote_count to ensure TMDB first-pass filtering matches backend filter
        tmdb_filters = params.get_tmdb_params()
        api_params = build_tmdb_params(
            page, rating_min, rating_max, min_vote_count, **tmdb_filters
        )

        # log TMDB params at DEBUG level for diagnostics
        logger.debug(
            f"TMDB discover params: rating_min={rating_min}, "
            f"rating_max={rating_max}, full_params={api_params}"
        )

        def fetch_discover_page(page_num: int) -> TMDBPaginatedMovieResponse:
            """fetch a specific discover page with current filters"""
            page_params = api_params.copy()
            page_params["page"] = page_num
            page_response = self._tmdb_client.get(
                "discover/movie", cast(dict[str, object], page_params)
            )
            return validate_tmdb_paginated_response(page_response, TMDBPaginatedMovieResponse)

        return fetch_with_filters_and_buffer(
            fetch_discover_page,
            page,
            params,
            dedup_tracker=dedup_tracker,
        )

    def get_now_playing_movies(
        self,
        page: int = 1,
        params: BrowseServiceParams | None = None,
        dedup_tracker: DeduplicationTracker | None = None,
    ) -> MovieListResponseSchema:
        """retrieves movies currently playing in theaters with filtering.

        this is a thin wrapper around discover_movies() with protected date range
        and release type presets. the date range covers the "theater planning window"
        (today - 30 days to today + 5 days) to include both current releases and
        upcoming weekend movies.

        protected parameters (enforced by preset, cannot be overridden):
        - date range: today - 30 days to today + 5 days (35-day window)
        - release type: 2|3 (theatrical releases only)
        - year/primary_release_year: redundant with date range (prevented)

        users can apply additional filters:
        - genres: filter by genre IDs
        - ratings (vote_average_gte/lte): filter by rating range
        - keywords: filter by keyword IDs
        - people: filter by cast/crew
        - sort (sort_by): change sort order (default: popularity.desc).

        Args:
            page: page number for pagination
            params: BrowseServiceParams model with user-provided filters
            dedup_tracker: optional tracker for cross-page deduplication

        Returns:
            MovieListResponseSchema with now playing movies

        Raises:
            InvalidInputError: if TMDB rejected the request parameters
            UpstreamError: if TMDB failed otherwise or returned invalid data

        Note:
            business logic (preset building, filter merging) handled in Service layer.
            API layer is thin - only extracts parameters and delegates to this method.
        """
        if params is None:
            params = BrowseServiceParams()

        # build date range preset (today - 30 days to today + 5 days)
        preset = self._build_date_constrained_preset(-30, 5)

        # merge user filters with preset (protected keys override user values)
        user_filters = params.model_dump(exclude_none=True)
        merged_filters = merge_with_preset(user_filters, preset, NOW_PLAYING_PROTECTED_KEYS)

        # apply vote count policy (now-playing bypasses threshold - new releases have low votes)
        merged_filters["min_vote_count"] = VoteCountPolicy.get_threshold(endpoint="now_playing")
        merged_params = BrowseServiceParams.model_validate(merged_filters)

        # call discover endpoint with merged filters (thin wrapper pattern)
        return self.discover_movies(page=page, params=merged_params, dedup_tracker=dedup_tracker)

    def get_upcoming_movies(
        self,
        page: int = 1,
        params: BrowseServiceParams | None = None,
        dedup_tracker: DeduplicationTracker | None = None,
    ) -> MovieListResponseSchema:
        """retrieves upcoming movies releasing soon in theaters with filtering.

        this is a thin wrapper around discover_movies() with protected date range
        and release type presets. the date range covers the "upcoming planning window"
        (today + 5 days to today + 65 days) to show movies releasing soon in theaters.
        starts 5 days in the future to avoid overlap with Now Playing endpoint.

        protected parameters (enforced by preset, cannot be overridden):
        - date range: today + 5 days to today + 65 days (60-day window)
        - release type: 2|3 (theatrical releases only)
        - year/primary_release_year: redundant with date range (prevented)

        users can apply additional filters:
        - genres: filter by genre IDs
        - ratings (vote_average_gte/lte): filter by rating range
        - keywords: filter by keyword IDs
        - people: filter by cast/crew
        - sort (sort_by): change sort order (default: popularity.desc).

        Args:
            page: page number for pagination
            params: BrowseServiceParams model with user-provided filters
            dedup_tracker: optional tracker for cross-page deduplication

        Returns:
            MovieListResponseSchema with upcoming movies

        Raises:
            InvalidInputError: if TMDB rejected the request parameters
            UpstreamError: if TMDB failed otherwise or returned invalid data

        Note:
            business logic (preset building, filter merging) handled in Service layer.
            API layer is thin - only extracts parameters and delegates to this method.

            region parameter intentionally omitted - incompatible with primary_release_date
            filters.
        """
        if params is None:
            params = BrowseServiceParams()

        # build date range preset (today + 5 days to today + 65 days)
        preset = self._build_date_constrained_preset(5, 65)

        # merge user filters with preset (protected keys override user values)
        user_filters = params.model_dump(exclude_none=True)
        merged_filters = merge_with_preset(user_filters, preset, UPCOMING_PROTECTED_KEYS)

        # apply vote count policy (upcoming bypasses threshold - unreleased movies have 0 votes)
        merged_filters["min_vote_count"] = VoteCountPolicy.get_threshold(endpoint="upcoming")
        merged_params = BrowseServiceParams.model_validate(merged_filters)

        # call discover endpoint with merged filters (thin wrapper pattern)
        return self.discover_movies(page=page, params=merged_params, dedup_tracker=dedup_tracker)

    # ========================================================================
    # search methods
    # ========================================================================

    def search_movies(
        self,
        page: int = 1,
        params: SearchServiceParams | None = None,
        dedup_tracker: DeduplicationTracker | None = None,
    ) -> MovieListResponseSchema:
        """searches for movies by query string using TMDB

        Args:
            page: page number for pagination
            params: SearchServiceParams model containing:
                - query: search query string (required)
                - year_min/year_max: release year range (backend filtered)
                - rating_min/rating_max: rating range (backend filtered)
            dedup_tracker: optional tracker for cross-page deduplication

        Returns:
            MovieListResponseSchema with filtered search results

        Raises:
            InvalidInputError: if TMDB rejected the request parameters
            UpstreamError: if TMDB failed otherwise or returned invalid data

        Note:
            year and rating filters use two-pass architecture: TMDB API (primary)
            + backend filtering (catches data quality issues).
            non-visual content (soundtracks, scores, etc.) is filtered out.
        """
        if params is None or not params.query or len(params.query.strip()) < 2:
            return MovieListResponseSchema(
                page=1,
                total_pages=0,
                total_results=0,
                results=[],
            )

        def fetch_search_page(page_num: int) -> TMDBPaginatedMovieResponse:
            """fetch a specific search page with current query"""
            # omit region so search and detail use the same primary release date
            page_response = self._tmdb_client.search_movies(
                query=params.query,
                page=page_num,
                include_adult=False,
                language="en-US",
            )
            return validate_tmdb_paginated_response(page_response, TMDBPaginatedMovieResponse)

        return fetch_with_filters_and_buffer(
            fetch_search_page,
            page,
            params,
            pre_filter_func=filter_non_visual_content,
            dedup_tracker=dedup_tracker,
        )

    # ========================================================================
    # movie detail methods
    # ========================================================================

    def get_movie_by_id(self, tmdb_id: int) -> MovieDetailSchema:
        """retrieves movie details and credits from TMDB by movie ID

        a still with no stored aim is downloaded and searched before this returns.

        Args:
            tmdb_id: TMDB movie ID

        Returns:
            MovieDetailSchema instance with validated movie data

        Raises:
            NotFoundError, InvalidInputError or UpstreamError: lookup or external data failed
        """
        response = self._tmdb_client.get_movie_details(
            tmdb_id, append_to_response="release_dates,credits"
        )
        if not response.is_success():
            handle_tmdb_api_error(
                response,
                operation="get_movie_details",
                lookup=True,
                movie_id=tmdb_id,
                error_stage="fetching_movie_info",
            )

        info_result = response.get_json_data()
        credits = info_result.get("credits") if info_result else None
        credits_result = cast("dict[str, object]", credits) if isinstance(credits, dict) else None
        if (
            not info_result
            or credits_result is None
            or not isinstance(credits_result.get("cast"), list)
            or not isinstance(credits_result.get("crew"), list)
        ):
            logger.error(
                "Failed to get valid response data from TMDB",
                extra={
                    "correlation_id": response.correlation_id,
                    "operation": "get_movie_by_id",
                    "movie_id": tmdb_id,
                    "info_data_valid": bool(info_result),
                },
            )
            raise UpstreamError("Failed to get valid response data from TMDB")

        try:
            detail = create_movie_detail_from_tmdb(info_result, credits_result)
        except ValidationError as error:
            raise UpstreamError("Invalid movie data from external API") from error
        stored_movie = Movie.objects.filter(tmdb_id=tmdb_id)
        if stored_movie.exists():
            card = movie_card_fields(info_result)
            now = timezone.now()
            stored_movie.update(**card, refreshed_at=now, updated_at=now)
        detail.backdrop_aim = StillAimSchema.from_record(
            self._still_aim_service.aim_for(detail.backdrop_path, tmdb_id)
        )
        return detail

    # ========================================================================
    # resource methods
    # ========================================================================

    def get_movie_genres(self) -> list[GenreSchema]:
        """retrieves the list of movie genres from TMDB

        Returns:
            list of GenreSchema instances

        Raises:
            InvalidInputError: if TMDB rejected the request parameters
            UpstreamError: if TMDB failed otherwise or returned invalid data
        """
        response = self._tmdb_client.get("genre/movie/list")

        # use type-safe validator
        tmdb_response = validate_tmdb_response(response, TMDBGenreListResponse)
        result = tmdb_response.model_dump()

        return create_genre_list_from_tmdb(result)

    # ========================================================================
    # private helper methods
    # ========================================================================

    def _build_date_constrained_preset(
        self,
        start_days_offset: int,
        end_days_offset: int,
    ) -> TMDBParams:
        """build date range preset for time-constrained endpoints.

        creates a preset dictionary with date range and release type filters
        for endpoints like now-playing and upcoming that enforce specific
        time windows.

        Args:
            start_days_offset: days to offset from today for start date
                (negative for past, positive for future)
            end_days_offset: days to offset from today for end date
                (negative for past, positive for future)

        Returns:
            TMDBParams dict with date range and release type preset

        Example:
            # Now Playing: today - 30 days to today + 5 days
            preset = self._build_date_constrained_preset(-30, 5)

            # Upcoming: today + 5 days to today + 65 days
            preset = self._build_date_constrained_preset(5, 65)
        """
        today = datetime.now(tz=UTC)
        start_date = (today + timedelta(days=start_days_offset)).strftime("%Y-%m-%d")
        end_date = (today + timedelta(days=end_days_offset)).strftime("%Y-%m-%d")

        return {
            "release_date_gte": start_date,
            "release_date_lte": end_date,
            "with_release_type": "2|3",  # theatrical releases only
        }
