"""integration tests for movie endpoint enrichment.

these tests verify that movie discovery endpoints correctly integrate with
the MovieEnrichmentService to populate user_movie_data fields for authenticated users.

this is retroactive test coverage for Task 7 (OAuth headless migration) where
the enrichment integration was implemented before tests were written.

tests verify:
    - discovery endpoints include user_movie_data for authenticated users
    - discovery endpoints work for unauthenticated users (user_movie_data is None)
    - detail endpoint includes user_movie_data for authenticated users
    - enrichment is transparent (doesn't break existing API contract).
"""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING, cast
from unittest.mock import Mock, patch

import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client
from django.utils import timezone
from ninja_jwt.tokens import AccessToken

from apps.core.models import Movie
from apps.core.services.api_response import ApiResponse
from apps.core.tests.test_helpers import HTTPStatus
from apps.movie.tests.mock_paths import TMDB_CLIENT_GET, TMDB_CLIENT_GET_MOVIE_DETAILS
from apps.movie.tests.test_helpers import (
    create_mock_movie_detail_response,
    create_mock_paginated_response,
    create_tmdb_movie,
)
from apps.user_movie_data.tests.test_helpers import create_user_movie_data

if TYPE_CHECKING:
    from apps.users.models import User

# HTTP status codes
HTTP_200_OK = HTTPStatus.OK

# =========================
# test setup helper methods
# =========================


def create_movie_stub(tmdb_id: int, title: str = "Test Movie") -> Movie:
    """create and return a new Movie stub object.

    this mimics the behavior of the service layer, which creates a local stub
    for a movie fetched from the TMDB API.
    """
    return Movie.objects.create(
        tmdb_id=tmdb_id, title=title, poster_path="/test.jpg", release_date="2023-01-01"
    )


# =========================
# endpoint enrichment integration tests
# =========================


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("endpoint", "mock_path"),
    [
        (
            "/api/movies/now-playing",
            "apps.core.services.tmdb_api_client.TMDBApiClient.get",  # now uses discover endpoint
        ),
        ("/api/movies/upcoming", "apps.core.services.tmdb_api_client.TMDBApiClient.get"),
        (
            "/api/movies/search?query=test",
            "apps.core.services.tmdb_api_client.TMDBApiClient.get",  # now uses discover endpoint
        ),
        ("/api/movies/browse", "apps.core.services.tmdb_api_client.TMDBApiClient.get"),
    ],
    ids=["now_playing", "upcoming", "search", "browse"],
)
def test_discovery_endpoint_enriches_user_movie_data_for_authenticated_user(
    api_client: Client,
    user: User,
    endpoint: str,
    mock_path: str,
) -> None:
    """test that discovery endpoints include user_movie_data for authenticated users.

    parametrized to test: now-playing, upcoming, search, and discover endpoints.
    all should enrich movies with user-specific data when user is authenticated.

    this verifies the enrichment integration added in Task 7 (OAuth headless migration).
    """
    # arrange: create movie stub and user data
    movie_stub = create_movie_stub(tmdb_id=101, title="Blade Runner")
    record = create_user_movie_data(
        user=user,
        movie=movie_stub,
        user_watched=True,
        user_on_watchlist=True,
        user_liked=True,
        user_next_up=True,
        user_rating=9,
    )

    from datetime import date

    from apps.user_movie_data.models import UserMovieEntry

    UserMovieEntry.objects.create(
        record=record, watched_on=date(2020, 1, 2), made_on=date(2020, 1, 3)
    )
    # arrange: mock TMDB API response using test helper
    movies = [create_tmdb_movie(101, "Blade Runner", "1982-06-25", 8.1, poster_path="/test.jpg")]
    mock_api_response = create_mock_paginated_response(movies=movies, page=1, total_pages=1)

    # act: call endpoint as authenticated user
    with patch(mock_path, return_value=mock_api_response):
        api_client.force_login(cast(AbstractBaseUser, user))
        res = api_client.get(endpoint)

    # assert: response includes enriched user_movie_data
    assert res.status_code == HTTP_200_OK
    data = res.json()
    assert "results" in data
    assert len(data["results"]) == 1

    # verify user_movie_data is populated
    movie_data = data["results"][0]
    assert "user_movie_data" in movie_data
    user_data = movie_data["user_movie_data"]
    assert user_data is not None
    assert set(user_data) == {
        "has_entries",
        "last_logged_on",
        "tmdb_id",
        "user_watched",
        "user_on_watchlist",
        "user_liked",
        "user_next_up",
        "user_favorite",
        "user_rating",
    }
    assert user_data["user_watched"] is True
    assert user_data["user_on_watchlist"] is True
    assert user_data["user_liked"] is True
    assert user_data["user_next_up"] is True
    assert user_data["user_favorite"] is False
    assert user_data["user_rating"] == 9
    assert user_data["has_entries"] is True
    assert user_data["last_logged_on"] == "2020-01-02"


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("endpoint", "mock_path"),
    [
        (
            "/api/movies/now-playing",
            "apps.core.services.tmdb_api_client.TMDBApiClient.get",  # now uses discover endpoint
        ),
        ("/api/movies/upcoming", "apps.core.services.tmdb_api_client.TMDBApiClient.get"),
        (
            "/api/movies/search?query=test",
            "apps.core.services.tmdb_api_client.TMDBApiClient.get",  # now uses discover endpoint
        ),
        ("/api/movies/browse", "apps.core.services.tmdb_api_client.TMDBApiClient.get"),
    ],
    ids=["now_playing", "upcoming", "search", "browse"],
)
def test_discovery_endpoint_works_for_unauthenticated_user(
    api_client: Client, endpoint: str, mock_path: str
) -> None:
    """test that discovery endpoints work for unauthenticated users.

    parametrized to test: now-playing, upcoming, search, and discover endpoints.
    all should return movies with user_movie_data as None for unauthenticated users.

    this verifies that enrichment is transparent and doesn't break public API access.
    """
    # arrange: create movie stub (but NO UserMovieData since no user is authenticated)
    create_movie_stub(tmdb_id=101, title="Blade Runner")

    # arrange: mock TMDB API response using test helper
    movies = [create_tmdb_movie(101, "Blade Runner", "1982-06-25", 8.1, poster_path="/test.jpg")]
    mock_api_response = create_mock_paginated_response(movies=movies, page=1, total_pages=1)

    # act: call endpoint without authentication
    with patch(mock_path, return_value=mock_api_response):
        res = api_client.get(endpoint)

    # assert: response includes user_movie_data field as None
    assert res.status_code == HTTP_200_OK
    data = res.json()
    assert "results" in data
    assert len(data["results"]) == 1

    # verify user_movie_data is None for unauthenticated user
    movie_data = data["results"][0]
    assert "user_movie_data" in movie_data
    assert movie_data["user_movie_data"] is None


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("endpoint", "mock_path"),
    [
        (
            "/api/movies/now-playing",
            "apps.core.services.tmdb_api_client.TMDBApiClient.get",  # now uses discover endpoint
        ),
        ("/api/movies/upcoming", "apps.core.services.tmdb_api_client.TMDBApiClient.get"),
        (
            "/api/movies/search?query=test",
            "apps.core.services.tmdb_api_client.TMDBApiClient.get",  # now uses discover endpoint
        ),
        ("/api/movies/browse", "apps.core.services.tmdb_api_client.TMDBApiClient.get"),
    ],
    ids=["now_playing", "upcoming", "search", "browse"],
)
def test_discovery_endpoint_returns_none_for_movies_without_user_data(
    api_client: Client,
    user: User,
    endpoint: str,
    mock_path: str,
) -> None:
    """test that discovery endpoints return None for movies without UserMovieData.

    parametrized to test: now-playing, upcoming, search, and discover endpoints.
    even with an authenticated user, movies without UserMovieData entries should
    have user_movie_data as None.

    this verifies that enrichment correctly handles sparse user data.
    """
    # arrange: create movie stub but NO UserMovieData (user hasn't interacted with this movie)
    create_movie_stub(tmdb_id=101, title="Blade Runner")

    # arrange: mock TMDB API response using test helper
    movies = [create_tmdb_movie(101, "Blade Runner", "1982-06-25", 8.1, poster_path="/test.jpg")]
    mock_api_response = create_mock_paginated_response(movies=movies, page=1, total_pages=1)

    # act: call endpoint as authenticated user
    with patch(mock_path, return_value=mock_api_response):
        api_client.force_login(cast(AbstractBaseUser, user))
        res = api_client.get(endpoint)

    # assert: response includes user_movie_data as None (no data exists for this movie)
    assert res.status_code == HTTP_200_OK
    data = res.json()
    assert "results" in data
    assert len(data["results"]) == 1

    # verify user_movie_data is None (movie exists but no user interaction)
    movie_data = data["results"][0]
    assert "user_movie_data" in movie_data
    assert movie_data["user_movie_data"] is None


@pytest.mark.django_db
@patch(TMDB_CLIENT_GET)
@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_movie_detail_endpoint_enriches_user_movie_data_for_authenticated_user(
    mock_get_movie_details: Mock,
    mock_tmdb_get: Mock,
    api_client: Client,
    user: User,
) -> None:
    """test that movie detail endpoint includes user_movie_data for authenticated users.

    this verifies the enrichment integration added in Task 7 (OAuth headless migration)
    for the detail endpoint specifically.
    """
    # arrange: create movie stub and user data
    movie_stub = create_movie_stub(tmdb_id=78, title="Blade Runner")
    create_user_movie_data(
        user=user,
        movie=movie_stub,
        user_watched=True,
        user_on_watchlist=False,
        user_liked=True,
        user_favorite=True,
        user_rating=9,
    )

    # arrange: mock TMDB API responses
    mock_info_response = create_mock_movie_detail_response(
        tmdb_id=78,
        title="Blade Runner",
        release_date="1982-06-25",
        vote_average=8.1,
        overview="A blade runner must pursue and terminate four replicants.",
        poster_path="/blade_runner.jpg",
        genres=[],
        production_companies=[],
    )
    mock_credits_response = ApiResponse(status_code=200, data={"crew": [], "cast": []})
    mock_get_movie_details.return_value = mock_info_response
    mock_tmdb_get.return_value = mock_credits_response

    # act: call detail endpoint as authenticated user
    api_client.force_login(cast(AbstractBaseUser, user))
    res = api_client.get(f"/api/movies/{movie_stub.tmdb_id}")

    # assert: response includes enriched user_movie_data
    assert res.status_code == HTTP_200_OK
    data = res.json()
    assert data["tmdb_id"] == 78
    assert "user_movie_data" in data

    # verify user_movie_data is populated
    user_data = data["user_movie_data"]
    assert user_data is not None
    assert set(user_data) == {
        "has_entries",
        "last_logged_on",
        "tmdb_id",
        "user_watched",
        "user_on_watchlist",
        "user_liked",
        "user_next_up",
        "user_favorite",
        "user_rating",
    }
    assert user_data["user_watched"] is True
    assert user_data["user_on_watchlist"] is False
    assert user_data["user_liked"] is True
    assert user_data["user_next_up"] is False
    assert user_data["user_favorite"] is True
    assert user_data["user_rating"] == 9


@pytest.mark.django_db
@patch(TMDB_CLIENT_GET)
@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_movie_detail_endpoint_works_for_unauthenticated_user(
    mock_get_movie_details: Mock, mock_tmdb_get: Mock, api_client: Client
) -> None:
    """test that movie detail endpoint works for unauthenticated users.

    this verifies that enrichment is transparent and doesn't break public API access.
    """
    # arrange: create movie stub (no UserMovieData)
    tmdb_id = 78
    create_movie_stub(tmdb_id=tmdb_id, title="Blade Runner")

    # arrange: mock TMDB API responses
    mock_info_response = create_mock_movie_detail_response(
        tmdb_id=tmdb_id,
        title="Blade Runner",
        release_date="1982-06-25",
        vote_average=8.1,
        overview="A blade runner must pursue and terminate four replicants.",
        poster_path="/blade_runner.jpg",
        genres=[],
        production_companies=[],
    )
    mock_credits_response = ApiResponse(status_code=200, data={"crew": [], "cast": []})
    mock_get_movie_details.return_value = mock_info_response
    mock_tmdb_get.return_value = mock_credits_response

    # act: call detail endpoint without authentication
    res = api_client.get(f"/api/movies/{tmdb_id}")

    # assert: response includes user_movie_data as None
    assert res.status_code == HTTP_200_OK
    data = res.json()
    assert data["tmdb_id"] == tmdb_id
    assert "user_movie_data" in data
    assert data["user_movie_data"] is None


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("endpoint", "mock_path"),
    [
        (
            "/api/movies/now-playing",
            "apps.core.services.tmdb_api_client.TMDBApiClient.get",  # now uses discover endpoint
        ),
        ("/api/movies/browse?genres=28", "apps.core.services.tmdb_api_client.TMDBApiClient.get"),
    ],
    ids=["now_playing", "browse_with_filters"],
)
def test_enrichment_handles_multiple_movies_efficiently(
    api_client: Client,
    user: User,
    endpoint: str,
    mock_path: str,
) -> None:
    """test that enrichment handles multiple movies with mixed user data efficiently.

    verifies that:
    - movies with user data are enriched
    - movies without user data have None
    - bulk query optimization works (tested in service unit tests).
    """
    # arrange: create multiple movie stubs - some with user data, some without
    movie1 = create_movie_stub(tmdb_id=101, title="Blade Runner")
    movie2 = create_movie_stub(tmdb_id=102, title="Chinatown")
    create_movie_stub(tmdb_id=103, title="The Matrix")  # no user data

    # create user data for first two movies only
    create_user_movie_data(user=user, movie=movie1, user_watched=True, user_rating=9)
    create_user_movie_data(user=user, movie=movie2, user_on_watchlist=True)

    # arrange: mock TMDB API response with 3 movies using test helper
    movies = [
        create_tmdb_movie(101, "Blade Runner", "1982-06-25", 8.1, poster_path="/test1.jpg"),
        create_tmdb_movie(102, "Chinatown", "1974-06-20", 8.2, poster_path="/test2.jpg"),
        create_tmdb_movie(103, "The Matrix", "1999-03-31", 8.7, poster_path="/test3.jpg"),
    ]
    mock_api_response = create_mock_paginated_response(movies=movies, page=1, total_pages=1)

    # act: call endpoint as authenticated user
    with patch(mock_path, return_value=mock_api_response):
        api_client.force_login(cast(AbstractBaseUser, user))
        res = api_client.get(endpoint)

    # assert: response includes mixed enrichment
    assert res.status_code == HTTP_200_OK
    data = res.json()
    assert len(data["results"]) == 3

    # movie 1: has user data (watched)
    assert data["results"][0]["user_movie_data"] is not None
    assert data["results"][0]["user_movie_data"]["user_watched"] is True
    assert data["results"][0]["user_movie_data"]["user_rating"] == 9

    # movie 2: has user data (on watchlist)
    assert data["results"][1]["user_movie_data"] is not None
    assert data["results"][1]["user_movie_data"]["user_on_watchlist"] is True

    # movie 3: no user data
    assert data["results"][2]["user_movie_data"] is None


@pytest.mark.django_db
@pytest.mark.parametrize(
    "endpoint",
    [
        "/api/movies/now-playing",
        "/api/movies/upcoming",
        "/api/movies/search?query=test",
        "/api/movies/browse",
        "/api/movies/101",
    ],
)
@pytest.mark.parametrize(
    "auth_state",
    [
        "expired",
        "malformed",
        "empty",
        "valid",
        "valid_lowercase",
        "provider",
    ],
)
def test_public_movie_reads_do_not_silently_discard_bearer_authentication(
    api_client: Client,
    user: User,
    endpoint: str,
    auth_state: str,
) -> None:
    movie = create_movie_stub(101)
    create_user_movie_data(user=user, movie=movie, user_on_watchlist=True)
    access = AccessToken.for_user(cast(AbstractBaseUser, user))
    if auth_state in {"expired", "provider"}:
        access.payload["exp"] = int((timezone.now() - timedelta(seconds=5)).timestamp())
    credential = "not-a-token" if auth_state == "malformed" else str(access)
    scheme = "bearer" if auth_state == "valid_lowercase" else "Bearer"
    header = "Bearer " if auth_state == "empty" else f"{scheme} {credential}"
    if auth_state == "provider":
        api_client.force_login(cast(AbstractBaseUser, user))
    detail = endpoint.endswith("/101")
    page = create_mock_paginated_response(
        movies=[
            create_tmdb_movie(101, "Test Movie", "1982-06-25", 8.1, poster_path="/test.jpg"),
        ]
    )
    with (
        patch(
            TMDB_CLIENT_GET,
            return_value=(
                ApiResponse(status_code=200, data={"crew": [], "cast": []}) if detail else page
            ),
        ) as tmdb_get,
        patch(
            TMDB_CLIENT_GET_MOVIE_DETAILS,
            return_value=create_mock_movie_detail_response(
                tmdb_id=101,
                title="Test Movie",
                release_date="1982-06-25",
                vote_average=8.1,
            ),
        ) as tmdb_details,
    ):
        response = api_client.get(endpoint, HTTP_AUTHORIZATION=header)
    if auth_state in {"expired", "malformed", "empty"}:
        assert response.status_code == 401
        assert response.json() == {"detail": "Invalid authentication credentials"}
        assert response["WWW-Authenticate"] == 'Bearer error="invalid_token"'
        tmdb_get.assert_not_called()
        tmdb_details.assert_not_called()
    else:
        assert response.status_code == 200
        body = response.json()
        enriched = body if detail else body["results"][0]
        assert enriched["user_movie_data"]["user_on_watchlist"] is True


@pytest.mark.django_db
@pytest.mark.parametrize("endpoint", ["now-playing", "upcoming", "search", "browse"])
def test_expired_continuation_preserves_movies_for_authenticated_retry(
    api_client: Client, user: User, endpoint: str
) -> None:
    """refusing a credential must not consume movies the browser has not received"""
    url = f"/api/movies/{endpoint}"
    initial_params: dict[str, str | int] = {"query": "test"} if endpoint == "search" else {}
    headers = {"X-Pagination-Context": "expiry-retry"}
    valid = str(AccessToken.for_user(cast(AbstractBaseUser, user)))
    expired = AccessToken.for_user(cast(AbstractBaseUser, user))
    expired.payload["exp"] = int((timezone.now() - timedelta(seconds=5)).timestamp())
    first_movies = [
        create_tmdb_movie(movie_id, f"Movie {movie_id}", "2023-01-01", 8.1)
        for movie_id in range(1, 21)
    ]
    next_ids = list(range(21, 41))
    # a repeated movie proves that real cross-request deduplication is active
    next_movies = [
        create_tmdb_movie(movie_id, f"Movie {movie_id}", "2023-01-01", 8.1)
        for movie_id in [1, *next_ids]
    ]
    with patch(
        TMDB_CLIENT_GET,
        return_value=create_mock_paginated_response(first_movies, page=1, total_pages=2),
    ):
        first = api_client.get(
            url, initial_params, HTTP_AUTHORIZATION=f"Bearer {valid}", headers=headers
        )
    assert first.status_code == 200
    assert [movie["tmdb_id"] for movie in first.json()["results"]] == list(range(1, 21))
    assert first.json()["next_tmdb_page_start"] == 2
    continuation = {**initial_params, "page": 1, "tmdb_page_start": 2}
    with patch(
        TMDB_CLIENT_GET,
        return_value=create_mock_paginated_response(next_movies, page=2, total_pages=2),
    ):
        refused = api_client.get(
            url, continuation, HTTP_AUTHORIZATION=f"Bearer {expired}", headers=headers
        )
        assert refused.status_code == 401
        assert refused["WWW-Authenticate"] == 'Bearer error="invalid_token"'
        retried = api_client.get(
            url, continuation, HTTP_AUTHORIZATION=f"Bearer {valid}", headers=headers
        )
    assert retried.status_code == 200
    assert [movie["tmdb_id"] for movie in retried.json()["results"]] == next_ids
