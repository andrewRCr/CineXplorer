"""Title suggestions from a single TMDB search page."""

from __future__ import annotations

import hashlib
from typing import cast

from django.core.cache import cache
from pydantic import ValidationError

from apps.core.services.validators import validate_tmdb_paginated_response
from apps.core.tmdb_models.tmdb_responses import TMDBPaginatedMovieResponse

from ..schemas import MovieSuggestionSchema
from .base_service import BaseTMDBService
from .data_quality.filters import (
    apply_data_quality_filters,
    filter_non_visual_content,
    get_blacklisted_ids,
)
from .pipelines.paginated import deduplicate_movies

MAX_SUGGESTIONS = 8
SUGGESTION_CACHE_PREFIX = "movie-suggestions:"
SUGGESTION_CACHE_TTL = 60 * 60


class MovieSuggestionService(BaseTMDBService):
    """Use search's quality filters to suggest films for a partial title."""

    def suggest_movies(self, query: str) -> list[MovieSuggestionSchema]:
        """Return up to eight distinct films in TMDB's search order."""
        normalized_query = " ".join(query.split()).lower()
        if len(normalized_query) < 2:
            return []

        digest = hashlib.sha256(normalized_query.encode()).hexdigest()
        cache_key = f"{SUGGESTION_CACHE_PREFIX}{digest}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            blacklisted_ids = get_blacklisted_ids()
            return [movie for movie in cached if movie.tmdb_id not in blacklisted_ids]

        suggestions = self._search_suggestions(normalized_query)
        data = [movie.model_dump() for movie in suggestions]
        try:
            cache.set(cache_key, data, SUGGESTION_CACHE_TTL)
        except Exception as exc:  # noqa: BLE001
            # Cache writes are best effort, and exception text can include request data.
            error_type = type(exc).__name__
            self.logger.error(  # noqa: TRY400
                "Movie suggestions cache write failed | error_type=%s",
                error_type,
                extra={"error_type": error_type},
            )
        return suggestions

    def _read_cache(self, key: str) -> list[MovieSuggestionSchema] | None:
        """Read validated plain data, treating stale entries as cache misses."""
        try:
            cached: object = cache.get(key)
        except Exception as exc:  # noqa: BLE001
            # A cache read failure is a miss, and exception text can include request data.
            error_type = type(exc).__name__
            self.logger.error(  # noqa: TRY400
                "Movie suggestions cache read failed | error_type=%s",
                error_type,
                extra={"error_type": error_type},
            )
            return None

        if not isinstance(cached, list):
            return None
        rows = cast("list[object]", cached)
        if len(rows) > MAX_SUGGESTIONS or not all(isinstance(row, dict) for row in rows):
            return None
        try:
            return [MovieSuggestionSchema.model_validate(row, strict=True) for row in rows]
        except ValidationError:
            return None

    def _search_suggestions(self, normalized_query: str) -> list[MovieSuggestionSchema]:
        """Fetch and filter the first TMDB search page."""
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
