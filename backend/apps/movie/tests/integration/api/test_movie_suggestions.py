"""Exercise the public film suggestions endpoint through Django and TMDB's client."""

from __future__ import annotations

import hashlib
import io
import logging
from collections.abc import Callable, Iterator
from concurrent.futures import Future, ThreadPoolExecutor
from copy import deepcopy
from threading import BoundedSemaphore, Event, Lock
from typing import cast
from urllib.parse import urlsplit
from uuid import uuid4

import pytest
import requests
from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.sessions.models import Session
from django.core.cache import cache
from django.test import Client, override_settings
from ninja_jwt.tokens import AccessToken
from redis import Redis
from redis.exceptions import ConnectionError as RedisConnectionError
from redis.typing import EncodableT, KeyT
from requests.adapters import HTTPAdapter
from urllib3 import HTTPConnectionPool
from urllib3.exceptions import ReadTimeoutError

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tests.test_helpers import closed_local_port
from apps.core.tmdb_models.tmdb_responses import TMDBMovieBase
from apps.movie import api as movie_api
from apps.movie.models import BlacklistedMovie
from apps.movie.schemas import MovieSuggestionSchema
from apps.movie.services.data_quality.filters import BLACKLIST_CACHE_KEY
from apps.movie.services.movie_suggestion_service import (
    DIRECTOR_LOOKUP_SLOTS,
    DIRECTOR_LOOKUPS,
    MovieSuggestionService,
)
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import (
    create_paginated_tmdb_response,
    create_tmdb_movie,
)
from apps.users.models import User

pytestmark = pytest.mark.django_db

URL = "/api/movies/suggestions"
TYPED_TEXT = "indistinctive-title-fragment"
UPSTREAM_MESSAGE = "Private TMDB diagnostics"
REDIS_READ_MESSAGE = "Private Redis read diagnostics"
# the client's own read, kept before any test replaces it
TMDB_GET = TMDBApiClient.get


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


@pytest.fixture(autouse=True)
def isolated_cache() -> Iterator[None]:
    config = deepcopy(settings.CACHES)
    config["default"]["KEY_PREFIX"] = uuid4().hex
    with override_settings(CACHES=config):
        yield


@pytest.fixture
def tmdb(monkeypatch: pytest.MonkeyPatch) -> SearchPages:
    search = SearchPages()
    search.add()

    def respond(
        _client: TMDBApiClient, query: str, page: int = 1, **params: object
    ) -> ApiResponse:
        search.requests.append((query, page, params))
        return search.pages[page]

    def respond_to_credits(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        return search.credits.get(endpoint)

    monkeypatch.setattr(TMDBApiClient, "search_movies", respond)
    monkeypatch.setattr(TMDBApiClient, "get", respond_to_credits)
    return search


def film(tmdb_id: int, title: str = "A film") -> TMDBMovieBase:
    return create_tmdb_movie(tmdb_id, title, "2001-08-02", 7.5, vote_count=50)


def credits(*crew: dict[str, object]) -> ApiResponse:
    return ApiResponse(status_code=200, data={"cast": [], "crew": list(crew)})


def test_suggestions_list_credits_directors_in_order_once_per_person(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.add(film(99001, "The Matrix"), film(99002, "Alien"))
    tmdb.credits.credits[99001] = credits(
        {"id": 9, "name": "  Lana Wachowski ", "job": "Director"},
        {"id": 3, "name": "Lilly Wachowski", "job": "Director"},
        {"id": 9, "name": "Lana Wachowski", "job": "Director"},
        {"id": 4, "name": "A writer", "job": "Writer"},
        {"id": 5, "name": "  ", "job": "Director"},
    )
    tmdb.credits.credits[99002] = credits({"id": 6, "name": "Ridley Scott", "job": "Director"})

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert [(row["tmdb_id"], row["directors"]) for row in response.json()] == [
        (99001, ["Lana Wachowski", "Lilly Wachowski"]),
        (99002, ["Ridley Scott"]),
    ]


def test_credits_cache_reuses_directors_and_empty_lists_across_queries(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.add(film(99001), film(99002))
    tmdb.credits.credits[99001] = credits({"id": 6, "name": "Ridley Scott", "job": "Director"})

    first = api_client.get(URL, {"query": "film"})
    tmdb.add(film(99002), film(99001), film(99003))
    second = api_client.get(URL, {"query": "films"})

    assert first.status_code == second.status_code == 200
    assert [row["directors"] for row in first.json()] == [["Ridley Scott"], []]
    assert [row["directors"] for row in second.json()] == [[], ["Ridley Scott"], []]
    assert sorted(tmdb.credits.requested_ids) == [99001, 99002, 99003]


@pytest.mark.parametrize(
    "failure",
    [
        ApiResponse(status_code=429, error_message=UPSTREAM_MESSAGE),
        ApiResponse(status_code=500, error_message=UPSTREAM_MESSAGE),
        ApiResponse(
            status_code=504, error_category="network_error", error_message=UPSTREAM_MESSAGE
        ),
        ApiResponse(status_code=200, data={}),
    ],
    ids=["rate-limit", "server-error", "timeout", "invalid-body"],
)
def test_failed_credits_keep_all_rows_and_retry_only_the_failed_film(
    api_client: Client, tmdb: SearchPages, caplog: pytest.LogCaptureFixture, failure: ApiResponse
) -> None:
    tmdb.add(film(99001), film(99002))
    tmdb.credits.credits[99001] = failure

    first = api_client.get(URL, {"query": "film"})
    tmdb.credits.credits[99001] = credits({"id": 6, "name": "Ridley Scott", "job": "Director"})
    second = api_client.get(URL, {"query": "film"})

    assert first.status_code == second.status_code == 200
    assert [(row["tmdb_id"], row["directors"]) for row in first.json()] == [
        (99001, []),
        (99002, []),
    ]
    assert [row["directors"] for row in second.json()] == [["Ridley Scott"], []]
    assert sorted(tmdb.credits.requested_ids) == [99001, 99001, 99002]
    # the TMDB client also logs a warning for each failed call; the service adds one summary
    [warning] = [
        record
        for record in caplog.records
        if record.getMessage().startswith("Movie director lookups failed")
    ]
    assert warning.levelno == logging.WARNING
    assert "99001" in warning.getMessage()
    assert UPSTREAM_MESSAGE not in warning.getMessage()
    assert warning.exc_info is None


def test_failed_credits_through_the_client_log_each_call_and_one_summary(
    api_client: Client,
    tmdb: SearchPages,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    tmdb.add(film(99001), film(99002))
    statuses = {"/3/movie/99001/credits": 429, "/3/movie/99002/credits": 503}

    def send(
        _adapter: HTTPAdapter, request: requests.PreparedRequest, **_options: object
    ) -> requests.Response:
        assert request.url is not None
        response = requests.Response()
        response.status_code = statuses[urlsplit(request.url).path]
        response.raw = io.BytesIO(UPSTREAM_MESSAGE.encode())
        response.url = request.url
        return response

    # the credits go through the real client to the transport; the search stays stubbed
    monkeypatch.setattr(TMDBApiClient, "get", TMDB_GET)
    monkeypatch.setattr(HTTPAdapter, "send", send)

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert [(row["tmdb_id"], row["directors"]) for row in response.json()] == [
        (99001, []),
        (99002, []),
    ]
    records = [record for record in caplog.records if record.levelno >= logging.WARNING]
    assert sorted(
        (record.levelno, record.getMessage())
        for record in records
        if record.getMessage().startswith("TMDB API")
    ) == [
        (logging.WARNING, "TMDB API rate limit exceeded"),
        (logging.ERROR, "TMDB API server error"),
    ]
    [summary] = [
        record
        for record in records
        if record.getMessage().startswith("Movie director lookups failed")
    ]
    assert summary.levelno == logging.WARNING
    assert "99001" in summary.getMessage()
    assert "99002" in summary.getMessage()
    for record in records:
        assert UPSTREAM_MESSAGE not in record.getMessage()


def test_running_credits_do_not_hold_suggestions_past_the_budget(
    api_client: Client, tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    tmdb.add(film(99001), film(99002))
    tmdb.credits.credits[99002] = credits({"id": 6, "name": "Ridley Scott", "job": "Director"})
    started, release, finished = Event(), Event(), Event()
    lookups = ThreadPoolExecutor(max_workers=2)
    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.05,
            director_lookups=lookups,
            director_lookup_slots=BoundedSemaphore(2),
        ),
    )

    def respond(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        if endpoint == "movie/99001/credits":
            started.set()
            try:
                release.wait(timeout=2)
            finally:
                finished.set()
        return tmdb.credits.get(endpoint)

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    try:
        response = api_client.get(URL, {"query": "film"})

        assert started.is_set()
        assert not finished.is_set()
        assert response.status_code == 200
        assert [row["directors"] for row in response.json()] == [[], ["Ridley Scott"]]
        assert cache.get("movie-directors:99001") is None
    finally:
        release.set()
        if started.is_set():
            assert finished.wait(timeout=2)
        lookups.shutdown(wait=True)


def test_lookups_never_queue_past_the_slots_and_late_ones_skip_tmdb(
    api_client: Client, tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    tmdb.add(film(99001), film(99002), film(99003))
    lookups = ThreadPoolExecutor(max_workers=1)
    slots = BoundedSemaphore(2)
    # one worker and two slots: the first lookup holds the worker, the second waits behind it, and
    # a budget long enough for the worker to start lets the first be the one held
    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.5, director_lookups=lookups, director_lookup_slots=slots
        ),
    )
    held, release = Event(), Event()
    counting = Lock()
    outstanding = most_outstanding = 0
    submitted: list[int] = []
    looked_up: list[str] = []
    submit = lookups.submit

    def count(
        lookup: Callable[[int, Event], list[str] | None], movie_id: int, stopped: Event
    ) -> Future[list[str] | None]:
        nonlocal outstanding, most_outstanding
        with counting:
            outstanding += 1
            most_outstanding = max(most_outstanding, outstanding)
            submitted.append(movie_id)
        future = submit(lookup, movie_id, stopped)

        def finished(_future: Future[list[str] | None]) -> None:
            nonlocal outstanding
            with counting:
                outstanding -= 1

        future.add_done_callback(finished)
        return future

    def respond(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        looked_up.append(endpoint)
        if not held.is_set():
            held.set()
            release.wait(timeout=2)
        return tmdb.credits.get(endpoint)

    monkeypatch.setattr(lookups, "submit", count)
    monkeypatch.setattr(TMDBApiClient, "get", respond)
    try:
        first = api_client.get(URL, {"query": "film"})
        tmdb.add(film(99004))
        second = api_client.get(URL, {"query": "another film"})

        assert held.is_set()
        assert not release.is_set()
        assert first.status_code == second.status_code == 200
        assert [row["directors"] for row in first.json()] == [[], [], []]
        assert second.json()[0]["directors"] == []
        # the third film and the second request's film found both slots taken
        assert len(submitted) == 2
        assert most_outstanding == 2
    finally:
        release.set()
        lookups.shutdown(wait=True)

    # the lookup that waited started after its request stopped waiting, so it never reached TMDB
    assert len(looked_up) == 1
    assert slots.acquire(blocking=False)
    assert slots.acquire(blocking=False)
    keys = [f"movie-directors:{tmdb_id}" for tmdb_id in (99001, 99002, 99003, 99004)]
    assert cache.get_many(keys) == {}


def test_a_lookup_whose_worker_failed_to_start_never_reaches_tmdb_later(
    api_client: Client, tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    tmdb.add(film(99001))
    lookups = ThreadPoolExecutor(max_workers=1)
    slots = BoundedSemaphore(1)
    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.05, director_lookups=lookups, director_lookup_slots=slots
        ),
    )
    looked_up: list[str] = []

    def respond(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        looked_up.append(endpoint)
        return tmdb.credits.get(endpoint)

    def refuse() -> None:
        raise RuntimeError("can't start new thread")

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    # the pool queues a lookup before starting a worker for it, so a refused start leaves it queued
    monkeypatch.setattr(lookups, "_adjust_thread_count", refuse)
    try:
        response = api_client.get(URL, {"query": "film"})

        assert response.status_code == 200
        assert response.json()[0]["directors"] == []
        # once workers start again, the queued lookup runs ahead of the next task
        monkeypatch.delattr(lookups, "_adjust_thread_count")
        lookups.submit(lambda: None).result(timeout=2)
    finally:
        lookups.shutdown(wait=True)

    assert looked_up == []
    assert slots.acquire(blocking=False)


def test_services_share_one_pool_of_lookup_workers_by_default(
    tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    submitted: list[int] = []
    submit = DIRECTOR_LOOKUPS.submit

    def record(
        lookup: Callable[[int, Event], list[str] | None], movie_id: int, stopped: Event
    ) -> Future[list[str] | None]:
        submitted.append(movie_id)
        return submit(lookup, movie_id, stopped)

    monkeypatch.setattr(DIRECTOR_LOOKUPS, "submit", record)
    tmdb.add(film(99001))
    MovieSuggestionService().suggest_movies("film")
    tmdb.add(film(99002))
    MovieSuggestionService().suggest_movies("another film")

    assert submitted == [99001, 99002]
    # each lookup gave its process-wide slot back
    assert all(DIRECTOR_LOOKUP_SLOTS.acquire(blocking=False) for _ in range(8))
    for _ in range(8):
        DIRECTOR_LOOKUP_SLOTS.release()


def test_old_suggestion_row_gets_directors_without_searching_again(
    api_client: Client, tmdb: SearchPages
) -> None:
    row = {"tmdb_id": 99001, "title": "Alien", "year": 1979, "poster_path": "/alien.jpg"}
    cache.set(suggestion_key("alien"), [row])
    tmdb.credits.credits[99001] = credits({"id": 6, "name": "Ridley Scott", "job": "Director"})

    response = api_client.get(URL, {"query": "alien"})

    assert response.status_code == 200
    assert response.json() == [{**row, "directors": ["Ridley Scott"]}]
    assert tmdb.requests == []


def test_signed_out_receives_first_eight_films_in_tmdb_order(
    api_client: Client, tmdb: SearchPages
) -> None:
    catalog = [
        (99009, 1998, 6.0),
        (99008, 2001, 8.5),
        (99007, 1987, 7.3),
        (99006, 2011, 5.0),
        (99005, 2016, 7.4),
        (99004, 1974, 9.6),
        (99003, 1993, 6.0),
        (99002, 2023, 6.7),
        (99001, 2005, 9.1),
    ]
    films = [
        create_tmdb_movie(tmdb_id, f"Film {tmdb_id}", f"{year}-08-02", rating, vote_count=50)
        for tmdb_id, year, rating in catalog
    ]
    tmdb.add(
        films[0],
        film(99000, "Original Soundtrack for a Film"),
        films[0].model_copy(update={"title": "An alternate title"}),
        *films[1:],
    )

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    suggestions = response.json()
    assert suggestions == [
        {
            "tmdb_id": tmdb_id,
            "title": f"Film {tmdb_id}",
            "year": year,
            "poster_path": f"/poster_{tmdb_id}.jpg",
            "directors": [],
        }
        for tmdb_id, year, _ in catalog[:8]
    ]
    assert sorted(tmdb.credits.requested_ids) == sorted(tmdb_id for tmdb_id, _, _ in catalog[:8])
    assert all(type(item["tmdb_id"]) is int and type(item["year"]) is int for item in suggestions)


def test_short_first_page_is_filtered_without_fetching_another(
    api_client: Client, tmdb: SearchPages
) -> None:
    unvoted = create_tmdb_movie(99001, "A film with no votes", "2001-08-02", 0.0, vote_count=0)
    BlacklistedMovie.objects.create(tmdb_id=99002, reason="Excluded from the catalog")
    tmdb.add(
        unvoted,
        film(99002),
        film(99003, "Original Soundtrack for a Film"),
        film(99004).model_copy(update={"poster_path": None}),
        film(99005).model_copy(update={"release_date": ""}),
        film(99001, "A duplicate title"),
        film(99006, "Another film"),
        film(99006, "Another title"),
        *(film(tmdb_id) for tmdb_id in range(99008, 99013)),
        total_pages=2,
    )
    tmdb.add(film(99007), page=2, total_pages=2)

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert [(item["tmdb_id"], item["title"]) for item in response.json()] == [
        (99001, "A film with no votes"),
        (99006, "Another film"),
        *((tmdb_id, "A film") for tmdb_id in range(99008, 99013)),
    ]
    assert [page for _, page, _ in tmdb.requests] == [1]


def test_request_creates_no_session(api_client: Client, tmdb: SearchPages) -> None:
    tmdb.add(film(99001), total_pages=2)
    tmdb.add(film(99007), page=2, total_pages=2)
    before = Session.objects.count()

    response = api_client.get(URL, {"query": "film"}, HTTP_X_PAGINATION_CONTEXT="catalog")

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert (Session.objects.count(), settings.SESSION_COOKIE_NAME in response.cookies) == (
        before,
        False,
    )


def test_suggestions_leave_existing_catalog_session_alone(
    api_client: Client, tmdb: SearchPages
) -> None:
    first_page = [film(tmdb_id) for tmdb_id in range(99100, 99120)]
    later_film = film(99200)
    tmdb.add(*first_page, total_pages=2)
    tmdb.add(first_page[0], later_film, page=2, total_pages=2)
    headers = {"X-Pagination-Context": "catalog"}
    search_url = "/api/movies/search"

    first = api_client.get(search_url, {"query": "film", "page": 1}, headers=headers)
    assert first.status_code == 200
    assert [item["tmdb_id"] for item in first.json()["results"]] == list(range(99100, 99120))
    assert settings.SESSION_COOKIE_NAME in api_client.cookies

    # TMDB's first page can change between the search and the suggestions request.
    tmdb.add(first_page[0], later_film, total_pages=2)
    suggestions = api_client.get(URL, {"query": "film"}, headers=headers)
    assert suggestions.status_code == 200
    assert [item["tmdb_id"] for item in suggestions.json()] == [99100, 99200]

    second = api_client.get(
        search_url,
        {"query": "film", "page": 2, "tmdb_page_start": first.json()["next_tmdb_page_start"]},
        headers=headers,
    )

    assert second.status_code == 200
    assert [item["tmdb_id"] for item in second.json()["results"]] == [99200]


def test_search_uses_normalized_text_and_search_parameters(
    api_client: Client, tmdb: SearchPages
) -> None:
    response = api_client.get(URL, {"query": "  tHe   IrOn  "})

    assert response.status_code == 200
    assert tmdb.requests == [("the iron", 1, {"include_adult": False, "language": "en-US"})]


@pytest.mark.parametrize("query", ["   ", "  A  ", "  🎬  "])
def test_under_two_normalized_characters_skips_tmdb(
    api_client: Client, tmdb: SearchPages, query: str
) -> None:
    tmdb.add(film(99001))

    response = api_client.get(URL, {"query": query})

    assert response.status_code == 200
    assert tmdb.requests == []
    assert response.json() == []


@pytest.mark.usefixtures("tmdb")
def test_missing_query_names_query_in_validation_response(api_client: Client) -> None:
    response = api_client.get(URL)

    assert response.status_code == 422
    assert response.json() == {"detail": "query: Field required", "code": "validation_error"}


def assert_failure_left_nothing_cached(api_client: Client, tmdb: SearchPages, query: str) -> None:
    """Check that no entry is left for the text and the next request asks TMDB again."""
    assert not cache.has_key(suggestion_key(query))
    requests_before = len(tmdb.requests)
    tmdb.add(film(99001))

    retry = api_client.get(URL, {"query": query})

    assert retry.status_code == 200
    assert [movie["tmdb_id"] for movie in retry.json()] == [99001]
    assert len(tmdb.requests) == requests_before + 1


@pytest.mark.parametrize(
    ("tmdb_status", "status", "detail"),
    [
        (400, 400, "Invalid request"),
        (422, 400, "Invalid request"),
        (429, 503, "External API is busy, please try again later"),
        (504, 504, "External API timed out"),
        (401, 502, "External API error"),
        (500, 502, "External API error"),
    ],
)
def test_tmdb_rejection_returns_a_fixed_error_and_caches_nothing(
    api_client: Client, tmdb: SearchPages, tmdb_status: int, status: int, detail: str
) -> None:
    tmdb.pages[1] = ApiResponse(status_code=tmdb_status, error_message=UPSTREAM_MESSAGE)

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == status
    assert response.json() == {"detail": detail}
    assert len(tmdb.requests) == 1
    assert_failure_left_nothing_cached(api_client, tmdb, "film")


class StallingBody:
    """Return the start of a response before raising urllib3's body read timeout."""

    def stream(self, _chunk_size: int, *, decode_content: bool) -> Iterator[bytes]:
        yield b'{"page":'
        raise ReadTimeoutError(HTTPConnectionPool("api.themoviedb.org"), "", UPSTREAM_MESSAGE)


@pytest.fixture
def broken_transport(monkeypatch: pytest.MonkeyPatch) -> Callable[[str], list[object]]:
    def install(phase: str) -> list[object]:
        timeouts: list[object] = []

        def send(
            _adapter: HTTPAdapter, request: requests.PreparedRequest, **options: object
        ) -> requests.Response:
            assert request.url is not None
            assert urlsplit(request.url).path == "/3/search/movie"
            timeouts.append(options["timeout"])
            if phase == "connect":
                raise requests.ConnectTimeout(f"{UPSTREAM_MESSAGE}: {request.url}")
            if phase == "headers":
                raise requests.ReadTimeout(f"{UPSTREAM_MESSAGE}: {request.url}")
            response = requests.Response()
            response.status_code = 200
            response.raw = StallingBody()
            response.url = request.url
            return response

        monkeypatch.setattr(HTTPAdapter, "send", send)
        return timeouts

    return install


@pytest.mark.parametrize(
    ("phase", "status", "detail"),
    [
        ("connect", 504, "External API timed out"),
        ("headers", 504, "External API timed out"),
        ("body", 502, "External API error"),
    ],
)
def test_transport_timeout_status_depends_on_when_it_stalls_and_caches_nothing(
    api_client: Client,
    broken_transport: Callable[[str], list[object]],
    request: pytest.FixtureRequest,
    phase: str,
    status: int,
    detail: str,
) -> None:
    timeouts = broken_transport(phase)

    response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == status
    assert response.json() == {"detail": detail}
    assert len(timeouts) == 1
    # The client's search is replaced only now, so the failed request went through the transport.
    tmdb = cast("SearchPages", request.getfixturevalue("tmdb"))
    assert_failure_left_nothing_cached(api_client, tmdb, TYPED_TEXT)


def test_tmdb_request_has_three_second_timeout(
    api_client: Client, broken_transport: Callable[[str], list[object]]
) -> None:
    timeouts = broken_transport("headers")

    api_client.get(URL, {"query": TYPED_TEXT})

    assert timeouts == [3]


def test_tmdb_failure_log_omits_typed_text(
    api_client: Client,
    broken_transport: Callable[[str], list[object]],
    caplog: pytest.LogCaptureFixture,
    production_formatter: logging.Formatter,
) -> None:
    broken_transport("headers")

    with caplog.at_level(logging.INFO, logger="cinexplorer.tmdb"):
        response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == 504
    assert any(
        record.name == "cinexplorer.tmdb" and record.levelno == logging.ERROR
        for record in caplog.records
    )
    for record in caplog.records:
        assert TYPED_TEXT not in production_formatter.format(record)


def suggestion_key(normalized_query: str) -> str:
    return f"movie-suggestions:{hashlib.sha256(normalized_query.encode()).hexdigest()}"


@pytest.fixture
def redis_client() -> Iterator[Redis]:
    location = str(settings.CACHES["default"]["LOCATION"])
    with Redis.from_url(location, decode_responses=True) as connection:  # pyright: ignore[reportUnknownMemberType]
        yield connection


@pytest.fixture
def unreachable_redis() -> Iterator[str]:
    config = deepcopy(settings.CACHES)
    address = f"127.0.0.1:{closed_local_port()}"
    config["default"]["LOCATION"] = f"redis://{address}/0"
    with override_settings(CACHES=config):
        yield address


def suggestion_cache_errors(caplog: pytest.LogCaptureFixture) -> list[logging.LogRecord]:
    return [
        record
        for record in caplog.records
        if record.levelno == logging.ERROR
        and record.getMessage().startswith("Movie suggestions cache ")
    ]


def test_cache_reuses_suggestions_across_casing_and_spacing(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.add(film(99001))

    first = api_client.get(URL, {"query": "  ThE   iRon "})
    repeat = api_client.get(URL, {"query": "the iron"})

    assert first.status_code == repeat.status_code == 200
    assert repeat.json() == first.json()
    assert len(tmdb.requests) == 1


@pytest.mark.parametrize("auth", ["bearer", "session"])
def test_signed_in_visitor_gets_films_that_a_signed_out_visitor_then_reuses(
    auth: str, user: User, tmdb: SearchPages
) -> None:
    tmdb.add(film(99001, "The Iron Giant"), film(99002, "Iron Man"))
    signed_in = Client()
    # The installed auth stubs omit the project model's inheritance.
    account = cast(AbstractBaseUser, user)
    if auth == "bearer":
        signed_in.defaults["HTTP_AUTHORIZATION"] = f"Bearer {AccessToken.for_user(account)}"
    else:
        signed_in.force_login(account)

    first = signed_in.get(URL, {"query": "  ThE   iRon "})
    repeat = Client().get(URL, {"query": "the iron"})

    assert first.status_code == repeat.status_code == 200
    assert [movie["tmdb_id"] for movie in first.json()] == [99001, 99002]
    assert repeat.json() == first.json()
    assert len(tmdb.requests) == 1


def test_cache_keeps_separate_answers_for_titles_with_the_same_first_word(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.add(film(99001, "The Iron Giant"))
    iron = api_client.get(URL, {"query": "the iron"})
    tmdb.add(film(99002, "The Lion King"))
    lion = api_client.get(URL, {"query": "the lion"})

    iron_again = api_client.get(URL, {"query": "the iron"})
    lion_again = api_client.get(URL, {"query": "the lion"})

    assert [response.status_code for response in (iron, lion, iron_again, lion_again)] == [200] * 4
    assert [item["tmdb_id"] for item in iron.json()] == [99001]
    assert [item["tmdb_id"] for item in lion.json()] == [99002]
    assert iron_again.json() == iron.json()
    assert lion_again.json() == lion.json()
    assert [query for query, _, _ in tmdb.requests] == ["the iron", "the lion"]


def test_cache_reuses_an_empty_list(api_client: Client, tmdb: SearchPages) -> None:
    first = api_client.get(URL, {"query": "film"})
    tmdb.add(film(99001))

    repeat = api_client.get(URL, {"query": "film"})

    assert first.status_code == repeat.status_code == 200
    assert len(tmdb.requests) == 1
    assert first.json() == repeat.json() == []


@pytest.mark.parametrize(
    "stale_value",
    [
        [{"tmdb_id": "99002", "title": "Stale entry", "year": 2001, "poster_path": "/old.jpg"}],
        [
            MovieSuggestionSchema(
                tmdb_id=99002, title="Stale entry", year=2001, poster_path="/old.jpg", directors=[]
            )
        ],
    ],
    ids=["string-id", "schema-instance"],
)
def test_cache_replaces_data_that_does_not_fit_the_schema(
    api_client: Client, tmdb: SearchPages, stale_value: list[object]
) -> None:
    key = suggestion_key("film")
    cache.set(key, stale_value)
    tmdb.add(film(99001))

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert cache.get(key) == [
        {"tmdb_id": 99001, "title": "A film", "year": 2001, "poster_path": "/poster_99001.jpg"}
    ]
    assert [movie["tmdb_id"] for movie in response.json()] == [99001]
    assert len(tmdb.requests) == 1


def test_cached_films_are_filtered_against_the_current_blacklist(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.add(film(99001), film(99002))
    first = api_client.get(URL, {"query": "film"})
    assert first.status_code == 200
    assert [movie["tmdb_id"] for movie in first.json()] == [99001, 99002]
    BlacklistedMovie.objects.create(tmdb_id=99001, reason="Excluded from the catalog")
    cache.delete(BLACKLIST_CACHE_KEY)

    repeat = api_client.get(URL, {"query": "film"})

    assert repeat.status_code == 200
    assert [movie["tmdb_id"] for movie in repeat.json()] == [99002]
    assert len(tmdb.requests) == 1


def test_short_query_skips_cache_but_longer_query_logs_failed_read(
    api_client: Client,
    tmdb: SearchPages,
    caplog: pytest.LogCaptureFixture,
    production_formatter: logging.Formatter,
    unreachable_redis: str,
) -> None:
    with caplog.at_level(logging.INFO), caplog.at_level(logging.INFO, "cinexplorer.tmdb"):
        short = api_client.get(URL, {"query": "  A  "})
        assert short.status_code == 200
        assert short.json() == []
        # Only the limit's counter may reach Redis for a text this short.
        assert [
            record.getMessage()
            for record in caplog.records
            if record.levelno >= logging.ERROR and record.name != "apps.core.throttles"
        ] == []

        longer = api_client.get(URL, {"query": TYPED_TEXT})

    assert longer.status_code == 200
    records = suggestion_cache_errors(caplog)
    assert any("read" in record.getMessage() for record in records)
    assert all(record.exc_info is None for record in records)
    for record in caplog.records:
        rendered = production_formatter.format(record)
        assert TYPED_TEXT not in rendered
        assert unreachable_redis not in rendered


def test_cache_expires_in_an_hour_from_the_initial_write(
    api_client: Client, tmdb: SearchPages, redis_client: Redis
) -> None:
    tmdb.add(film(99001))
    first = api_client.get(URL, {"query": TYPED_TEXT})
    assert first.status_code == 200
    key = cache.make_key(suggestion_key(TYPED_TEXT))
    initial_ttl = redis_client.ttl(key)
    assert isinstance(initial_ttl, int)
    assert 3595 <= initial_ttl <= 3600
    assert redis_client.expire(key, 30)

    repeat = api_client.get(URL, {"query": TYPED_TEXT})

    assert repeat.status_code == 200
    ttl = redis_client.ttl(key)
    assert isinstance(ttl, int)
    assert 25 <= ttl <= 30


def test_cache_keys_only_identify_text_by_hash(
    api_client: Client, tmdb: SearchPages, redis_client: Redis
) -> None:
    response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == 200
    # The Redis fixture's decoded connection yields text keys.
    keys = set(
        cast(
            "Iterator[str]",
            redis_client.scan_iter(match=f"{cache.make_key('')}*"),  # pyright: ignore[reportUnknownMemberType]
        )
    )
    assert all(TYPED_TEXT not in key for key in keys)
    assert cache.make_key(suggestion_key(TYPED_TEXT)) in keys


def test_cache_stores_a_list_of_plain_movie_dictionaries(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.add(film(99001))
    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    stored = cache.get(suggestion_key("film"))
    assert type(stored) is list
    [entry] = cast("list[object]", stored)
    assert type(entry) is dict
    movie = cast("dict[str, object]", entry)
    assert {**movie, "directors": []} == response.json()[0]
    assert "directors" not in movie
    assert type(movie["tmdb_id"]) is int
    assert type(movie["year"]) is int
    assert type(movie["title"]) is str
    assert type(movie["poster_path"]) is str


@pytest.mark.parametrize(
    "page",
    [
        {"page": 1, "total_pages": 1, "total_results": 1, "results": "wrong shape"},
        ["not", "a", "page"],
    ],
    ids=["invalid-page", "not-an-object"],
)
def test_refused_tmdb_page_returns_502_and_caches_nothing(
    api_client: Client, tmdb: SearchPages, page: dict[str, object] | list[object]
) -> None:
    tmdb.pages[1] = ApiResponse(status_code=200, data=page)

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 502
    assert len(tmdb.requests) == 1
    assert_failure_left_nothing_cached(api_client, tmdb, "film")


def test_valid_page_without_results_is_an_empty_list(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.pages[1] = ApiResponse(
        status_code=200, data={"page": 1, "total_pages": 1, "total_results": 0}
    )

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert response.json() == []


def test_unreachable_cache_returns_tmdb_films_and_logs_error_types(
    api_client: Client,
    tmdb: SearchPages,
    caplog: pytest.LogCaptureFixture,
    monkeypatch: pytest.MonkeyPatch,
    production_formatter: logging.Formatter,
    unreachable_redis: str,
) -> None:
    tmdb.add(film(99001))
    redis_key = cache.make_key(suggestion_key(TYPED_TEXT))
    get_value = Redis.get

    def refuse_suggestion_read(client: Redis, name: KeyT) -> object:
        if name == redis_key:
            raise RedisConnectionError(REDIS_READ_MESSAGE)
        return get_value(client, name)

    monkeypatch.setattr(Redis, "get", refuse_suggestion_read)

    with caplog.at_level(logging.INFO), caplog.at_level(logging.INFO, "cinexplorer.tmdb"):
        response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == 200
    assert [movie["tmdb_id"] for movie in response.json()] == [99001]
    assert len(tmdb.requests) == 1
    records = suggestion_cache_errors(caplog)
    assert [getattr(record, "error_type", None) for record in records] == [
        "ConnectionError",
        "ConnectionError",
    ]
    assert all(record.exc_info is None for record in records)
    for record in caplog.records:
        rendered = production_formatter.format(record)
        assert TYPED_TEXT not in rendered
        assert REDIS_READ_MESSAGE not in rendered
        assert unreachable_redis not in rendered


def test_cache_write_failure_returns_films_without_another_tmdb_request(
    api_client: Client,
    tmdb: SearchPages,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    production_formatter: logging.Formatter,
) -> None:
    tmdb.add(film(99001))
    redis_key = cache.make_key(suggestion_key(TYPED_TEXT))
    set_value = Redis.set

    def refuse_suggestion_write(
        client: Redis, name: KeyT, value: EncodableT, *, ex: int | None = None
    ) -> object:
        if name == redis_key:
            raise RedisConnectionError(TYPED_TEXT)
        return set_value(client, name, value, ex=ex)

    monkeypatch.setattr(Redis, "set", refuse_suggestion_write)

    with caplog.at_level(logging.INFO), caplog.at_level(logging.INFO, "cinexplorer.tmdb"):
        response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == 200
    assert [movie["tmdb_id"] for movie in response.json()] == [99001]
    assert len(tmdb.requests) == 1
    records = suggestion_cache_errors(caplog)
    assert [getattr(record, "error_type", None) for record in records] == ["ConnectionError"]
    assert "write" in records[0].getMessage()
    assert records[0].exc_info is None
    location = urlsplit(str(settings.CACHES["default"]["LOCATION"]))
    redis_address = f"{location.hostname}:{location.port or 6379}"
    for record in caplog.records:
        rendered = production_formatter.format(record)
        assert TYPED_TEXT not in rendered
        assert redis_address not in rendered
