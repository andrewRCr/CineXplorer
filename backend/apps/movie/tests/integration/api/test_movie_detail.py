"""integration tests for movie detail endpoint.

tests the /api/movies/{tmdb_id} endpoint which returns detailed movie information
including user-specific data when authenticated.
"""

from typing import cast
from unittest.mock import Mock, patch

import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client
from django.test.utils import override_settings

from apps.core.models import Movie
from apps.core.services.api_response import ApiResponse
from apps.core.tests.test_helpers import HTTPStatus
from apps.movie.tests.mock_paths import TMDB_CLIENT_GET, TMDB_CLIENT_GET_MOVIE_DETAILS
from apps.movie.tests.test_helpers import (
    create_mock_error_response,
    create_mock_movie_detail_response,
)
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail
from apps.user_movie_data.tests.test_helpers import create_user_movie_data
from apps.users.models import User

pytestmark = pytest.mark.django_db


def movie_detail_url(tmdb_id: int) -> str:
    """return the detail URL for a movie by TMDB ID"""
    return f"/api/movies/{tmdb_id}"


def create_movie_stub(
    tmdb_id: int,
    title: str = "Default Movie Title",
    poster_path: str | None = "/default.jpg",
    release_date: str | None = "2025-01-01",
) -> Movie:
    """create and return a new Movie stub object for testing"""
    return Movie.objects.create(
        tmdb_id=tmdb_id,
        title=title,
        poster_path=poster_path,
        release_date=release_date,
    )


@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_get_movie_detail_authenticated(
    mock_get_movie_details: Mock,
    api_client: Client,
    user: User,
) -> None:
    """test retrieving movie details with user_movie_data for an authenticated user"""
    # arrange: create the local movie stub and user data
    movie_stub = create_movie_stub(78, title="Blade Runner")
    record = create_user_movie_data(
        user=user,
        movie=movie_stub,
        user_watched=True,
        user_rating=9,
    )

    from datetime import date

    from apps.user_movie_data.models import UserMovieEntry

    UserMovieEntry.objects.create(
        record=record, watched_on=date(2020, 1, 2), made_on=date(2020, 1, 3)
    )
    UserMovieEntry.objects.create(record=record, review="Undated", made_on=date(2020, 1, 3))
    # arrange: mock the TMDB client API responses for movie info and credits
    mock_info_response = create_mock_movie_detail_response(
        tmdb_id=78,
        title="Blade Runner",
        overview="A classic.",
        poster_path="/br.jpg",
        release_date="1982-06-25",
        vote_average=8.1,
        vote_count=100,
    )

    mock_info_response.data = {
        **(mock_info_response.get_json_data() or {}),
        "credits": {"crew": [], "cast": []},
    }
    mock_get_movie_details.return_value = mock_info_response

    # act
    api_client.force_login(cast(AbstractBaseUser, user))
    url = movie_detail_url(movie_stub.tmdb_id)
    res = api_client.get(url)

    # assert
    assert res.status_code == HTTPStatus.OK
    data = res.json()
    assert data["tmdb_id"] == movie_stub.tmdb_id
    assert "title" in data
    assert "user_movie_data" in data
    user_data = data["user_movie_data"]
    # movie detail endpoint enriches response with user-specific data
    assert user_data is not None
    assert user_data["user_rating"] == 9
    assert user_data["has_entries"] is True
    assert user_data["last_logged_on"] == "2020-01-02"


@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_get_movie_detail_unauthenticated(
    mock_get_movie_details: Mock,
    api_client: Client,
) -> None:
    """test retrieving movie details without user_movie_data for an unauthenticated user"""
    # arrange
    tmdb_id = 78
    create_movie_stub(tmdb_id, title="Blade Runner")

    mock_info_response = create_mock_movie_detail_response(
        tmdb_id=tmdb_id,
        title="Blade Runner",
        overview="A classic.",
        poster_path="/br.jpg",
        release_date="1982-06-25",
        vote_average=8.1,
        vote_count=100,
    )
    mock_info_response.data = {
        **(mock_info_response.get_json_data() or {}),
        "credits": {"crew": [], "cast": []},
    }
    mock_get_movie_details.return_value = mock_info_response

    # act
    url = movie_detail_url(tmdb_id)
    res = api_client.get(url)

    # assert
    assert res.status_code == HTTPStatus.OK
    data = res.json()
    assert data["tmdb_id"] == tmdb_id
    assert "user_movie_data" in data
    assert data["user_movie_data"] is None


@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_get_movie_detail_returns_tmdb_vote_count(
    mock_get_movie_details: Mock,
    api_client: Client,
) -> None:
    """test the detail response carries the vote count TMDB supplied"""
    # arrange
    movie = create_tmdb_movie_detail(78, "Blade Runner", "1982-06-25", 8.1, vote_count=100)
    mock_get_movie_details.return_value = ApiResponse(
        status_code=200, data={**movie.model_dump(), "credits": {"crew": [], "cast": []}}
    )

    # act
    res = api_client.get(movie_detail_url(78))

    # assert
    assert res.status_code == HTTPStatus.OK
    assert res.json()["vote_count"] == 100


@pytest.mark.parametrize(
    ("backdrop", "tagline", "expected_tagline"),
    [
        ("/still.jpg", "An epic.", "An epic."),
        (None, "", None),
        (None, "   ", None),
        (None, None, None),
    ],
)
@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_detail_carries_backdrop_and_tagline(
    mock_details: Mock,
    api_client: Client,
    backdrop: str | None,
    tagline: str | None,
    expected_tagline: str | None,
) -> None:
    movie = create_tmdb_movie_detail(
        78, "Blade Runner", "1982-06-25", 8.0, backdrop_path=backdrop, tagline=tagline
    )
    data = movie.model_dump()
    if tagline is None:
        data.pop("tagline")
        data.pop("backdrop_path")
    data["credits"] = {"cast": [], "crew": []}
    mock_details.return_value = ApiResponse(status_code=200, data=data)
    response = api_client.get("/api/movies/78")
    assert response.status_code == 200
    assert response.json()["backdrop_path"] == backdrop
    assert response.json()["tagline"] == expected_tagline


@patch(TMDB_CLIENT_GET)
@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_detail_includes_appended_credits_and_certification(
    mock_details: Mock, mock_get: Mock, api_client: Client
) -> None:
    movie = create_tmdb_movie_detail(78, "Blade Runner", "1982-06-25", 8.1)
    mock_details.return_value = ApiResponse(
        status_code=200,
        data={
            **movie.model_dump(),
            "credits": {
                "cast": [{"id": 3, "name": "Harrison Ford", "character": "Deckard"}],
                "crew": [
                    {"id": 578, "name": "Ridley Scott", "job": "Director"},
                    {"id": 1, "name": "Vangelis", "job": "Original Music Composer"},
                ],
            },
            "release_dates": {
                "results": [
                    {"iso_3166_1": "US", "release_dates": [{"type": 3, "certification": "R"}]}
                ]
            },
        },
    )
    mock_get.return_value = ApiResponse(status_code=200, data={"cast": [], "crew": []})

    response = api_client.get(movie_detail_url(78))

    assert response.status_code == HTTPStatus.OK
    data = response.json()
    assert [(member["name"], member["character"]) for member in data["cast"]] == [
        ("Harrison Ford", "Deckard")
    ]
    assert [(member["name"], member["job"]) for member in data["crew"]] == [
        ("Ridley Scott", "Director"),
        ("Vangelis", "Original Music Composer"),
    ]
    assert data["us_certification"] == "R"
    mock_get.assert_not_called()


@pytest.mark.parametrize(
    "credit_fields",
    [{}, {"credits": {"cast": "invalid", "crew": []}}, {"credits": {"id": 78}}],
    ids=["missing", "invalid-cast", "missing-lists"],
)
@patch(TMDB_CLIENT_GET)
@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_detail_rejects_invalid_appended_credits_and_preserves_stored_card(
    mock_details: Mock,
    mock_get: Mock,
    api_client: Client,
    credit_fields: dict[str, object],
) -> None:
    create_movie_stub(78, title="Stored title")
    before = Movie.objects.values().get(tmdb_id=78)
    movie = create_tmdb_movie_detail(78, "Upstream title", "1982-06-25", 8.1)
    mock_details.return_value = ApiResponse(
        status_code=200, data={**movie.model_dump(), **credit_fields}
    )
    mock_get.return_value = ApiResponse(status_code=200, data={"cast": [], "crew": []})

    response = api_client.get(movie_detail_url(78))

    assert response.status_code == 502
    assert Movie.objects.values().get(tmdb_id=78) == before


@patch("requests.Session.get")
@override_settings(TMDB_READ_ACCESS_TOKEN="test-token")
def test_detail_returns_bad_gateway_for_scalar_tmdb_json(get: Mock, api_client: Client) -> None:
    create_movie_stub(78, title="Stored title")
    before = Movie.objects.values().get(tmdb_id=78)
    response = Mock(status_code=200, headers={}, content=b"null")
    response.json.return_value = None
    get.return_value = response

    result = api_client.get(movie_detail_url(78))

    assert result.status_code == 502
    assert Movie.objects.values().get(tmdb_id=78) == before
    get.assert_called_once()


@patch(TMDB_CLIENT_GET_MOVIE_DETAILS)
def test_detail_returns_404_when_tmdb_has_no_such_film(
    mock_details: Mock, api_client: Client
) -> None:
    mock_details.return_value = create_mock_error_response(status_code=404)

    response = api_client.get(movie_detail_url(999999))

    assert response.status_code == 404
