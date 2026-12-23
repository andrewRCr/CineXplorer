"""an authenticated move changes the order of one list"""

from collections.abc import Iterator
from datetime import UTC, date, datetime
from unittest.mock import patch

import pytest
from django.test import Client

from apps.core.tests.test_helpers import authenticate_client, create_user, json_put
from apps.movie.tests.mock_paths import TMDB_CLIENT_GET
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry
from apps.user_movie_data.schemas import UserMovieDataSchema
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

pytestmark = pytest.mark.django_db
RECORD_URL = "/api/user-movie-data/550"
MOVE_URL = f"{RECORD_URL}/place"


@pytest.fixture
def signed_in() -> tuple[Client, User]:
    user = create_user()
    client = Client()
    authenticate_client(client, user.username, "testpass123")
    return client, user


@pytest.fixture(params=["next_up", "favorites"])
def list_name(request: pytest.FixtureRequest) -> str:
    return request.param


@pytest.fixture(autouse=True)
def tmdb() -> Iterator[TMDBStub]:
    stub = TMDBStub()
    stub.add_movie(create_tmdb_movie_detail(550, "Stored card", "2020-01-01", 8.0))
    with patch(TMDB_CLIENT_GET, side_effect=stub.get):
        yield stub
    assert stub.requested_endpoints == []


@pytest.fixture
def listed_films(signed_in: tuple[Client, User]) -> list[UserMovieData]:
    _, user = signed_in
    # gaps can remain after leaves. Favorites and Next Up start in different orders.
    return [
        create_user_movie_data(
            user,
            create_movie(movie_id),
            user_next_up=True,
            next_up_rank=rank * 2,
            user_favorite=True,
            favorite_rank=favorite_rank,
            user_rating=7,
        )
        for rank, (movie_id, favorite_rank) in enumerate(
            ((551, 8), (550, 4), (552, 6), (553, 2)), start=1
        )
    ]


def _places(user: User, list_name: str) -> list[tuple[int, int]]:
    records = UserMovieData.objects.get_queryset().for_user(user)
    if list_name == "next_up":
        return list(records.next_up().values_list("movie_id", "next_up_rank"))
    return list(records.favorites().values_list("movie_id", "favorite_rank"))


@pytest.mark.parametrize("position", [1, 3, 4, 50], ids=["start", "middle", "end", "past-end"])
def test_move_renumbers_members_and_returns_the_film(
    signed_in: tuple[Client, User],
    list_name: str,
    listed_films: list[UserMovieData],
    position: int,
) -> None:
    client, user = signed_in
    day = date(2024, 2, 1)
    UserMovieEntry.objects.create(record=listed_films[1], watched_on=day, made_on=day)
    expected_record = client.get(RECORD_URL).json()
    expected_order = [movie_id for movie_id, _ in _places(user, list_name) if movie_id != 550]
    expected_order.insert(position - 1, 550)

    response = json_put(client, MOVE_URL, {"list": list_name, "position": position})

    assert response.status_code == 200
    assert response.json() == expected_record
    assert UserMovieDataSchema.model_validate_json(response.content).last_logged_on == day
    assert _places(user, list_name) == list(zip(expected_order, range(1, 5), strict=True))


def test_move_reorders_a_list_over_ten(signed_in: tuple[Client, User], list_name: str) -> None:
    client, user = signed_in
    flag = "next_up" if list_name == "next_up" else "favorite"
    for rank, movie_id in enumerate([*range(601, 612), 550], start=1):
        create_user_movie_data(
            user, create_movie(movie_id), **{f"user_{flag}": True, f"{flag}_rank": rank}
        )

    response = json_put(client, MOVE_URL, {"list": list_name, "position": 2})

    assert response.status_code == 200
    expected_order = [601, 550, *range(602, 612)]
    assert _places(user, list_name) == list(zip(expected_order, range(1, 13), strict=True))


@pytest.mark.usefixtures("listed_films")
@pytest.mark.parametrize(
    "fields",
    [
        ("user_watched", "user_on_watchlist", "user_liked", "user_next_up", "user_favorite"),
        ("watched_added_at", "watchlist_added_at", "liked_added_at", "created_at"),
        ("updated_at",),
        ("user_rating",),
    ],
    ids=["flags", "join-times", "updated-at", "rating"],
)
def test_move_preserves_record_fields(
    signed_in: tuple[Client, User], list_name: str, fields: tuple[str, ...]
) -> None:
    client, user = signed_in
    records = UserMovieData.objects.filter(user=user).order_by("pk")
    before = list(records.values_list("movie_id", *fields))

    response = json_put(client, MOVE_URL, {"list": list_name, "position": 1})

    assert response.status_code == 200
    assert list(records.values_list("movie_id", *fields)) == before


def test_move_preserves_history(
    signed_in: tuple[Client, User], list_name: str, listed_films: list[UserMovieData]
) -> None:
    client, _ = signed_in
    day = date(2024, 2, 1)
    UserMovieEntry.objects.create(record=listed_films[1], watched_on=day, made_on=day)
    UserMovieChange.objects.create(
        record=listed_films[1],
        field="liked",
        turned_on=True,
        from_entry=False,
        made_on=day,
        created_at=datetime(2024, 2, 1, tzinfo=UTC),
    )
    entries = list(UserMovieEntry.objects.values())
    changes = list(UserMovieChange.objects.values())

    response = json_put(client, MOVE_URL, {"list": list_name, "position": 1})

    assert response.status_code == 200
    assert list(UserMovieEntry.objects.values()) == entries
    assert list(UserMovieChange.objects.values()) == changes


@pytest.mark.usefixtures("listed_films")
def test_move_leaves_the_other_list_in_its_existing_order(
    signed_in: tuple[Client, User], list_name: str
) -> None:
    client, user = signed_in
    other_list = "favorites" if list_name == "next_up" else "next_up"
    before = _places(user, other_list)

    response = json_put(client, MOVE_URL, {"list": list_name, "position": 1})

    assert response.status_code == 200
    assert _places(user, other_list) == before


@pytest.mark.parametrize("record_owner", ["self", "nobody", "other"])
def test_move_refuses_a_film_outside_the_users_list(
    signed_in: tuple[Client, User], list_name: str, record_owner: str
) -> None:
    client, user = signed_in
    if record_owner == "self":
        create_user_movie_data(user)
    elif record_owner == "other":
        create_user_movie_data(
            create_user(username="other"), user_next_up=True, user_favorite=True
        )
    before = list(UserMovieData.objects.values())

    response = json_put(client, MOVE_URL, {"list": list_name, "position": 1})

    assert response.status_code == 409
    detail = response.json()["detail"]
    assert ("Next Up" if list_name == "next_up" else "Favorites") in detail
    assert list(UserMovieData.objects.values()) == before


@pytest.mark.parametrize(
    "position",
    [0, 1.5, 2.0, "2", "top", True],
    ids=["zero", "fraction", "float", "numeric-text", "text", "boolean"],
)
def test_move_rejects_invalid_positions(
    signed_in: tuple[Client, User], list_name: str, position: object
) -> None:
    client, _ = signed_in
    response = json_put(client, MOVE_URL, {"list": list_name, "position": position})
    assert response.status_code == 422


def test_move_rejects_an_unknown_list(signed_in: tuple[Client, User]) -> None:
    client, _ = signed_in
    response = json_put(client, MOVE_URL, {"list": "watchlist", "position": 1})
    assert response.status_code == 422


def test_move_requires_authentication(list_name: str) -> None:
    response = json_put(Client(), MOVE_URL, {"list": list_name, "position": 1})
    assert response.status_code == 401
