"""Exercise the public film suggestions endpoint through Django and TMDB's client."""

from __future__ import annotations

import hashlib
import logging
from collections.abc import Callable, Iterator
from copy import deepcopy
from typing import cast
from urllib.parse import urlsplit
from uuid import uuid4

import pytest
import requests
from django.conf import settings
from django.contrib.sessions.models import Session
from django.core.cache import cache
from django.test import Client, override_settings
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
from apps.movie.models import BlacklistedMovie
from apps.movie.services.data_quality.filters import BLACKLIST_CACHE_KEY
from apps.movie.tests.tmdb_test_builders import (
    create_paginated_tmdb_response,
    create_tmdb_movie,
)

pytestmark = pytest.mark.django_db

URL = "/api/movies/suggestions"
TYPED_TEXT = "indistinctive-title-fragment"
UPSTREAM_MESSAGE = "Private TMDB diagnostics"


class SearchPages:
    """Supply a TMDB response per page and capture the requests made to the client."""

    def __init__(self) -> None:
        self.pages: dict[int, ApiResponse] = {}
        self.requests: list[tuple[str, int, dict[str, object]]] = []

    def add(self, *movies: TMDBMovieBase, page: int = 1, total_pages: int = 1) -> None:
        payload = create_paginated_tmdb_response(
            list(movies), page=page, total_pages=total_pages
        ).model_dump(mode="json")
        self.pages[page] = ApiResponse(status_code=200, data=payload)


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

    monkeypatch.setattr(TMDBApiClient, "search_movies", respond)
    return search


def film(tmdb_id: int, title: str = "A film", *, votes: int = 50) -> TMDBMovieBase:
    return create_tmdb_movie(tmdb_id, title, "2001-08-02", 7.5, vote_count=votes)


def test_signed_out_receives_first_eight_films_in_tmdb_order(
    api_client: Client, tmdb: SearchPages
) -> None:
    ids = [99009, 99008, 99007, 99006, 99005, 99004, 99003, 99002, 99001, 99000]
    tmdb.add(*(film(tmdb_id, f"Film {tmdb_id}") for tmdb_id in ids))

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    suggestions = response.json()
    assert suggestions == [
        {
            "tmdb_id": tmdb_id,
            "title": f"Film {tmdb_id}",
            "year": 2001,
            "poster_path": f"/poster_{tmdb_id}.jpg",
        }
        for tmdb_id in ids[:8]
    ]
    assert all(type(item["tmdb_id"]) is int and type(item["year"]) is int for item in suggestions)


def test_short_first_page_is_filtered_without_fetching_another(
    api_client: Client, tmdb: SearchPages
) -> None:
    unvoted = film(99001, "A film with no votes", votes=0)
    BlacklistedMovie.objects.create(tmdb_id=99002, reason="Excluded from the catalog")
    tmdb.add(
        unvoted,
        film(99002),
        film(99003, "Original Soundtrack for a Film"),
        film(99004).model_copy(update={"poster_path": None}),
        film(99005).model_copy(update={"release_date": ""}),
        film(99001, "A duplicate title"),
        film(99006, "Another film"),
        total_pages=2,
    )
    tmdb.add(film(99007), page=2, total_pages=2)

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert [(item["tmdb_id"], item["title"]) for item in response.json()] == [
        (99001, "A film with no votes"),
        (99006, "Another film"),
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
def test_tmdb_rejection_returns_a_fixed_error(
    api_client: Client, tmdb: SearchPages, tmdb_status: int, status: int, detail: str
) -> None:
    tmdb.pages[1] = ApiResponse(status_code=tmdb_status, error_message=UPSTREAM_MESSAGE)

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == status
    assert response.json() == {"detail": detail}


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
def test_transport_timeout_status_depends_on_when_it_stalls(
    api_client: Client,
    broken_transport: Callable[[str], list[object]],
    phase: str,
    status: int,
    detail: str,
) -> None:
    broken_transport(phase)

    response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == status
    assert response.json() == {"detail": detail}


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
) -> None:
    broken_transport("headers")

    with caplog.at_level(logging.ERROR, logger="cinexplorer.tmdb"):
        api_client.get(URL, {"query": TYPED_TEXT})

    errors = [
        record
        for record in caplog.records
        if record.name == "cinexplorer.tmdb" and record.levelno == logging.ERROR
    ]
    assert errors
    assert all(TYPED_TEXT not in repr(vars(record)) for record in errors)


def suggestion_key(normalized_query: str) -> str:
    return f"movie-suggestions:{hashlib.sha256(normalized_query.encode()).hexdigest()}"


@pytest.fixture
def redis_client() -> Iterator[Redis]:
    location = str(settings.CACHES["default"]["LOCATION"])
    with Redis.from_url(location, decode_responses=True) as connection:  # pyright: ignore[reportUnknownMemberType]
        yield connection


@pytest.fixture
def unreachable_redis() -> Iterator[None]:
    config = deepcopy(settings.CACHES)
    config["default"]["LOCATION"] = f"redis://127.0.0.1:{closed_local_port()}/0"
    with override_settings(CACHES=config):
        yield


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


def test_cache_reuses_an_empty_list(api_client: Client, tmdb: SearchPages) -> None:
    first = api_client.get(URL, {"query": "film"})
    tmdb.add(film(99001))

    repeat = api_client.get(URL, {"query": "film"})

    assert first.status_code == repeat.status_code == 200
    assert len(tmdb.requests) == 1
    assert first.json() == repeat.json() == []


def test_cache_replaces_data_that_does_not_fit_the_schema(
    api_client: Client, tmdb: SearchPages
) -> None:
    key = suggestion_key("film")
    cache.set(
        key,
        [{"tmdb_id": "99002", "title": "Stale entry", "year": 2001, "poster_path": "/old.jpg"}],
    )
    tmdb.add(film(99001))

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert cache.get(key) == response.json()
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


@pytest.mark.usefixtures("unreachable_redis")
def test_short_query_skips_cache_but_longer_query_logs_failed_read(
    api_client: Client, tmdb: SearchPages, caplog: pytest.LogCaptureFixture
) -> None:
    short = api_client.get(URL, {"query": "  A  "})
    assert short.status_code == 200
    assert short.json() == []
    assert suggestion_cache_errors(caplog) == []

    longer = api_client.get(URL, {"query": "film"})

    assert longer.status_code == 200
    assert any("read" in record.getMessage() for record in suggestion_cache_errors(caplog))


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
    assert 0 < ttl <= 30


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
    assert movie == response.json()[0]
    assert type(movie["tmdb_id"]) is int
    assert type(movie["year"]) is int
    assert type(movie["title"]) is str
    assert type(movie["poster_path"]) is str


@pytest.mark.parametrize("malformed_page", [False, True], ids=["tmdb-error", "malformed-page"])
def test_upstream_failure_does_not_fill_cache(
    api_client: Client, tmdb: SearchPages, malformed_page: bool
) -> None:
    tmdb.pages[1] = (
        ApiResponse(
            status_code=200,
            data={"page": 1, "total_pages": 1, "total_results": 1, "results": "wrong shape"},
        )
        if malformed_page
        else ApiResponse(status_code=500, error_message=UPSTREAM_MESSAGE)
    )
    failed = api_client.get(URL, {"query": "film"})
    assert failed.status_code == 502
    assert cache.get(suggestion_key("film")) is None
    tmdb.add(film(99001))

    retry = api_client.get(URL, {"query": "film"})

    assert retry.status_code == 200
    assert [movie["tmdb_id"] for movie in retry.json()] == [99001]
    assert len(tmdb.requests) == 2


def test_valid_page_without_results_is_an_empty_list(
    api_client: Client, tmdb: SearchPages
) -> None:
    tmdb.pages[1] = ApiResponse(
        status_code=200, data={"page": 1, "total_pages": 1, "total_results": 0}
    )

    response = api_client.get(URL, {"query": "film"})

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.usefixtures("unreachable_redis")
def test_unreachable_cache_returns_tmdb_films_and_logs_error_types(
    api_client: Client, tmdb: SearchPages, caplog: pytest.LogCaptureFixture
) -> None:
    tmdb.add(film(99001))

    response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == 200
    assert [movie["tmdb_id"] for movie in response.json()] == [99001]
    assert len(tmdb.requests) == 1
    records = suggestion_cache_errors(caplog)
    assert [getattr(record, "error_type", None) for record in records] == [
        "ConnectionError",
        "ConnectionError",
    ]
    assert all(TYPED_TEXT not in repr(vars(record)) for record in records)
    assert all(record.exc_info is None for record in records)


def test_cache_write_failure_returns_films_without_another_tmdb_request(
    api_client: Client,
    tmdb: SearchPages,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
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

    response = api_client.get(URL, {"query": TYPED_TEXT})

    assert response.status_code == 200
    assert [movie["tmdb_id"] for movie in response.json()] == [99001]
    assert len(tmdb.requests) == 1
    records = suggestion_cache_errors(caplog)
    assert [getattr(record, "error_type", None) for record in records] == ["ConnectionError"]
    assert "write" in records[0].getMessage()
    assert TYPED_TEXT not in repr(vars(records[0]))
    assert records[0].exc_info is None
