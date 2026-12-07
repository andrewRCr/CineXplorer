"""exercise the directors film suggestions carry: TMDB credits, their cache and their lookups"""

from __future__ import annotations

import io
import logging
from collections.abc import Callable
from concurrent.futures import Future, ThreadPoolExecutor
from threading import BoundedSemaphore, Event, Lock
from urllib.parse import urlsplit

import pytest
import requests
from django.core.cache import cache
from django.test import Client
from requests.adapters import HTTPAdapter

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.movie import api as movie_api
from apps.movie.services.movie_suggestion_service import (
    DIRECTOR_LOOKUP_SLOTS,
    DIRECTOR_LOOKUPS,
    MovieSuggestionService,
)
from apps.movie.tests.integration.api.suggestion_stand_ins import (
    UPSTREAM_MESSAGE,
    URL,
    SearchPages,
    credits,
    film,
    suggestion_key,
)

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("isolated_cache")]

# the client's own read, kept before any test replaces it
TMDB_GET = TMDBApiClient.get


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
    # the TMDB client also logs its own record for each failed call; the service adds one summary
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
        lookup: Callable[[int, Event, object], list[str] | None],
        movie_id: int,
        stopped: Event,
        slot: object,
    ) -> Future[list[str] | None]:
        nonlocal outstanding, most_outstanding
        with counting:
            outstanding += 1
            most_outstanding = max(most_outstanding, outstanding)
            submitted.append(movie_id)
        future = submit(lookup, movie_id, stopped, slot)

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


def test_lookups_resume_once_workers_start_again_and_refused_ones_never_reach_tmdb(
    api_client: Client, tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    lookups = ThreadPoolExecutor(max_workers=2)
    slots = BoundedSemaphore(2)
    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.5, director_lookups=lookups, director_lookup_slots=slots
        ),
    )
    looked_up: list[str] = []

    def respond(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        looked_up.append(endpoint)
        return tmdb.credits.get(endpoint)

    def refuse() -> None:
        raise RuntimeError("can't start new thread")

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    # the pool queues a lookup before starting a worker for it, so each refused start leaves one
    # queued; more refusals than slots, in a pool that has no worker yet
    monkeypatch.setattr(lookups, "_adjust_thread_count", refuse)
    try:
        for tmdb_id in (99001, 99002, 99003):
            tmdb.add(film(tmdb_id))
            refused = api_client.get(URL, {"query": f"film {tmdb_id}"})
            assert refused.status_code == 200
            assert refused.json()[0]["directors"] == []

        monkeypatch.delattr(lookups, "_adjust_thread_count")
        tmdb.add(film(99004))
        tmdb.credits.credits[99004] = credits({"id": 6, "name": "Ridley Scott", "job": "Director"})
        recovered = api_client.get(URL, {"query": "film 99004"})

        assert recovered.status_code == 200
        assert recovered.json()[0]["directors"] == ["Ridley Scott"]
    finally:
        lookups.shutdown(wait=True)

    # the refused lookups ran once a worker started, after their requests had stopped waiting
    assert looked_up == ["movie/99004/credits"]
    assert slots.acquire(blocking=False)
    assert slots.acquire(blocking=False)


def test_services_share_one_pool_of_lookup_workers_by_default(
    tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    submitted: list[int] = []
    submit = DIRECTOR_LOOKUPS.submit

    def record(
        lookup: Callable[[int, Event, object], list[str] | None],
        movie_id: int,
        stopped: Event,
        slot: object,
    ) -> Future[list[str] | None]:
        submitted.append(movie_id)
        return submit(lookup, movie_id, stopped, slot)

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
