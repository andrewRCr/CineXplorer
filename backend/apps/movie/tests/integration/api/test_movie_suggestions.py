"""Exercise the public film suggestions endpoint through Django and TMDB's client."""

from __future__ import annotations

import logging
from collections.abc import Callable, Iterator
from copy import deepcopy
from urllib.parse import urlsplit
from uuid import uuid4

import pytest
import requests
from django.conf import settings
from django.contrib.sessions.models import Session
from django.test import Client, override_settings
from requests.adapters import HTTPAdapter
from urllib3 import HTTPConnectionPool
from urllib3.exceptions import ReadTimeoutError

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tmdb_models.tmdb_responses import TMDBMovieBase
from apps.movie.models import BlacklistedMovie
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
