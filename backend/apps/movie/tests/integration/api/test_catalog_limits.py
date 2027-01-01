"""exercise public catalog limits through the API and Redis"""

from __future__ import annotations

import json
from collections.abc import Iterator
from copy import deepcopy
from datetime import timedelta
from typing import Literal, cast
from uuid import uuid4

import pytest
from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser
from django.core.serializers.json import DjangoJSONEncoder
from django.test import Client, override_settings
from django.urls import get_resolver
from django.utils import timezone
from freezegun import freeze_time
from ninja_jwt.tokens import AccessToken

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tests.test_helpers import create_user
from apps.movie.services.tmdb_image_client import TMDBImageClient
from apps.movie.tests.still_stub import PHOTOGRAPH, StillStub
from apps.movie.tests.tmdb_test_builders import (
    create_paginated_tmdb_response,
    create_tmdb_movie,
    create_tmdb_movie_detail,
)
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from config.api import api

pytestmark = pytest.mark.django_db

CATALOG_READS = ("search", "browse", "now-playing", "upcoming")
# a film page is counted as the catalog's lists are, by account or address
COUNTED_READS = (*CATALOG_READS, "film")
PUBLIC_DATA_PATHS = {
    "genres": "/api/genres",
    "keywords": "/api/keywords",
    "keyword-search": "/api/keywords/search",
    "people": "/api/people",
    "people-search": "/api/people/search",
    "featured": "/api/movies/featured",
}
LIMITED_READS = (*COUNTED_READS, "suggestions", "person", *PUBLIC_DATA_PATHS)
ADDRESS = "192.0.2.10"
OTHER_ADDRESS = "192.0.2.11"
MOVIE_ID = 99001
OTHER_MOVIE_ID = 99002


@pytest.fixture(autouse=True)
def isolated_counters() -> Iterator[None]:
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve("/api/csrf/")
    config = deepcopy(settings.CACHES)
    config["default"]["KEY_PREFIX"] = f"movie-catalog-test-{uuid4().hex}"
    with (
        override_settings(CACHES=config, TESTING=False),
        freeze_time("2026-11-10 12:00:00"),
    ):
        yield


@pytest.fixture(autouse=True)
def tmdb_catalog(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    calls: list[str] = []

    def respond(
        _client: TMDBApiClient, endpoint: str, params: dict[str, object] | None = None
    ) -> ApiResponse:
        calls.append(endpoint)
        if endpoint.startswith("movie/"):
            movie_id = int(endpoint.removeprefix("movie/"))
            detail = create_tmdb_movie_detail(
                movie_id, "The Crossing", "2020-01-01", 8.0, backdrop_path=f"/{movie_id}.jpg"
            )
            data: dict[str, object] = detail.model_dump(mode="json")
            data["credits"] = {"cast": [], "crew": []}
            return ApiResponse(status_code=200, data=data)
        if endpoint == "genre/movie/list":
            return ApiResponse(status_code=200, data={"genres": [{"id": 18, "name": "Drama"}]})
        if endpoint in {"keyword/popular", "search/keyword", "person/popular", "search/person"}:
            return ApiResponse(
                status_code=200,
                data={
                    "page": 1,
                    "total_pages": 1,
                    "total_results": 1,
                    "results": [{"id": 1, "name": "Crossing"}],
                },
            )
        if endpoint == "person/71001":
            return ApiResponse(
                status_code=200,
                data={
                    "id": 71001,
                    "name": "Ada Marlow",
                    "movie_credits": {"cast": [], "crew": []},
                },
            )
        assert endpoint in {"search/movie", "discover/movie"}
        # put the film inside the requested release window, including upcoming releases
        release_date = str((params or {}).get("primary_release_date.gte", "2026-11-10"))
        movie = create_tmdb_movie(MOVIE_ID, "The Crossing", release_date, 8.0, vote_count=500)
        payload = create_paginated_tmdb_response([movie]).model_dump(mode="json")
        return ApiResponse(status_code=200, data=payload)

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    return calls


@pytest.fixture(autouse=True)
def stills(monkeypatch: pytest.MonkeyPatch) -> StillStub:
    image = PHOTOGRAPH.read_bytes()
    stub = StillStub({f"/{movie_id}.jpg": image for movie_id in (MOVIE_ID, OTHER_MOVIE_ID)})
    monkeypatch.setattr(TMDBImageClient, "get_still", stub.get_still)
    return stub


def read_url(endpoint: str) -> str:
    if endpoint == "person":
        return "/api/people/71001"
    if endpoint in PUBLIC_DATA_PATHS:
        return PUBLIC_DATA_PATHS[endpoint]
    return f"/api/movies/{MOVIE_ID if endpoint == 'film' else endpoint}"


def read_params(endpoint: str) -> dict[str, str]:
    if endpoint == "search":
        return {"query": "The Crossing"}
    if endpoint in {"keyword-search", "people-search"}:
        return {"query": "Crossing"}
    if endpoint == "suggestions":
        return {"query": "a"}
    return {}


def make_reads(client: Client, endpoint: str, count: int) -> None:
    for _ in range(count):
        assert client.get(read_url(endpoint), read_params(endpoint)).status_code == 200


@pytest.mark.parametrize("endpoint", [*COUNTED_READS, *PUBLIC_DATA_PATHS])
def test_address_is_limited_on_the_61st_request_until_the_next_minute(
    endpoint: str, tmdb_catalog: list[str]
) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    same_address = Client(REMOTE_ADDR=ADDRESS)
    other = Client(REMOTE_ADDR=OTHER_ADDRESS)
    url = read_url(endpoint)
    with freeze_time("2026-11-10 12:00:43") as clock:
        make_reads(client, endpoint, 60)
        tmdb_calls = len(tmdb_catalog)
        assert tmdb_calls >= 60
        refused = same_address.get(url, read_params(endpoint))

        assert refused.status_code == 429
        assert len(tmdb_catalog) == tmdb_calls
        assert refused.json() == {"detail": "Too many requests."}
        assert refused["Retry-After"] == "17"
        assert other.get(url, read_params(endpoint)).status_code == 200

        clock.tick(delta=timedelta(seconds=17))
        assert client.get(url, read_params(endpoint)).status_code == 200


def test_a_refused_film_page_costs_no_request_and_no_download(
    tmdb_catalog: list[str], stills: StillStub
) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    make_reads(client, "film", 60)
    requests = len(tmdb_catalog)

    # this film's still has no record, so an answer would download it
    refused = client.get(f"/api/movies/{OTHER_MOVIE_ID}")

    assert refused.status_code == 429
    assert refused.has_header("Retry-After")
    assert len(tmdb_catalog) == requests
    assert stills.requested == [f"/{MOVIE_ID}.jpg"]


def read_film(client: Client, count: int, *, early: bool) -> None:
    params = {"early": "true"} if early else {}
    for _ in range(count):
        assert client.get(read_url("film"), params).status_code == 200


@pytest.fixture(params=["account", "address"])
def film_reader(request: pytest.FixtureRequest) -> Client:
    client = Client(REMOTE_ADDR=ADDRESS)
    if request.param == "account":
        client.force_login(cast(AbstractBaseUser, create_user()))
    return client


def test_the_31st_early_film_read_is_refused_while_a_press_is_answered(
    film_reader: Client, tmdb_catalog: list[str], stills: StillStub
) -> None:
    read_film(film_reader, 30, early=True)
    requests = len(tmdb_catalog)

    # this film's still has no record, so an answer would download it
    refused = film_reader.get(f"/api/movies/{OTHER_MOVIE_ID}", {"early": "true"})

    assert refused.status_code == 429
    assert refused.json() == {"detail": "Too many requests."}
    assert refused["Retry-After"] == "60"
    assert len(tmdb_catalog) == requests
    assert stills.requested == [f"/{MOVIE_ID}.jpg"]
    assert film_reader.get(read_url("film")).status_code == 200


def test_early_film_reads_leave_every_ordinary_one(film_reader: Client) -> None:
    read_film(film_reader, 30, early=True)

    read_film(film_reader, 60, early=False)

    assert film_reader.get(read_url("film")).status_code == 429


def test_ordinary_film_reads_leave_every_early_one(film_reader: Client) -> None:
    read_film(film_reader, 60, early=False)

    read_film(film_reader, 30, early=True)

    assert film_reader.get(read_url("film"), {"early": "true"}).status_code == 429


def test_early_film_reads_are_counted_by_account_and_otherwise_by_address() -> None:
    first = Client(REMOTE_ADDR=ADDRESS)
    second = Client(REMOTE_ADDR=ADDRESS)
    anonymous = Client(REMOTE_ADDR=ADDRESS)
    first.force_login(cast(AbstractBaseUser, create_user()))
    second.force_login(cast(AbstractBaseUser, create_user(username="other")))
    url = read_url("film")
    early = {"early": "true"}

    read_film(first, 30, early=True)

    # the same account remains limited even if its address changes
    assert first.get(url, early, REMOTE_ADDR=OTHER_ADDRESS).status_code == 429
    assert second.get(url, early).status_code == 200

    read_film(anonymous, 30, early=True)

    assert Client(REMOTE_ADDR=ADDRESS).get(url, early).status_code == 429
    assert Client(REMOTE_ADDR=OTHER_ADDRESS).get(url, early).status_code == 200
    assert second.get(url, early).status_code == 200


def test_an_early_film_read_gets_the_ordinary_answer(tmdb_catalog: list[str]) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    user = create_user()
    create_user_movie_data(user=user, movie=create_movie(tmdb_id=MOVIE_ID), user_on_watchlist=True)
    client.force_login(cast(AbstractBaseUser, user))

    ordinary = client.get(read_url("film"))
    early = client.get(read_url("film"), {"early": "true"})

    assert early.status_code == ordinary.status_code == 200
    assert early.json() == ordinary.json()
    assert early.json()["user_movie_data"]["user_on_watchlist"] is True


@pytest.mark.parametrize("endpoint", [*COUNTED_READS, *PUBLIC_DATA_PATHS])
@pytest.mark.parametrize("mode", ["bearer", "session"])
def test_accounts_at_one_address_have_separate_limits(
    endpoint: str, mode: Literal["bearer", "session"]
) -> None:
    first = Client(REMOTE_ADDR=ADDRESS)
    second = Client(REMOTE_ADDR=ADDRESS)
    first_user = cast(AbstractBaseUser, create_user())
    second_user = cast(AbstractBaseUser, create_user(username="other"))
    if mode == "bearer":
        first.defaults["HTTP_AUTHORIZATION"] = f"Bearer {AccessToken.for_user(first_user)}"
        second.defaults["HTTP_AUTHORIZATION"] = f"Bearer {AccessToken.for_user(second_user)}"
    else:
        first.force_login(first_user)
        second.force_login(second_user)

    make_reads(first, endpoint, 60)

    url = read_url(endpoint)
    params = read_params(endpoint)
    # the same account remains limited even if its address changes
    assert first.get(url, params, REMOTE_ADDR=OTHER_ADDRESS).status_code == 429
    assert second.get(url, params).status_code == 200
    assert Client(REMOTE_ADDR=ADDRESS).get(url, params).status_code == 200


@pytest.mark.parametrize("endpoint", LIMITED_READS)
def test_reaching_one_limit_leaves_the_other_endpoints_available(endpoint: str) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    make_reads(client, endpoint, 60)
    assert client.get(read_url(endpoint), read_params(endpoint)).status_code == 429

    for other in LIMITED_READS:
        if other != endpoint:
            make_reads(client, other, 1)


@pytest.mark.parametrize("endpoint", CATALOG_READS)
@pytest.mark.parametrize("credential", ["missing", "invalid-session", "expired-session"])
def test_missing_or_unusable_session_without_bearer_gets_anonymous_results(
    endpoint: str, credential: str
) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    if credential == "invalid-session":
        client.cookies[settings.SESSION_COOKIE_NAME] = "nonexistent-session"
    elif credential == "expired-session":
        user = create_user()
        create_user_movie_data(
            user=user, movie=create_movie(tmdb_id=MOVIE_ID), user_on_watchlist=True
        )
        client.force_login(cast(AbstractBaseUser, user))
        session = client.session
        session.set_expiry(-1)
        session.save()

    response = client.get(f"/api/movies/{endpoint}", read_params(endpoint))

    assert response.status_code == 200
    [movie] = response.json()["results"]
    assert movie["tmdb_id"] == MOVIE_ID
    assert movie["user_movie_data"] is None


@pytest.mark.parametrize("endpoint", CATALOG_READS)
@pytest.mark.parametrize("credential", ["invalid", "expired"])
def test_unusable_bearer_gets_401_even_with_a_valid_session(
    endpoint: str, credential: str
) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    user = create_user()
    create_user_movie_data(user=user, movie=create_movie(tmdb_id=MOVIE_ID), user_on_watchlist=True)
    auth_user = cast(AbstractBaseUser, user)
    header = "Bearer invalid"
    if credential == "expired":
        token = AccessToken.for_user(auth_user)
        token.payload["exp"] = int((timezone.now() - timedelta(seconds=1)).timestamp())
        header = f"Bearer {token}"
    url = f"/api/movies/{endpoint}"
    params = read_params(endpoint)

    refused = client.get(url, params, HTTP_AUTHORIZATION=header)

    assert refused.status_code == 401
    assert refused.json() == {"detail": "Invalid authentication credentials"}
    assert refused["WWW-Authenticate"] == 'Bearer error="invalid_token"'

    invalid_page = client.get(url, {**params, "page": 501}, HTTP_AUTHORIZATION=header)
    assert invalid_page.status_code == 422
    assert invalid_page.json()["code"] == "validation_error"

    client.force_login(auth_user)

    assert client.get(url, params, HTTP_AUTHORIZATION=header).status_code == 401
    accepted = client.get(url, params)
    assert accepted.status_code == 200
    [movie] = accepted.json()["results"]
    assert movie["tmdb_id"] == MOVIE_ID
    assert movie["user_movie_data"]["user_on_watchlist"] is True


def test_each_public_movie_get_has_a_limit_test() -> None:
    schema = json.loads(json.dumps(api.get_openapi_schema(), cls=DjangoJSONEncoder))
    public_tags = {"movies", "genres", "keywords", "people"}
    public_paths = {
        path
        for path, operations in schema["paths"].items()
        if public_tags.intersection(operations.get("get", {}).get("tags", []))
    }
    fixture_paths = {
        "film": "/api/movies/{tmdb_id}",
        "person": "/api/people/{person_id}",
    }
    assert public_paths == {
        fixture_paths.get(endpoint, read_url(endpoint)) for endpoint in LIMITED_READS
    }


@pytest.mark.parametrize("endpoint", PUBLIC_DATA_PATHS)
def test_public_reads_with_an_invalid_bearer_count_toward_the_address_limit(
    endpoint: str, tmdb_catalog: list[str]
) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    url = read_url(endpoint)
    params = read_params(endpoint)
    make_reads(client, endpoint, 59)

    accepted = client.get(url, params, HTTP_AUTHORIZATION="Bearer invalid")

    assert accepted.status_code == 200
    tmdb_calls = len(tmdb_catalog)
    refused = client.get(url, params)
    assert refused.status_code == 429
    assert len(tmdb_catalog) == tmdb_calls
