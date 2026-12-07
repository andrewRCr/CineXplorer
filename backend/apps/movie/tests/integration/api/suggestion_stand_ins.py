"""stand-ins the film suggestion tests share for TMDB's search pages and credits"""

from __future__ import annotations

import hashlib

from apps.core.services.api_response import ApiResponse
from apps.core.tmdb_models.tmdb_responses import TMDBMovieBase
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import (
    create_paginated_tmdb_response,
    create_tmdb_movie,
)

URL = "/api/movies/suggestions"
UPSTREAM_MESSAGE = "Private TMDB diagnostics"


class SearchPages:
    """Supply a TMDB response per page and capture the requests made to the client."""

    def __init__(self) -> None:
        self.pages: dict[int, ApiResponse] = {}
        self.requests: list[tuple[str, int, dict[str, object]]] = []
        self.credits = TMDBStub()

    def add(self, *movies: TMDBMovieBase, page: int = 1, total_pages: int = 1) -> None:
        payload = create_paginated_tmdb_response(
            list(movies), page=page, total_pages=total_pages
        ).model_dump(mode="json")
        self.pages[page] = ApiResponse(status_code=200, data=payload)
        for movie in movies:
            self.credits.credits.setdefault(
                movie.id, ApiResponse(status_code=200, data={"cast": [], "crew": []})
            )


def film(tmdb_id: int, title: str = "A film") -> TMDBMovieBase:
    return create_tmdb_movie(tmdb_id, title, "2001-08-02", 7.5, vote_count=50)


def credits(*crew: dict[str, object]) -> ApiResponse:
    return ApiResponse(status_code=200, data={"cast": [], "crew": list(crew)})


def suggestion_key(normalized_query: str) -> str:
    return f"movie-suggestions:{hashlib.sha256(normalized_query.encode()).hexdigest()}"
