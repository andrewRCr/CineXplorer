"""exercise person read limits through the API and Redis"""

from __future__ import annotations

from datetime import timedelta
from typing import cast

import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client, override_settings
from django.urls import get_resolver
from freezegun import freeze_time

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tests.test_helpers import create_user
from apps.movie.tests.tmdb_test_builders import (
    create_paginated_tmdb_response,
    create_tmdb_movie,
    create_tmdb_movie_detail,
)

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("isolated_cache")]

URL = "/api/people/71001"
ADDRESS = "192.0.2.10"


@pytest.fixture
def tmdb_calls(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    calls: list[str] = []
    movie_detail = create_tmdb_movie_detail(81001, "The Glass Orchard", "2020-11-10", 7.5)
    detail: dict[str, object] = {
        **movie_detail.model_dump(mode="json"),
        "credits": {"cast": [], "crew": []},
    }
    movie = create_tmdb_movie(81001, "The Glass Orchard", "2026-11-10", 7.5)
    movie_list = create_paginated_tmdb_response([movie]).model_dump(mode="json")

    def respond(
        _client: TMDBApiClient, endpoint: str, params: dict[str, object] | None = None
    ) -> ApiResponse:
        calls.append(endpoint)
        if endpoint == "person/71001":
            return ApiResponse(
                status_code=200,
                data={
                    "id": 71001,
                    "name": "Ada Marlow",
                    "movie_credits": {"cast": [], "crew": []},
                },
            )
        if endpoint == "movie/81001":
            return ApiResponse(status_code=200, data=detail)
        assert endpoint in {"search/movie", "discover/movie"}
        return ApiResponse(status_code=200, data=movie_list)

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    return calls


def read_sixty_times(client: Client) -> None:
    for _ in range(60):
        assert client.get(URL).status_code == 200


@override_settings(TESTING=False)
def test_address_limit_refuses_before_tmdb_until_the_next_minute(tmdb_calls: list[str]) -> None:
    get_resolver().resolve(URL)
    client = Client(REMOTE_ADDR=ADDRESS)
    same_address = Client(REMOTE_ADDR=ADDRESS)
    other = Client(REMOTE_ADDR="192.0.2.11")
    with freeze_time("2026-11-10 12:00:43") as clock:
        read_sixty_times(client)
        refused = same_address.get(URL)

        assert refused.status_code == 429
        assert refused["Retry-After"] == "17"
        assert tmdb_calls == ["person/71001"] * 60
        assert other.get(URL).status_code == 200

        clock.tick(delta=timedelta(seconds=17))
        assert client.get(URL).status_code == 200
        assert tmdb_calls == ["person/71001"] * 62


@pytest.mark.usefixtures("tmdb_calls")
@override_settings(TESTING=False)
def test_accounts_at_one_address_have_separate_person_limits() -> None:
    get_resolver().resolve(URL)
    first = Client(REMOTE_ADDR=ADDRESS)
    second = Client(REMOTE_ADDR=ADDRESS)
    first.force_login(cast(AbstractBaseUser, create_user()))
    second.force_login(cast(AbstractBaseUser, create_user(username="other")))
    with freeze_time("2026-11-10 12:00:00"):
        read_sixty_times(first)

        assert first.get(URL, REMOTE_ADDR="192.0.2.11").status_code == 429
        assert second.get(URL).status_code == 200
        assert Client(REMOTE_ADDR=ADDRESS).get(URL).status_code == 200


@pytest.mark.usefixtures("tmdb_calls")
@override_settings(TESTING=False)
def test_person_limit_leaves_film_reads_available() -> None:
    get_resolver().resolve(URL)
    client = Client(REMOTE_ADDR=ADDRESS)
    with freeze_time("2026-11-10 12:00:00"):
        read_sixty_times(client)

        assert client.get(URL).status_code == 429
        assert client.get("/api/movies/81001").status_code == 200
        assert client.get("/api/movies/search", {"query": "The Glass Orchard"}).status_code == 200
        for endpoint in ("browse", "now-playing", "upcoming"):
            assert client.get(f"/api/movies/{endpoint}").status_code == 200
        assert client.get("/api/movies/suggestions", {"query": "a"}).status_code == 200
