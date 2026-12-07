"""exercise the directors film suggestions carry: TMDB credits, their cache and their lookups"""

from __future__ import annotations

import io
import logging
from threading import BoundedSemaphore, Event, Lock, Thread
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
    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.5, director_lookup_slots=BoundedSemaphore(2)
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


def test_lookups_never_run_past_the_slots_and_none_wait_for_one(
    api_client: Client, tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    tmdb.add(film(99001), film(99002), film(99003))
    slots = BoundedSemaphore(2)
    started: list[Thread] = []

    def start(thread: Thread) -> None:
        started.append(thread)
        thread.start()

    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.5, director_lookup_slots=slots, start_lookup_thread=start
        ),
    )
    release = Event()
    counting = Lock()
    running = most_running = 0
    looked_up: list[str] = []

    def respond(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        nonlocal running, most_running
        with counting:
            running += 1
            most_running = max(most_running, running)
            looked_up.append(endpoint)
        try:
            # every lookup holds its thread and slot until the test releases them
            release.wait(timeout=2)
            return tmdb.credits.get(endpoint)
        finally:
            with counting:
                running -= 1

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    try:
        first = api_client.get(URL, {"query": "film"})
        tmdb.add(film(99004))
        second = api_client.get(URL, {"query": "another film"})

        assert first.status_code == second.status_code == 200
        assert [row["directors"] for row in first.json()] == [[], [], []]
        assert second.json()[0]["directors"] == []
        # the third film and the second request's film found both slots taken, so no thread
        # started for them and nothing waits to run
        assert len(started) == 2
        assert len(looked_up) == 2
        assert most_running == 2
    finally:
        release.set()
        for thread in started:
            thread.join(timeout=2)

    assert slots.acquire(blocking=False)
    assert slots.acquire(blocking=False)
    keys = [f"movie-directors:{tmdb_id}" for tmdb_id in (99001, 99002, 99003, 99004)]
    assert cache.get_many(keys) == {}


def test_a_refused_thread_start_skips_its_films_and_the_next_request_tries_again(
    api_client: Client, tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    slots = BoundedSemaphore(2)
    refusing = True
    started: list[Thread] = []

    def start(thread: Thread) -> None:
        if refusing and started:
            raise RuntimeError("can't start new thread")
        started.append(thread)
        thread.start()

    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.5, director_lookup_slots=slots, start_lookup_thread=start
        ),
    )
    held, release = Event(), Event()
    looked_up: list[str] = []

    def respond(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        looked_up.append(endpoint)
        if not held.is_set():
            held.set()
            release.wait(timeout=2)
        return tmdb.credits.get(endpoint)

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    try:
        # the first film's thread starts and is held; every start after it is refused, more times
        # than there are slots, while that request still waits
        tmdb.add(film(99001), film(99002))
        first = api_client.get(URL, {"query": "film"})
        for tmdb_id in (99003, 99004, 99005):
            tmdb.add(film(tmdb_id))
            refused = api_client.get(URL, {"query": f"film {tmdb_id}"})
            assert refused.json()[0]["directors"] == []
        release.set()
        started[0].join(timeout=2)

        refusing = False
        tmdb.add(film(99006))
        tmdb.credits.credits[99006] = credits({"id": 6, "name": "Ridley Scott", "job": "Director"})
        recovered = api_client.get(URL, {"query": "film 99006"})
    finally:
        release.set()
        for thread in started:
            thread.join(timeout=2)

    assert first.status_code == recovered.status_code == 200
    assert [row["directors"] for row in first.json()] == [[], []]
    assert recovered.json()[0]["directors"] == ["Ridley Scott"]
    # a refused start left nothing to run, so only the held film and the last one reached TMDB
    assert len(looked_up) == 2
    assert looked_up[1] == "movie/99006/credits"
    assert slots.acquire(blocking=False)
    assert slots.acquire(blocking=False)


def test_a_lookup_whose_thread_runs_after_its_request_answered_never_reaches_tmdb(
    api_client: Client, tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    tmdb.add(film(99001))
    slots = BoundedSemaphore(1)
    gate = Event()
    runners: list[Thread] = []

    def start_late(thread: Thread) -> None:
        # the lookup's thread counts as started but reaches its lookup only once the gate opens
        def run_after_gate() -> None:
            gate.wait(timeout=2)
            thread.run()

        runner = Thread(target=run_after_gate)
        runners.append(runner)
        runner.start()

    monkeypatch.setattr(
        movie_api,
        "_movie_suggestion_service",
        MovieSuggestionService(
            director_lookup_budget=0.05,
            director_lookup_slots=slots,
            start_lookup_thread=start_late,
        ),
    )
    looked_up: list[str] = []

    def respond(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        looked_up.append(endpoint)
        return tmdb.credits.get(endpoint)

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    try:
        response = api_client.get(URL, {"query": "film"})

        assert response.status_code == 200
        assert response.json()[0]["directors"] == []
    finally:
        gate.set()
        for runner in runners:
            runner.join(timeout=2)

    assert len(runners) == 1
    assert looked_up == []
    assert slots.acquire(blocking=False)


def test_services_share_the_process_lookup_slots_by_default(
    tmdb: SearchPages, monkeypatch: pytest.MonkeyPatch
) -> None:
    acquired: list[bool] = []
    acquire = DIRECTOR_LOOKUP_SLOTS.acquire

    def record(*, blocking: bool = True) -> bool:
        taken = acquire(blocking=blocking)
        acquired.append(taken)
        return taken

    monkeypatch.setattr(DIRECTOR_LOOKUP_SLOTS, "acquire", record)
    tmdb.add(film(99001))
    MovieSuggestionService().suggest_movies("film")
    tmdb.add(film(99002))
    MovieSuggestionService().suggest_movies("another film")

    assert acquired == [True, True]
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
