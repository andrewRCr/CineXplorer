"""exercise a person's page through the public API"""

from __future__ import annotations

from datetime import timedelta
from typing import cast

import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client
from django.urls import get_resolver
from django.utils import timezone
from freezegun import freeze_time

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tests.test_helpers import create_user
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data

pytestmark = pytest.mark.django_db

PERSON_ID = 71001
FILM_ID = 81001
URL = f"/api/people/{PERSON_ID}"
UPSTREAM_TEXT = "private upstream diagnostic"


def film_credit(**overrides: object) -> dict[str, object]:
    return {
        "id": FILM_ID,
        "title": "The Glass Orchard",
        "poster_path": "/orchard.jpg",
        "backdrop_path": "/orchard-wide.jpg",
        "release_date": "2020-11-10",
        "vote_average": 7.5,
        "vote_count": 100,
        "genre_ids": [18],
        "overview": "A gardener inherits an orchard.",
        "character": "Mira",
        "order": 0,
        **overrides,
    }


@pytest.fixture
def person_requests() -> list[tuple[str, dict[str, object] | None]]:
    return []


@pytest.fixture
def tmdb_person(
    monkeypatch: pytest.MonkeyPatch,
    person_requests: list[tuple[str, dict[str, object] | None]],
) -> ApiResponse:
    response = ApiResponse(
        status_code=200,
        data={
            "id": PERSON_ID,
            "name": "Ada Marlow",
            "movie_credits": {"cast": [film_credit()], "crew": []},
        },
    )

    def respond(
        _client: TMDBApiClient, endpoint: str, params: dict[str, object] | None = None
    ) -> ApiResponse:
        person_requests.append((endpoint, params))
        return response

    monkeypatch.setattr(TMDBApiClient, "get", respond)
    return response


def test_person_reply_includes_their_films_and_wikipedia_credit(
    api_client: Client,
    tmdb_person: ApiResponse,
    person_requests: list[tuple[str, dict[str, object] | None]],
) -> None:
    tmdb_person.data = {
        "id": PERSON_ID,
        "name": "Ada Marlow",
        "adult": True,
        "profile_path": "/ada.jpg",
        "birthday": "1930-04-19",
        "place_of_birth": "Ashford",
        "deathday": "2022-03-12",
        "biography": 'Ada made films.\nSource: Article "Ada Marlow" from Wikipedia',
        "movie_credits": {
            "cast": [film_credit(), film_credit(id=FILM_ID + 1, adult=True)],
            "crew": [film_credit(job="Director")],
        },
    }

    response = api_client.get(URL)

    assert response.status_code == 200
    assert response.json() == {
        "id": PERSON_ID,
        "name": "Ada Marlow",
        "profile_path": "/ada.jpg",
        "birthday": "1930-04-19",
        "place_of_birth": "Ashford",
        "deathday": "2022-03-12",
        "biography": "Ada made films.",
        "wikipedia": {"article": "Ada Marlow", "license_version": "4.0"},
        "roles": ["actor", "director"],
        "known_for": [],
        "films": [
            {
                "tmdb_id": FILM_ID,
                "title": "The Glass Orchard",
                "poster_path": "/orchard.jpg",
                "backdrop_path": "/orchard-wide.jpg",
                "backdrop_aim": None,
                "release_date": "2020-11-10",
                "vote_average": 7.5,
                "vote_count": 100,
                "runtime": None,
                "genre_ids": [18],
                "overview": "A gardener inherits an orchard.",
                "user_movie_data": None,
                "roles": ["actor", "director"],
                "characters": ["Mira"],
                "released": True,
            }
        ],
    }
    assert person_requests == [(f"person/{PERSON_ID}", {"append_to_response": "movie_credits"})]


def test_known_for_contains_film_ids_in_ranked_order(
    api_client: Client, tmdb_person: ApiResponse
) -> None:
    tmdb_person.data = {
        "id": PERSON_ID,
        "name": "Ada Marlow",
        "biography": "From Wikipedia: Ada made films.",
        "movie_credits": {
            "cast": [film_credit(id=FILM_ID + index, vote_count=index) for index in range(13)],
            "crew": [],
        },
    }

    response = api_client.get(URL)

    assert response.status_code == 200
    body = response.json()
    assert body.get("known_for") == list(range(FILM_ID + 12, FILM_ID + 2, -1))
    assert body["biography"] == "Ada made films."
    assert body["wikipedia"] == {"article": None, "license_version": "4.0"}


@pytest.mark.parametrize(
    "optional",
    [{}, dict.fromkeys(("id", "biography", "profile_path", "birthday", "deathday"))],
    ids=["missing", "null"],
)
def test_person_without_films_or_optional_details(
    api_client: Client, tmdb_person: ApiResponse, optional: dict[str, object]
) -> None:
    tmdb_person.data = {
        "name": "Ada Marlow",
        "movie_credits": {"cast": [], "crew": []},
        **optional,
    }

    response = api_client.get(URL)

    assert response.status_code == 200
    assert response.json() == {
        "id": PERSON_ID,
        "name": "Ada Marlow",
        "profile_path": None,
        "birthday": None,
        "place_of_birth": None,
        "deathday": None,
        "biography": "",
        "wikipedia": None,
        "roles": [],
        "known_for": [],
        "films": [],
    }


@pytest.mark.parametrize("visitor", ["owner", "other", "anonymous"])
@pytest.mark.usefixtures("tmdb_person")
def test_person_films_include_only_the_visitors_marks(api_client: Client, visitor: str) -> None:
    owner = create_user()
    movie = create_movie(tmdb_id=FILM_ID)
    create_user_movie_data(
        user=owner, movie=movie, user_watched=True, user_on_watchlist=True, user_liked=True
    )
    if visitor == "owner":
        api_client.force_login(cast(AbstractBaseUser, owner))
    elif visitor == "other":
        api_client.force_login(cast(AbstractBaseUser, create_user(username="other")))

    response = api_client.get(URL)

    assert response.status_code == 200
    films = response.json().get("films", [])
    assert [film["tmdb_id"] for film in films] == [FILM_ID]
    [film] = films
    assert film["roles"] == ["actor"]
    assert film["characters"] == ["Mira"]
    assert film["released"] is True
    expected = {
        "tmdb_id": FILM_ID,
        "user_watched": True,
        "user_on_watchlist": True,
        "user_liked": True,
        "user_next_up": False,
        "user_favorite": False,
        "user_rating": None,
        "has_entries": False,
        "last_logged_on": None,
    }
    assert film["user_movie_data"] == (expected if visitor == "owner" else None)


def test_film_is_released_at_midnight_utc(api_client: Client, tmdb_person: ApiResponse) -> None:
    tmdb_person.data = {
        "id": PERSON_ID,
        "name": "Ada Marlow",
        "movie_credits": {
            "cast": [
                film_credit(release_date="2026-11-11"),
                film_credit(id=FILM_ID + 1, release_date=None),
                film_credit(id=FILM_ID + 2, release_date="", order=None),
            ],
            "crew": [],
        },
    }
    get_resolver().resolve(URL)
    with timezone.override("America/Chicago"), freeze_time("2026-11-10 23:59:59") as clock:
        before = api_client.get(URL)
        clock.tick(delta=timedelta(seconds=1))
        after = api_client.get(URL)

    assert before.status_code == after.status_code == 200
    assert [film["released"] for film in before.json().get("films", [])] == [False]
    assert [film["released"] for film in after.json().get("films", [])] == [True]


@pytest.mark.parametrize(
    ("upstream", "status", "detail"),
    [
        (404, 404, "Resource not found"),
        (400, 400, "Invalid request"),
        (429, 503, "External API is busy, please try again later"),
        (504, 504, "External API timed out"),
        (500, 502, "External API error"),
    ],
)
def test_upstream_failures_have_fixed_client_errors(
    api_client: Client, tmdb_person: ApiResponse, upstream: int, status: int, detail: str
) -> None:
    tmdb_person.status_code = upstream
    tmdb_person.data = {"status_code": 34, "status_message": UPSTREAM_TEXT, "success": False}
    tmdb_person.error_message = UPSTREAM_TEXT

    response = api_client.get(URL)

    assert response.status_code == status
    assert response.json() == {"detail": detail}


@pytest.mark.parametrize(
    "payload",
    [
        {"movie_credits": {"cast": [], "crew": []}},
        {"name": "", "movie_credits": {"cast": [], "crew": []}},
        {"name": " \t", "movie_credits": {"cast": [], "crew": []}},
        {"name": UPSTREAM_TEXT, "movie_credits": {"cast": []}},
        {"name": UPSTREAM_TEXT, "movie_credits": {"crew": []}},
        {
            "name": UPSTREAM_TEXT,
            "movie_credits": {"cast": [{"title": UPSTREAM_TEXT}], "crew": []},
        },
        {"name": UPSTREAM_TEXT, "movie_credits": {"cast": [], "crew": [{"id": FILM_ID}]}},
        {
            "name": UPSTREAM_TEXT,
            "birthday": UPSTREAM_TEXT,
            "movie_credits": {"cast": [], "crew": []},
        },
        {
            "name": UPSTREAM_TEXT,
            "movie_credits": {
                "cast": [film_credit(release_date=UPSTREAM_TEXT, adult=True)],
                "crew": [],
            },
        },
        {
            "name": UPSTREAM_TEXT,
            "movie_credits": {"cast": [film_credit(vote_count="100")], "crew": []},
        },
    ],
    ids=[
        "missing-name",
        "empty-name",
        "blank-name",
        "missing-crew",
        "missing-cast",
        "missing-film-id",
        "missing-film-title",
        "invalid-birthday",
        "invalid-release-date-on-filtered-credit",
        "wrong-vote-count-type",
    ],
)
def test_invalid_person_reply_fails_the_whole_read(
    api_client: Client, tmdb_person: ApiResponse, payload: dict[str, object]
) -> None:
    tmdb_person.data = {"id": PERSON_ID, **payload}

    response = api_client.get(URL)

    assert response.status_code == 502
    assert UPSTREAM_TEXT not in response.content.decode()
