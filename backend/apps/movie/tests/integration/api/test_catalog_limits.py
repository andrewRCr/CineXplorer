"""Exercise public catalog limits through the API and Redis."""

from __future__ import annotations

from collections.abc import Iterator
from copy import deepcopy
from datetime import timedelta
from typing import Literal, cast
from uuid import uuid4

import pytest
from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client, override_settings
from django.urls import get_resolver
from django.utils import timezone
from freezegun import freeze_time
from ninja_jwt.tokens import AccessToken

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tests.test_helpers import create_user
from apps.movie.tests.tmdb_test_builders import create_paginated_tmdb_response, create_tmdb_movie
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data

pytestmark = pytest.mark.django_db

CATALOG_READS = ("search", "browse", "now-playing", "upcoming")
LIMITED_READS = (*CATALOG_READS, "suggestions")
ADDRESS = "192.0.2.10"
OTHER_ADDRESS = "192.0.2.11"
MOVIE_ID = 99001


@pytest.fixture(autouse=True)
def isolated_counters() -> Iterator[None]:
    # Build Pydantic date schemas before freezegun replaces the date class.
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

    def respond(_client: TMDBApiClient, endpoint: str, params: dict[str, object]) -> ApiResponse:
        assert endpoint in {"search/movie", "discover/movie"}
        calls.append(endpoint)
        # Put the film inside the requested release window, including upcoming releases.
        release_date = str(params.get("primary_release_date.gte", "2026-11-10"))
        movie = create_tmdb_movie(MOVIE_ID, "The Crossing", release_date, 8.0, vote_count=500)
        payload = create_paginated_tmdb_response([movie]).model_dump(mode="json")
        return ApiResponse(status_code=200, data=payload)

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    return calls


def read_params(endpoint: str) -> dict[str, str]:
    if endpoint == "search":
        return {"query": "The Crossing"}
    if endpoint == "suggestions":
        return {"query": "a"}
    return {}


def make_reads(client: Client, endpoint: str, count: int) -> None:
    for _ in range(count):
        assert client.get(f"/api/movies/{endpoint}", read_params(endpoint)).status_code == 200


@pytest.mark.parametrize("endpoint", CATALOG_READS)
def test_address_is_limited_on_the_61st_request_until_the_next_minute(
    endpoint: str, tmdb_catalog: list[str]
) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    same_address = Client(REMOTE_ADDR=ADDRESS)
    other = Client(REMOTE_ADDR=OTHER_ADDRESS)
    url = f"/api/movies/{endpoint}"
    with freeze_time("2026-11-10 12:00:43") as clock:
        make_reads(client, endpoint, 60)
        tmdb_calls = len(tmdb_catalog)
        refused = same_address.get(url, read_params(endpoint))

        assert refused.status_code == 429
        assert len(tmdb_catalog) == tmdb_calls
        assert refused.json() == {"detail": "Too many requests."}
        assert refused["Retry-After"] == "17"
        assert other.get(url, read_params(endpoint)).status_code == 200

        clock.tick(delta=timedelta(seconds=17))
        assert client.get(url, read_params(endpoint)).status_code == 200


@pytest.mark.parametrize("endpoint", CATALOG_READS)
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

    url = f"/api/movies/{endpoint}"
    params = read_params(endpoint)
    # The same account remains limited even if its address changes.
    assert first.get(url, params, REMOTE_ADDR=OTHER_ADDRESS).status_code == 429
    assert second.get(url, params).status_code == 200
    assert Client(REMOTE_ADDR=ADDRESS).get(url, params).status_code == 200


@pytest.mark.parametrize("endpoint", LIMITED_READS)
def test_reaching_one_limit_leaves_the_other_endpoints_available(endpoint: str) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    make_reads(client, endpoint, 60)
    assert client.get(f"/api/movies/{endpoint}", read_params(endpoint)).status_code == 429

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
def test_unusable_bearer_gets_401_or_falls_back_to_a_valid_session(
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
    accepted = client.get(url, params, HTTP_AUTHORIZATION=header)

    assert accepted.status_code == 200
    [movie] = accepted.json()["results"]
    assert movie["tmdb_id"] == MOVIE_ID
    assert movie["user_movie_data"]["user_on_watchlist"] is True
