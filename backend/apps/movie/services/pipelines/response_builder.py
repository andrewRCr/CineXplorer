"""response building utilities for movie pagination responses.

this module provides helper functions for converting between schema types
and building paginated responses. extracted from paginated.py for clarity.
"""

from __future__ import annotations

from apps.core.tmdb_models.tmdb_responses import TMDBMovieBase, TMDBPaginatedMovieResponse

from ...schemas import MovieListItemSchema, MovieListResponseSchema
from ..tmdb_api_boundary.response_factories import create_paginated_movie_response_from_tmdb


def convert_schema_to_tmdb_movie(schema: MovieListItemSchema) -> TMDBMovieBase:
    """convert MovieListItemSchema back to TMDBMovieBase for TMDB response

    Args:
        schema: MovieListItemSchema instance to convert

    Returns:
        TMDBMovieBase instance with properly mapped fields

    Note:
        performs bidirectional schema conversion for response building.
        maps tmdb_id → id and converts date objects to strings.
    """
    movie_dict = schema.model_dump(exclude={"user_movie_data"})
    # map tmdb_id → id
    movie_dict["id"] = movie_dict.pop("tmdb_id")
    # convert date object to string if present
    if movie_dict.get("release_date"):
        movie_dict["release_date"] = movie_dict["release_date"].strftime("%Y-%m-%d")
    return TMDBMovieBase.model_validate(movie_dict)


def build_filtered_response(
    movies: list[MovieListItemSchema],
    page: int,
    total_pages: int,
    total_results: int,
    next_tmdb_page_start: int | None = None,
) -> MovieListResponseSchema:
    """build a paginated movie response from filtered MovieListItemSchema list.

    handles the conversion from MovieListItemSchema back to TMDB format and
    wraps it in a paginated response structure.

    Args:
        movies: filtered list of MovieListItemSchema objects
        page: current page number
        total_pages: total pages available
        total_results: total results available (from original TMDB response)
        next_tmdb_page_start: next TMDB page to fetch for pagination continuation
            (smart buffer tracking to prevent duplicates)

    Returns:
        MovieListResponseSchema with converted movie data

    Note:
        this function encapsulates the common pattern of:
        1. converting MovieListItemSchema → TMDBMovieBase
        2. creating TMDBPaginatedMovieResponse
        3. converting to MovieListResponseSchema

        the total_results preserves the original TMDB count, even though
        the results array may be smaller due to backend filtering (completeness,
        year, rating filters). this maintains accurate pagination display.
    """
    # convert MovieListItemSchema back to TMDBMovieBase
    tmdb_movies = [convert_schema_to_tmdb_movie(m) for m in movies]

    # create TMDB response structure
    filtered_response = TMDBPaginatedMovieResponse(
        page=page, total_pages=total_pages, total_results=total_results, results=tmdb_movies
    )

    # convert to application schema
    response = create_paginated_movie_response_from_tmdb(filtered_response.model_dump())

    # include pagination metadata if provided
    if next_tmdb_page_start is not None:
        response.next_tmdb_page_start = next_tmdb_page_start

    return response
