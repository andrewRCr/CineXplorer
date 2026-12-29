"""Django Ninja routers for movie-related endpoints.

This module defines multiple routers for different types of TMDB data:
- movies_router: Movie discovery, search, and details
- genres_router: Movie genres
- keywords_router: Movie keywords
- people_router: Movie people (cast/crew)

All routers integrate with the typed movie service layer and enrichment service
for user-specific data population.
"""

from __future__ import annotations

from math import ceil
from typing import TYPE_CHECKING, Annotated

from django.http import HttpRequest
from ninja import Query, Router
from ninja.errors import Throttled
from pydantic import Field

from apps.authentication.auth_ninja import (
    InvalidBearerTokenError,
    get_current_user_optional,
    optional_session_auth,
)

from .helpers import (
    enrich_movie_list_with_user_movie_data,
    enrich_response_with_user_movie_data,
    enrich_single_movie_with_user_movie_data,
)
from .schemas import (
    FeaturedMovieSchema,
    GenreSchema,
    KeywordListResponseSchema,
    MovieDetailSchema,
    MovieDiscoverFilterSchema,
    MovieListResponseSchema,
    MovieSearchParamsSchema,
    MovieSuggestionSchema,
    PaginationParamsSchema,
    PersonDetailSchema,
    PersonListResponseSchema,
)

# import API boundary transformer (handles vote count policy internally)
from .services.api_boundary import SearchServiceParams, transform_to_service_params
from .services.deduplication_tracker import DeduplicationTracker

# import service factories
from .services.service_factory import (
    get_keyword_service,
    get_movie_service,
    get_movie_suggestion_service,
    get_people_service,
)
from .throttles import MovieReadThrottle, MovieSuggestionThrottle

if TYPE_CHECKING:
    from django.contrib.auth.models import AbstractUser

# module-level service instances (singleton pattern for request handling)
_movie_service = get_movie_service()
_movie_suggestion_service = get_movie_suggestion_service()
_keyword_service = get_keyword_service()
_people_service = get_people_service()

_search_throttle = MovieReadThrottle("movie-search")
_browse_throttle = MovieReadThrottle("movie-browse")
_now_playing_throttle = MovieReadThrottle("movie-now-playing")
_upcoming_throttle = MovieReadThrottle("movie-upcoming")
_detail_throttle = MovieReadThrottle("movie-detail")
_early_detail_throttle = MovieReadThrottle("movie-detail-early", limit=30)
_person_detail_throttle = MovieReadThrottle("person-detail")
_genres_throttle = MovieReadThrottle("movie-genres")
_popular_keywords_throttle = MovieReadThrottle("keyword-popular")
_keyword_search_throttle = MovieReadThrottle("keyword-search")
_popular_people_throttle = MovieReadThrottle("person-popular")
_people_search_throttle = MovieReadThrottle("person-search")
_featured_throttle = MovieReadThrottle("movie-featured")

# create separate router instances for logical grouping
movies_router = Router(tags=["movies"])
genres_router = Router(tags=["genres"])
keywords_router = Router(tags=["keywords"])
people_router = Router(tags=["people"])


def _get_throttled_catalog_user(
    request: HttpRequest, throttle: MovieReadThrottle, *, ignore_invalid_bearer: bool = False
) -> AbstractUser | None:
    # resolve sign-in after Ninja validates the query, preserving the order of errors
    try:
        user = get_current_user_optional(request)
    except InvalidBearerTokenError:
        if not ignore_invalid_bearer:
            raise
        user = None
    request.auth = user  # pyright: ignore[reportAttributeAccessIssue] - Ninja adds auth at runtime
    if not throttle.allow_request(request):
        raise Throttled(wait=ceil(throttle.wait()))
    return user


def _create_dedup_tracker(request: HttpRequest) -> DeduplicationTracker:
    """Create DeduplicationTracker from request context.

    Handles anonymous sessions by creating a session if none exists.
    Extracts context_id from X-Pagination-Context header for multi-tab isolation.
    """
    # ensure session exists for anonymous users
    if not request.session.session_key:
        request.session.create()
        # mark session as modified to ensure it gets saved.
        # Django sessions are lazy - they only save if modified.
        request.session.modified = True

    session_id = request.session.session_key or ""
    context_id = request.headers.get("X-Pagination-Context", "")

    return DeduplicationTracker(session_id=session_id, context_id=context_id)


# reusable type aliases for query parameters (Django Ninja + FastAPI pattern)
# note: we use the bracket syntax Query[Schema] rather than Annotated[Schema, Query()]
# because Django Ninja's Query is already typed as Annotated, leading to typing conflicts
# this is a known Django Ninja typing limitation - the bracket syntax works at runtime
# Reference: https://github.com/vitalik/django-ninja/issues/1335
PaginationParams = Query[PaginationParamsSchema]
SearchParams = Query[MovieSearchParamsSchema]
FilterParams = Query[MovieDiscoverFilterSchema]


# =========================
# genres endpoints
# =========================


@genres_router.get("", response=list[GenreSchema], auth=None)
def get_movie_genres(request: HttpRequest):
    """Retrieve the list of available movie genres from TMDB."""
    _get_throttled_catalog_user(request, _genres_throttle, ignore_invalid_bearer=True)
    return _movie_service.get_movie_genres()


# =========================
# keywords endpoints
# =========================


@keywords_router.get("", response=KeywordListResponseSchema, auth=None)
def get_popular_keywords(
    request: HttpRequest,
    params: PaginationParams,
):
    """Retrieve popular keywords with pagination."""
    _get_throttled_catalog_user(request, _popular_keywords_throttle, ignore_invalid_bearer=True)
    return _keyword_service.get_popular_keywords(page=params.page or 1)


@keywords_router.get("/search", response=KeywordListResponseSchema, auth=None)
def search_keywords(request: HttpRequest, query: str):
    """Search for keywords by query string."""
    _get_throttled_catalog_user(request, _keyword_search_throttle, ignore_invalid_bearer=True)
    return _keyword_service.search_keywords(query)


# =========================
# people endpoints
# =========================


@people_router.get("", response=PersonListResponseSchema, auth=None)
def get_popular_people(
    request: HttpRequest,
    params: PaginationParams,
):
    """Retrieve popular people (actors, directors, etc.) with pagination."""
    _get_throttled_catalog_user(request, _popular_people_throttle, ignore_invalid_bearer=True)
    return _people_service.get_popular_people(page=params.page or 1)


@people_router.get("/search", response=PersonListResponseSchema, auth=None)
def search_people(request: HttpRequest, query: str):
    """Search for people by query string."""
    _get_throttled_catalog_user(request, _people_search_throttle, ignore_invalid_bearer=True)
    return _people_service.search_people(query)


@people_router.get("/{person_id}", response=PersonDetailSchema, auth=None)
def get_person_detail(request: HttpRequest, person_id: int) -> PersonDetailSchema:
    """Retrieve a person's profile and films with the signed-in visitor's marks.

    Returns 400 when TMDB rejects the request, 404 when the person is missing,
    422 when the ID is invalid, and 429 with Retry-After when the limit is reached.
    Returns 502 for invalid data or other upstream failures, 503 when TMDB is busy,
    and 504 when TMDB times out.
    """
    user = _get_throttled_catalog_user(request, _person_detail_throttle)
    person = _people_service.get_person(person_id)
    person.films = enrich_movie_list_with_user_movie_data(person.films, user)
    return person


# =========================
# movie endpoints
# =========================


@movies_router.get("/now-playing", response=MovieListResponseSchema, auth=None)
def get_now_playing_movies(
    request: HttpRequest,
    filters: FilterParams,
):
    """Retrieve movies currently playing in theaters with filtering and user-specific data.

    Thin HTTP wrapper that delegates to service layer for business logic.
    See MovieService.get_now_playing_movies() for implementation details including
    date range presets, protected parameters, and user filter capabilities.

    Query Parameters:
        filters: MovieDiscoverFilterSchema with all optional filter parameters

    Returns:
        MovieListResponseSchema: Paginated movies with user data if authenticated

    Raises:
        HttpError: 400 for invalid parameters, or 502, 503 or 504 when TMDB fails,
            is busy or times out
    """
    user = _get_throttled_catalog_user(request, _now_playing_throttle)

    # create deduplication tracker from request context
    dedup_tracker = _create_dedup_tracker(request)

    # transform HTTP params to service params and delegate to service layer
    response = _movie_service.get_now_playing_movies(
        page=filters.page or 1,
        params=transform_to_service_params(filters),
        dedup_tracker=dedup_tracker,
    )

    # enrich with user data if authenticated
    return enrich_response_with_user_movie_data(response, user)


@movies_router.get("/upcoming", response=MovieListResponseSchema, auth=None)
def get_upcoming_movies(
    request: HttpRequest,
    filters: FilterParams,
):
    """Retrieve upcoming movies with filtering and user-specific data.

    Thin HTTP wrapper that delegates to service layer for business logic.
    See MovieService.get_upcoming_movies() for implementation details including
    date range presets, protected parameters, and user filter capabilities.

    Query Parameters:
        filters: MovieDiscoverFilterSchema with all optional filter parameters

    Returns:
        MovieListResponseSchema: Paginated movies with user data if authenticated

    Raises:
        HttpError: 400 for invalid parameters, or 502, 503 or 504 when TMDB fails,
            is busy or times out
    """
    user = _get_throttled_catalog_user(request, _upcoming_throttle)

    # create deduplication tracker from request context
    dedup_tracker = _create_dedup_tracker(request)

    # transform HTTP params to service params and delegate to service layer
    response = _movie_service.get_upcoming_movies(
        page=filters.page or 1,
        params=transform_to_service_params(filters),
        dedup_tracker=dedup_tracker,
    )

    # enrich with user data if authenticated
    return enrich_response_with_user_movie_data(response, user)


@movies_router.get("/search", response=MovieListResponseSchema, auth=None)
def search_movies(
    request: HttpRequest,
    params: SearchParams,
):
    """Search for movies by query string with pagination and user-specific data.

    Uses MovieSearchParamsSchema to handle Django Ninja 1.4.3 +
    Pydantic 2.12.0 empty string validation issue with optional parameters.
    """
    user = _get_throttled_catalog_user(request, _search_throttle)

    # create deduplication tracker from request context
    dedup_tracker = _create_dedup_tracker(request)

    # create SearchServiceParams from HTTP params
    search_params = SearchServiceParams(
        query=params.query,
        tmdb_page_start=params.tmdb_page_start,
    )

    # fetch movies from TMDB
    response = _movie_service.search_movies(
        page=params.page or 1,
        params=search_params,
        dedup_tracker=dedup_tracker,
    )

    # enrich with user data if authenticated
    return enrich_response_with_user_movie_data(response, user)


@movies_router.get("/browse", response=MovieListResponseSchema, auth=None)
def browse_movies(
    request: HttpRequest,
    filters: FilterParams,
):
    """Browse movies with advanced filtering options and user-specific data.

    Newest-first without an explicit year or date constraint defaults to films
    released through today in UTC. Explicit year and date filters retain control
    over the browsing range. The service layer applies this default for all callers.

    This endpoint implements a two-pass filtering architecture:
    1. TMDB API filtering (primary) - Reduces millions of movies to thousands
    2. Backend filtering (second-pass) - Catches TMDB data quality issues

    The schema layer extracts parameters for both passes from incoming filter
    parameters. For example, release_date_gte="2020-01-01" generates both:
    - release_date.gte for TMDB API (primary filter)
    - year_min=2020 for backend filtering (data hygiene)

    This ensures users see only movies matching their filters, even when TMDB
    API returns movies with incorrect release dates or ratings.

    Uses FilterSchema to handle 40+ optional parameters cleanly, with automatic
    empty string to None conversion to handle Django Ninja 1.4.3 + Pydantic 2.12.0
    validation behavior.

    Query Parameters (all in filters schema):
        filters: MovieDiscoverFilterSchema with all TMDB discover parameters
            - page: Page number for pagination (default: 1)
            - with_genres: Comma-separated genre IDs to include
            - genres: Alias for with_genres (frontend convenience)
            - decade: Decade filter (e.g., "1990s" → converts to date range)
            - sort_by: Sort criteria (popularity.desc, vote_average.desc, etc.)
            - vote_average_gte/lte: Rating range filtering (both TMDB + backend)
            - release_date_gte/lte: Date range filtering (both TMDB + backend)
            - primary_release_year: Filter by release year
            - [... many other TMDB discover parameters]

    Returns:
        MovieListResponseSchema: Paginated list of movies with user data if authenticated

    Raises:
        HttpError: 400 for invalid parameters, or 502, 503 or 504 when TMDB fails,
            is busy or times out
    """
    user = _get_throttled_catalog_user(request, _browse_throttle)

    # create deduplication tracker from request context
    dedup_tracker = _create_dedup_tracker(request)

    # transform HTTP params to service layer parameters
    # note: min_vote_count is computed by transform_to_service_params via VoteCountPolicy
    # with full context (sort_by, year_max, rating_min, rating_max)
    params = transform_to_service_params(filters)

    # fetch movies from TMDB with two-pass filtering
    response = _movie_service.discover_movies(
        page=filters.page or 1,
        params=params,
        dedup_tracker=dedup_tracker,
    )

    # enrich with user data if authenticated
    return enrich_response_with_user_movie_data(response, user)


@movies_router.get("/featured", response=FeaturedMovieSchema, auth=None)
def get_featured_movie(request: HttpRequest, film: int | None = None) -> FeaturedMovieSchema:
    """Serve one classic film for the homepage."""
    _get_throttled_catalog_user(request, _featured_throttle, ignore_invalid_bearer=True)
    return _movie_service.get_featured_movie(film)


@movies_router.get(
    "/suggestions",
    response=list[MovieSuggestionSchema],
    auth=optional_session_auth,
    throttle=MovieSuggestionThrottle(limit=60, window_seconds=60),
)
def get_movie_suggestions(request: HttpRequest, query: str) -> list[MovieSuggestionSchema]:
    """Suggest films for a partial title."""
    return _movie_suggestion_service.suggest_movies(query)


@movies_router.get("/{tmdb_id}", response=MovieDetailSchema, auth=None)
def get_movie_detail(
    request: HttpRequest,
    tmdb_id: int,
    early: Annotated[
        bool,
        Field(
            description="Whether the film is asked for before a visitor opens it. Early requests "
            "have a limit of their own, so they never use up the one for films a visitor opens."
        ),
    ] = False,
) -> MovieDetailSchema:
    """Retrieve detailed information for a specific movie by TMDB ID.

    This endpoint fetches comprehensive movie details including cast, crew,
    genres, production companies, and user-specific data if authenticated.

    Args:
        request: HTTP request object for user context
        tmdb_id: The TMDB ID of the movie to retrieve
        early: Whether the film is asked for before a visitor opens it

    Returns:
        MovieDetailSchema: Complete movie details with user data if authenticated

    Raises:
        HttpError: 404 if movie not found, or 502, 503 or 504 when TMDB fails,
            is busy or times out
    """
    user = _get_throttled_catalog_user(
        request, _early_detail_throttle if early else _detail_throttle
    )

    # fetch movie details from TMDB
    movie_data = _movie_service.get_movie_by_id(tmdb_id)

    # enrich with user data if authenticated
    return enrich_single_movie_with_user_movie_data(movie_data, user)
