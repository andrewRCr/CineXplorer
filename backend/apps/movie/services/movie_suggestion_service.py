"""Title suggestions from a single TMDB search page."""

from __future__ import annotations

from apps.core.services.validators import validate_tmdb_paginated_response
from apps.core.tmdb_models.tmdb_responses import TMDBPaginatedMovieResponse

from ..schemas import MovieSuggestionSchema
from .base_service import BaseTMDBService
from .data_quality.filters import apply_data_quality_filters, filter_non_visual_content
from .pipelines.paginated import deduplicate_movies

MAX_SUGGESTIONS = 8


class MovieSuggestionService(BaseTMDBService):
    """Use search's quality filters to suggest films for a partial title."""

    def suggest_movies(self, query: str) -> list[MovieSuggestionSchema]:
        """Return up to eight distinct films in TMDB's search order."""
        normalized_query = " ".join(query.split()).lower()
        if len(normalized_query) < 2:
            return []

        response = self._tmdb_client.search_movies(
            query=normalized_query, page=1, include_adult=False, language="en-US"
        )
        page = validate_tmdb_paginated_response(response, TMDBPaginatedMovieResponse)
        visual_movies = filter_non_visual_content(page.results)
        filtered = apply_data_quality_filters(visual_movies, min_vote_count=None)
        unique = deduplicate_movies(filtered, set())

        suggestions: list[MovieSuggestionSchema] = []
        for movie in unique[:MAX_SUGGESTIONS]:
            # The shared completeness and year filters require both fields.
            if movie.poster_path is None or movie.release_date is None:
                continue
            suggestions.append(
                MovieSuggestionSchema(
                    tmdb_id=movie.tmdb_id,
                    title=movie.title,
                    year=movie.release_date.year,
                    poster_path=movie.poster_path,
                )
            )
        return suggestions
