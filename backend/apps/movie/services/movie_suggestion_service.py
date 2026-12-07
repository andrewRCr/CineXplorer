"""Title suggestions from a single TMDB search page."""

from __future__ import annotations

import hashlib
from collections.abc import Mapping
from concurrent.futures import Executor, Future, ThreadPoolExecutor, wait
from threading import BoundedSemaphore, Event, Lock
from typing import cast

from django.core.cache import cache
from pydantic import BaseModel, ValidationError

from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.services.validators import validate_tmdb_paginated_response
from apps.core.tmdb_models.tmdb_responses import TMDBCreditsResponse, TMDBPaginatedMovieResponse

from ..schemas import MovieSuggestionSchema
from .base_service import BaseTMDBService
from .data_quality.filters import (
    apply_data_quality_filters,
    filter_non_visual_content,
    get_blacklisted_ids,
)
from .pipelines.paginated import deduplicate_movies
from .tmdb_api_boundary.response_factories import extract_directors

MAX_SUGGESTIONS = 8
SUGGESTION_CACHE_PREFIX = "movie-suggestions:"
SUGGESTION_CACHE_TTL = 60 * 60
DIRECTORS_CACHE_TTL = 7 * 24 * 60 * 60

# a lookup takes a slot before it is queued and gives it back when it ends, so a server process has
# at most this many lookups queued or running, however long TMDB takes to answer them
DIRECTOR_LOOKUP_SLOTS = BoundedSemaphore(MAX_SUGGESTIONS)
DIRECTOR_LOOKUPS = ThreadPoolExecutor(
    max_workers=MAX_SUGGESTIONS, thread_name_prefix="movie-directors"
)


class _LookupSlot:
    """an admission slot, given back once: when its lookup ends or its worker fails to start"""

    def __init__(self, slots: BoundedSemaphore) -> None:
        self._slots = slots
        self._lock = Lock()
        self._held = True

    def release(self) -> None:
        with self._lock:
            if not self._held:
                return
            self._held = False
        self._slots.release()


class _SuggestionRow(BaseModel):
    """the four fields stored in the title suggestion cache"""

    tmdb_id: int
    title: str
    year: int
    poster_path: str


class MovieSuggestionService(BaseTMDBService):
    """Use search's quality filters to suggest films for a partial title."""

    def __init__(
        self,
        tmdb_client: TMDBApiClient | None = None,
        *,
        director_lookup_budget: float = 1.0,
        director_lookups: Executor = DIRECTOR_LOOKUPS,
        director_lookup_slots: BoundedSemaphore = DIRECTOR_LOOKUP_SLOTS,
    ) -> None:
        super().__init__(tmdb_client)
        self._director_lookup_budget = director_lookup_budget
        self._director_lookups = director_lookups
        self._director_lookup_slots = director_lookup_slots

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
            return self._attach_directors(
                [movie for movie in cached if movie.tmdb_id not in blacklisted_ids]
            )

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
        return self._attach_directors(suggestions)

    def _read_cache(self, key: str) -> list[_SuggestionRow] | None:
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
        if not all(isinstance(row, dict) for row in rows):
            return None
        try:
            return [_SuggestionRow.model_validate(row, strict=True) for row in rows]
        except ValidationError:
            return None

    def _search_suggestions(self, normalized_query: str) -> list[_SuggestionRow]:
        """Fetch and filter the first TMDB search page."""
        response = self._tmdb_client.search_movies(
            query=normalized_query, page=1, include_adult=False, language="en-US"
        )
        page = validate_tmdb_paginated_response(response, TMDBPaginatedMovieResponse)
        visual_movies = filter_non_visual_content(page.results)
        filtered = apply_data_quality_filters(visual_movies, min_vote_count=None)
        unique = deduplicate_movies(filtered, set())

        suggestions: list[_SuggestionRow] = []
        for movie in unique[:MAX_SUGGESTIONS]:
            # The shared completeness and year filters require both fields.
            if movie.poster_path is None or movie.release_date is None:
                continue
            suggestions.append(
                _SuggestionRow(
                    tmdb_id=movie.tmdb_id,
                    title=movie.title,
                    year=movie.release_date.year,
                    poster_path=movie.poster_path,
                )
            )
        return suggestions

    def _attach_directors(self, rows: list[_SuggestionRow]) -> list[MovieSuggestionSchema]:
        if not rows:
            return []

        keys = {row.tmdb_id: f"movie-directors:{row.tmdb_id}" for row in rows}
        try:
            cached: Mapping[str, object] = cache.get_many(keys.values())
        except Exception as exc:  # noqa: BLE001
            # cache failures are misses and their diagnostic text can contain private data
            self.logger.error(  # noqa: TRY400
                "Movie directors cache read failed | error_type=%s", type(exc).__name__
            )
            cached = {}

        directors: dict[int, list[str]] = {}
        for movie_id, key in keys.items():
            value = cached.get(key)
            if isinstance(value, list) and all(
                isinstance(name, str) for name in cast("list[object]", value)
            ):
                directors[movie_id] = cast("list[str]", value)

        missing = keys.keys() - directors.keys()
        fetched = self._fetch_directors(missing) if missing else {}
        if fetched:
            directors.update(fetched)
            try:
                cache.set_many(
                    {keys[movie_id]: names for movie_id, names in fetched.items()},
                    DIRECTORS_CACHE_TTL,
                )
            except Exception as exc:  # noqa: BLE001
                # cache writes are best effort and their diagnostic text can contain private data
                self.logger.error(  # noqa: TRY400
                    "Movie directors cache write failed | error_type=%s", type(exc).__name__
                )

        return [
            MovieSuggestionSchema(**row.model_dump(), directors=directors.get(row.tmdb_id, []))
            for row in rows
        ]

    def _fetch_directors(self, movie_ids: set[int]) -> dict[int, list[str]]:
        stopped = Event()
        futures: dict[Future[list[str] | None], int] = {}
        try:
            for movie_id in movie_ids:
                # a film that finds every slot taken goes without directors this time
                if not self._director_lookup_slots.acquire(blocking=False):
                    continue
                slot = _LookupSlot(self._director_lookup_slots)
                try:
                    lookup = self._director_lookups.submit(
                        self._look_up_unless_stopped, movie_id, stopped, slot
                    )
                except RuntimeError:
                    # a worker may fail to start when the process reaches its thread limit. the
                    # lookup is queued anyway but skips TMDB once a worker reaches it, so its slot
                    # goes back now and the next lookup tries to start a worker again
                    slot.release()
                    break
                futures[lookup] = movie_id
            done, _ = wait(futures, timeout=self._director_lookup_budget)
        finally:
            stopped.set()

        fetched = {
            futures[future]: names
            for future in done
            if future.exception() is None and (names := future.result()) is not None
        }
        failed_ids = sorted(movie_ids - fetched.keys())
        if failed_ids:
            self.logger.warning(
                "Movie director lookups failed | count=%d tmdb_ids=%s", len(failed_ids), failed_ids
            )
        return fetched

    def _look_up_unless_stopped(
        self, movie_id: int, stopped: Event, slot: _LookupSlot
    ) -> list[str] | None:
        try:
            # a lookup that starts after its request has stopped waiting never reaches TMDB
            if stopped.is_set():
                return None
            return self._lookup_directors(movie_id)
        finally:
            slot.release()

    def _lookup_directors(self, movie_id: int) -> list[str] | None:
        response = self._tmdb_client.get(f"movie/{movie_id}/credits")
        if not response.is_success():
            return None
        data = response.get_json_data()
        if data is None or "crew" not in data:
            return None
        try:
            return extract_directors(TMDBCreditsResponse.model_validate(data))
        except ValidationError:
            return None
