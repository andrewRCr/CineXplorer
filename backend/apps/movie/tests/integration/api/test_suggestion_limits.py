"""exercise suggestion limits through the API and Redis"""

from __future__ import annotations

import logging
from collections.abc import Iterator
from copy import deepcopy
from datetime import timedelta
from time import time
from typing import Literal, cast
from uuid import uuid4

import pytest
from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser
from django.core.cache import cache
from django.test import Client, override_settings
from django.urls import get_resolver
from freezegun import freeze_time
from ninja.conf import settings as ninja_settings
from ninja_jwt.tokens import AccessToken

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tests.test_helpers import closed_local_port, create_user, get_csrf_token
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_paginated_tmdb_response, create_tmdb_movie
from apps.user_movie_data.tests.test_helpers import create_movie
from apps.users.models import User

pytestmark = pytest.mark.django_db

URL = "/api/movies/suggestions"
ADDRESS = "192.0.2.10"
INVALID_BEARER = "Bearer invalid"


@pytest.fixture(autouse=True)
def isolated_counters() -> Iterator[None]:
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve("/api/csrf/")
    config = deepcopy(settings.CACHES)
    config["default"]["KEY_PREFIX"] = f"movie-suggestion-test-{uuid4().hex}"
    with (
        override_settings(CACHES=config, TESTING=False),
        freeze_time("2026-11-10 12:00:00"),
    ):
        yield


@pytest.fixture
def tmdb_searches(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    queries: list[str] = []
    movie = create_tmdb_movie(99001, "The Iron Giant", "1999-08-06", 7.5, vote_count=50)
    payload = create_paginated_tmdb_response([movie], page=1, total_pages=1).model_dump(
        mode="json"
    )
    stub = TMDBStub()
    stub.credits[movie.id] = ApiResponse(status_code=200, data={"cast": [], "crew": []})

    def search(_client: TMDBApiClient, query: str, page: int = 1, **params: object) -> ApiResponse:
        queries.append(query)
        return ApiResponse(status_code=200, data=payload)

    def credits(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        return stub.get(endpoint)

    monkeypatch.setattr(TMDBApiClient, "search_movies", search)
    monkeypatch.setattr(TMDBApiClient, "get", credits)
    return queries


def signed_client(user: User, mode: Literal["bearer", "session"]) -> Client:
    client = Client(REMOTE_ADDR=ADDRESS)
    # the installed auth stubs omit the project model's inheritance
    auth_user = cast(AbstractBaseUser, user)
    if mode == "bearer":
        client.defaults["HTTP_AUTHORIZATION"] = f"Bearer {AccessToken.for_user(auth_user)}"
    else:
        client.force_login(auth_user)
    return client


def make_suggestions(client: Client, count: int) -> None:
    for _ in range(count):
        assert client.get(URL, {"query": "a"}).status_code == 200


def test_limit_refuses_uncached_text_until_the_next_minute(tmdb_searches: list[str]) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    with freeze_time("2026-11-10 12:00:43") as clock:
        make_suggestions(client, 60)
        refused = client.get(URL, {"query": "  The   Iron  "})

        assert refused.status_code == 429
        assert refused["Retry-After"] == "17"
        assert tmdb_searches == []

        clock.tick(delta=timedelta(seconds=17))
        accepted = client.get(URL, {"query": "the iron"})

    assert accepted.status_code == 200
    assert [movie["tmdb_id"] for movie in accepted.json()] == [99001]
    assert tmdb_searches == ["the iron"]


@pytest.mark.parametrize("mode", ["bearer", "session"])
def test_accounts_and_visitor_at_one_address_have_separate_limits(
    mode: Literal["bearer", "session"],
) -> None:
    first = signed_client(create_user(), mode)
    second = signed_client(create_user(username="other"), mode)
    visitor = Client(REMOTE_ADDR=ADDRESS)

    for client in (first, second, visitor):
        make_suggestions(client, 60)
        assert client.get(URL, {"query": "a"}).status_code == 429


def test_visitors_behind_one_proxy_have_separate_limits(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ninja_settings, "NUM_PROXIES", 1)
    first = Client(REMOTE_ADDR="192.0.2.254", HTTP_X_FORWARDED_FOR=f"192.0.2.99, {ADDRESS}")
    other = Client(REMOTE_ADDR="192.0.2.254", HTTP_X_FORWARDED_FOR="192.0.2.99, 192.0.2.11")

    make_suggestions(first, 60)

    refused = first.get(URL, {"query": "a"}, HTTP_X_FORWARDED_FOR=f"192.0.2.98, {ADDRESS}")
    assert refused.status_code == 429
    make_suggestions(other, 60)
    assert other.get(URL, {"query": "a"}).status_code == 429


def test_bearer_and_session_share_one_limit() -> None:
    user = create_user()
    bearer = signed_client(user, "bearer")
    session = signed_client(user, "session")
    session.defaults["REMOTE_ADDR"] = "192.0.2.11"

    make_suggestions(bearer, 59)
    make_suggestions(session, 1)

    for client in (bearer, session):
        assert client.get(URL, {"query": "a"}).status_code == 429


def test_invalid_bearer_is_refused_beside_a_valid_session() -> None:
    client = signed_client(create_user(), "session")

    refused = client.get(URL, {"query": "a"}, HTTP_AUTHORIZATION=INVALID_BEARER)

    assert refused.status_code == 401
    assert client.get(URL, {"query": "a"}).status_code == 200


def test_cached_short_and_refused_requests_all_count(tmdb_searches: list[str]) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    cold = client.get(URL, {"query": "The Iron"})
    warm = client.get(URL, {"query": "  the  iron "})
    assert cold.status_code == warm.status_code == 200
    assert warm.json() == cold.json()
    assert tmdb_searches == ["the iron"]
    make_suggestions(client, 58)

    assert client.get(URL, {"query": "a"}).status_code == 429
    # the client still sees 429 regardless of whether the refused request increments the count
    window_start = int(time())
    assert cache.get(f"movie-suggestion-address:{window_start}:{ADDRESS}") == 61


def test_account_can_still_save_after_spending_its_suggestions() -> None:
    create_movie()
    client = signed_client(create_user(), "session")
    csrf = get_csrf_token(client)
    make_suggestions(client, 60)
    assert client.get(URL, {"query": "a"}).status_code == 429

    saved = client.patch(
        "/api/user-movie-data/550",
        {"user_liked": True},
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf,
    )

    assert saved.status_code == 201
    assert saved.json()["user_liked"] is True


def test_unreachable_redis_still_allows_suggestions(
    tmdb_searches: list[str],
    caplog: pytest.LogCaptureFixture,
    production_formatter: logging.Formatter,
) -> None:
    client = Client(REMOTE_ADDR=ADDRESS)
    config = deepcopy(settings.CACHES)
    address = f"127.0.0.1:{closed_local_port()}"
    config["default"]["LOCATION"] = f"redis://{address}/0"
    config["default"]["OPTIONS"] = {"socket_connect_timeout": 0.05, "socket_timeout": 0.05}

    with (
        override_settings(CACHES=config),
        caplog.at_level(logging.INFO),
        caplog.at_level(logging.INFO, "cinexplorer.tmdb"),
    ):
        response = client.get(URL, {"query": "Distinctive-Typed-Fragment"})

    assert response.status_code == 200
    assert [movie["tmdb_id"] for movie in response.json()] == [99001]
    assert tmdb_searches == ["distinctive-typed-fragment"]
    [record] = [record for record in caplog.records if record.name == "apps.core.throttles"]
    assert "MovieSuggestionThrottle" in record.getMessage()
    assert "ConnectionError" in record.getMessage()
    assert record.exc_info is None
    for record in caplog.records:
        rendered = production_formatter.format(record)
        # compared without case, so neither the typed nor the normalized text appears
        assert "distinctive-typed-fragment" not in rendered.lower()
        assert address not in rendered


def test_invalid_bearer_without_session_is_refused_without_counting() -> None:
    client = Client(REMOTE_ADDR=ADDRESS)

    invalid = client.get(URL, {"query": "a"}, HTTP_AUTHORIZATION=INVALID_BEARER)

    assert invalid.status_code == 401
    make_suggestions(client, 60)
    assert client.get(URL, {"query": "a"}).status_code == 429
