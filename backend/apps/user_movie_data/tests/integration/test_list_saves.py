"""saving a film can change ordered-list membership along with its other state"""

from collections.abc import Iterator
from datetime import UTC, datetime
from unittest.mock import patch

import pytest
from django.test import Client
from freezegun import freeze_time

from apps.core.models import Movie
from apps.core.tests.test_helpers import authenticate_client, create_user, json_patch
from apps.movie.tests.mock_paths import TMDB_CLIENT_GET_MOVIE_DETAILS
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail
from apps.user_movie_data.models import UserMovieChange, UserMovieData
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

pytestmark = pytest.mark.django_db
URL = "/api/user-movie-data/550"


@pytest.fixture
def signed_in() -> tuple[Client, User]:
    user = create_user()
    client = Client()
    authenticate_client(client, user.username, "testpass123")
    return client, user


@pytest.fixture(autouse=True)
def tmdb() -> Iterator[TMDBStub]:
    stub = TMDBStub()
    stub.add_movie(create_tmdb_movie_detail(550, "Fetched card", "2020-01-01", 8.0))
    with patch(TMDB_CLIENT_GET_MOVIE_DETAILS, side_effect=stub.get_movie_details):
        yield stub


@pytest.fixture(params=("next_up", "favorite"))
def list_name(request: pytest.FixtureRequest) -> str:
    return request.param


def _member(user: User, movie_id: int, list_name: str, rank: int) -> UserMovieData:
    return create_user_movie_data(
        user, create_movie(movie_id), **{f"user_{list_name}": True, f"{list_name}_rank": rank}
    )


def _order(user: User, list_name: str) -> list[int]:
    records = UserMovieData.objects.get_queryset().for_user(user)
    members = records.next_up() if list_name == "next_up" else records.favorites()
    return list(members.values_list("movie_id", flat=True))


@pytest.mark.parametrize("already_has_companion", [False, True])
def test_join_supplies_companion_and_only_records_new_history(
    signed_in: tuple[Client, User], list_name: str, already_has_companion: bool
) -> None:
    client, user = signed_in
    companion, history_field = (
        ("user_on_watchlist", "watchlist") if list_name == "next_up" else ("user_liked", "liked")
    )
    if already_has_companion:
        record = create_user_movie_data(
            user, movie=None, user_watched=list_name == "favorite", **{companion: True}
        )
    else:
        create_movie()
    response = json_patch(client, URL, {f"user_{list_name}": True})

    assert response.status_code == (200 if already_has_companion else 201)
    assert response.json()[f"user_{list_name}"] is True
    assert response.json()[companion] is True
    record = UserMovieData.objects.get(user=user, movie_id=550)
    expected = [] if already_has_companion else [(history_field, True)]
    assert (
        list(UserMovieChange.objects.filter(record=record).values_list("field", "turned_on"))
        == expected
    )

    repeat = json_patch(client, URL, {f"user_{list_name}": True})
    assert repeat.status_code == 200
    assert (
        list(UserMovieChange.objects.filter(record=record).values_list("field", "turned_on"))
        == expected
    )


def test_joining_favorites_leaves_next_up_when_marked_watched(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    target = _member(user, 550, "next_up", 8)
    _member(user, 601, "next_up", 3)

    response = json_patch(client, URL, {"user_favorite": True})

    assert response.status_code == 200
    state = response.json()
    assert state["user_favorite"] is True
    assert state["user_liked"] is True
    assert state["user_watched"] is True
    assert state["user_on_watchlist"] is False
    assert state["user_next_up"] is False
    target.refresh_from_db()
    assert target.next_up_rank == 2
    assert target.favorite_rank == 1
    assert list(UserMovieChange.objects.values_list("field", "turned_on")) == [("liked", True)]


def test_joining_next_up_also_leaves_favorites_when_requested(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    target = _member(user, 550, "favorite", 8)
    _member(user, 601, "favorite", 3)

    response = json_patch(client, URL, {"user_next_up": True, "user_favorite": False})

    assert response.status_code == 200
    state = response.json()
    assert state["user_next_up"] is True
    assert state["user_on_watchlist"] is True
    assert state["user_favorite"] is False
    assert state["user_liked"] is True
    target.refresh_from_db()
    assert target.next_up_rank == 1
    assert target.favorite_rank == 2


@pytest.mark.parametrize(
    ("changes", "watched"),
    [
        ({"user_on_watchlist": False}, False),
        ({"user_liked": True}, True),
        ({"user_rating": 7}, True),
    ],
    ids=["off-watchlist", "liked", "rated"],
)
def test_next_up_leaves_when_a_save_takes_the_film_off_the_watchlist(
    signed_in: tuple[Client, User], changes: dict[str, object], watched: bool
) -> None:
    client, user = signed_in
    target = _member(user, 550, "next_up", 8)

    response = json_patch(client, URL, changes)

    assert response.status_code == 200
    state = response.json()
    assert state["user_watched"] is watched
    assert state["user_on_watchlist"] is False
    assert state["user_next_up"] is False
    target.refresh_from_db()
    assert target.next_up_rank == 1


def test_next_up_keeps_a_film_marked_watched_that_stays_on_the_watchlist(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    target = _member(user, 550, "next_up", 8)

    response = json_patch(client, URL, {"user_watched": True, "user_on_watchlist": True})

    assert response.status_code == 200
    state = response.json()
    assert state["user_watched"] is True
    assert state["user_on_watchlist"] is True
    assert state["user_next_up"] is True
    target.refresh_from_db()
    assert target.next_up_rank == 8


@pytest.mark.parametrize("flag", ["user_liked", "user_watched"], ids=["unliked", "unwatched"])
def test_favorites_leaves_when_a_save_clears_the_like(
    signed_in: tuple[Client, User], flag: str
) -> None:
    client, user = signed_in
    target = _member(user, 550, "favorite", 8)

    response = json_patch(client, URL, {flag: False})

    assert response.status_code == 200
    state = response.json()
    assert state[flag] is False
    assert state["user_liked"] is False
    assert state["user_favorite"] is False
    target.refresh_from_db()
    assert target.favorite_rank == 1


def test_explicit_leave_keeps_its_index_and_closes_the_order_without_writing_other_rows(
    signed_in: tuple[Client, User], list_name: str
) -> None:
    client, user = signed_in
    # creating the target before its tied peers distinguishes film ID from record ID
    with freeze_time("2020-01-01"):
        _member(user, 601, list_name, 4)
        target = _member(user, 550, list_name, 12)
        _member(user, 602, list_name, 12)
        _member(user, 549, list_name, 12)
        _member(create_user(username="other"), 603, list_name, 1)
    other_records = UserMovieData.objects.exclude(pk=target.pk).order_by("pk")
    before = list(other_records.values())
    assert _order(user, list_name) == [601, 549, 550, 602]

    response = json_patch(client, URL, {f"user_{list_name}": False})

    assert response.status_code == 200
    state = response.json()
    assert state[f"user_{list_name}"] is False
    companion = "user_on_watchlist" if list_name == "next_up" else "user_liked"
    assert state[companion] is True
    target.refresh_from_db()
    assert getattr(target, f"{list_name}_rank") == 3
    assert _order(user, list_name) == [601, 549, 602]
    assert list(other_records.values()) == before


def test_later_join_renumbers_members_and_preserves_the_departed_films_number(
    signed_in: tuple[Client, User], list_name: str
) -> None:
    client, user = signed_in
    target = _member(user, 550, list_name, 8)
    remaining = _member(user, 601, list_name, 4)
    newcomer = create_movie(602)

    response = json_patch(client, URL, {f"user_{list_name}": False})

    assert response.status_code == 200
    target.refresh_from_db()
    assert getattr(target, f"{list_name}_rank") == 2
    response = json_patch(
        client, f"/api/user-movie-data/{newcomer.pk}", {f"user_{list_name}": True}
    )
    assert response.status_code == 201
    remaining.refresh_from_db()
    assert getattr(remaining, f"{list_name}_rank") == 1
    assert _order(user, list_name) == [601, 602]
    target.refresh_from_db()
    assert getattr(target, f"{list_name}_rank") == 2


def test_one_save_leaves_both_lists_at_their_own_indexes(signed_in: tuple[Client, User]) -> None:
    client, user = signed_in
    target = create_user_movie_data(
        user, user_next_up=True, next_up_rank=8, user_favorite=True, favorite_rank=12
    )
    _member(user, 601, "next_up", 3)
    _member(user, 602, "favorite", 4)
    _member(user, 603, "favorite", 8)

    response = json_patch(client, URL, {"user_on_watchlist": False, "user_watched": False})

    assert response.status_code == 200
    assert response.json()["user_next_up"] is False
    assert response.json()["user_favorite"] is False
    target.refresh_from_db()
    assert target.next_up_rank == 2
    assert target.favorite_rank == 3


@pytest.mark.parametrize(
    ("position", "expected"),
    [
        (1, [550, 601, 602, 603]),
        (2, [601, 550, 602, 603]),
        (10**20, [601, 602, 603, 550]),
        (None, [601, 602, 603, 550]),
    ],
    ids=["first", "middle", "past-end", "omitted"],
)
def test_join_inserts_at_requested_place_without_touching_other_films(
    signed_in: tuple[Client, User], list_name: str, position: int | None, expected: list[int]
) -> None:
    client, user = signed_in
    other_user = create_user(username="other")
    # create tied ranks out of film-ID order to verify how an index is interpreted
    members = [
        _member(user, 602, list_name, 4),
        _member(user, 601, list_name, 4),
        _member(user, 603, list_name, 9),
    ]
    target = create_movie()
    for movie in (target, members[0].movie):
        create_user_movie_data(
            other_user, movie, **{f"user_{list_name}": True, f"{list_name}_rank": 7}
        )
    other_records = UserMovieData.objects.filter(user=other_user).order_by("pk")
    other_before = list(other_records.values())
    untouched = {record.pk: record.updated_at for record in members}
    payload: dict[str, object] = {f"user_{list_name}": True}
    if position is not None:
        payload[f"{list_name}_position"] = position

    response = json_patch(client, URL, payload)

    assert response.status_code == 201
    assert _order(user, list_name) == expected
    assert list(other_records.values()) == other_before
    assert (
        dict(UserMovieData.objects.filter(pk__in=untouched).values_list("pk", "updated_at"))
        == untouched
    )


@pytest.mark.parametrize(
    "position",
    [0, -2, 1.5, True, None, "first", "1", 1.0],
    ids=["zero", "negative", "fraction", "boolean", "null", "text", "numeric-text", "float"],
)
def test_position_requires_a_positive_integer(
    signed_in: tuple[Client, User], list_name: str, position: object, tmdb: TMDBStub
) -> None:
    client, _ = signed_in
    response = json_patch(
        client, URL, {f"user_{list_name}": True, f"{list_name}_position": position}
    )

    assert response.status_code == 422
    assert "detail" in response.json()
    assert tmdb.requested_ids == []
    assert not Movie.objects.exists()
    assert not UserMovieData.objects.exists()


@pytest.mark.parametrize(
    ("payload", "detail"),
    [
        (
            {"user_next_up": True, "user_on_watchlist": False},
            "Next Up requires a film on the watchlist.",
        ),
        (
            {"user_favorite": True, "user_liked": False},
            "Favorites requires a liked film.",
        ),
        (
            {"user_favorite": True, "user_watched": False},
            "A like requires a watched movie",
        ),
    ],
    ids=["off-watchlist", "unliked", "unwatched"],
)
def test_contradictory_flags_are_refused_before_tmdb(
    signed_in: tuple[Client, User], tmdb: TMDBStub, payload: dict[str, object], detail: str
) -> None:
    client, _ = signed_in
    response = json_patch(client, URL, payload)

    assert response.status_code == 400
    assert response.json() == {"detail": detail}
    assert tmdb.requested_ids == []
    assert not Movie.objects.exists()
    assert not UserMovieData.objects.exists()


@pytest.mark.parametrize("flag", [None, False], ids=["omitted", "false"])
def test_position_without_true_flag_is_refused_before_tmdb(
    signed_in: tuple[Client, User], list_name: str, flag: bool | None, tmdb: TMDBStub
) -> None:
    client, _ = signed_in
    payload: dict[str, object] = {f"{list_name}_position": 1, "user_rating": 7}
    if flag is not None:
        payload[f"user_{list_name}"] = flag

    response = json_patch(client, URL, payload)

    assert response.status_code == 400
    assert "detail" in response.json()
    assert tmdb.requested_ids == []
    assert not Movie.objects.exists()
    assert not UserMovieData.objects.exists()


@pytest.mark.parametrize(
    ("member", "position"),
    [(False, None), (True, None), (True, 1)],
    ids=["unlisted", "listed-without-position", "listed-with-position"],
)
def test_unchanged_flag_preserves_order_and_other_save_fields_apply(
    signed_in: tuple[Client, User], list_name: str, member: bool, position: int | None
) -> None:
    client, user = signed_in
    _member(user, 601, list_name, 1)
    # an unlisted film may already have a kept rank
    target = create_user_movie_data(
        user,
        movie=None,
        user_watched=True,
        **{f"user_{list_name}": member, f"{list_name}_rank": 8},
    )
    payload: dict[str, object] = {f"user_{list_name}": member, "user_rating": 7}
    if position is not None:
        payload[f"{list_name}_position"] = position

    response = json_patch(client, URL, payload)

    assert response.status_code == 200
    assert response.json()[f"user_{list_name}"] is member
    assert response.json()["user_rating"] == 7
    assert _order(user, list_name) == ([601, 550] if member else [601])
    target.refresh_from_db()
    assert getattr(target, f"{list_name}_rank") == 8
    assert list(UserMovieChange.objects.values_list("field", "turned_on")) == [("rating", True)]


def _fill_list(user: User, list_name: str, films: int = 10) -> None:
    for rank in range(1, films + 1):
        _member(user, 600 + rank, list_name, rank)


def test_undo_rejoins_at_its_kept_number_after_renumbering(
    signed_in: tuple[Client, User], list_name: str
) -> None:
    client, user = signed_in
    target = _member(user, 550, list_name, 8)
    _member(user, 601, list_name, 4)
    _member(user, 602, list_name, 12)
    create_movie(603)
    assert json_patch(client, URL, {f"user_{list_name}": False}).status_code == 200
    assert (
        json_patch(
            client,
            "/api/user-movie-data/603",
            {f"user_{list_name}": True, f"{list_name}_position": 1},
        ).status_code
        == 201
    )
    assert _order(user, list_name) == [603, 601, 602]

    response = json_patch(client, URL, {f"user_{list_name}": True, "undo": True})

    assert response.status_code == 200
    assert _order(user, list_name) == [603, 550, 601, 602]
    target.refresh_from_db()
    assert getattr(target, f"{list_name}_rank") == 2
    assert response.json()["before"][f"user_{list_name}"] is False
    assert response.json()["full_lists"] == []


@pytest.mark.parametrize(
    ("kept_rank", "undo", "position", "expected"),
    [
        (8, True, None, [601, 602, 550]),
        (None, True, None, [601, 602, 550]),
        (1, False, None, [601, 602, 550]),
        (1, False, 2, [601, 550, 602]),
        (1, True, 2, [601, 550, 602]),
    ],
    ids=["shorter-list", "no-kept-number", "ordinary", "ordinary-position", "undo-position"],
)
def test_join_uses_the_end_or_supplied_position(
    signed_in: tuple[Client, User],
    list_name: str,
    kept_rank: int | None,
    undo: bool,
    position: int | None,
    expected: list[int],
) -> None:
    client, user = signed_in
    create_user_movie_data(user, movie=None, **{f"{list_name}_rank": kept_rank})
    _member(user, 601, list_name, 4)
    _member(user, 602, list_name, 8)
    payload: dict[str, object] = {f"user_{list_name}": True, "undo": undo}
    if position is not None:
        payload[f"{list_name}_position"] = position

    response = json_patch(client, URL, payload)

    assert response.status_code == 200
    assert _order(user, list_name) == expected


@pytest.mark.parametrize("films", [10, 12], ids=["full", "over-full"])
def test_undo_into_full_list_restores_other_fields(
    signed_in: tuple[Client, User], list_name: str, films: int
) -> None:
    client, user = signed_in
    target = create_user_movie_data(user, movie=None, **{f"{list_name}_rank": 3})
    _fill_list(user, list_name, films)
    original_order = _order(user, list_name)
    companion, full_name = (
        ("user_on_watchlist", "next_up") if list_name == "next_up" else ("user_liked", "favorites")
    )

    response = json_patch(
        client, URL, {f"user_{list_name}": True, companion: True, "user_rating": 7, "undo": True}
    )

    assert response.status_code == 200
    state = response.json()
    assert state["full_lists"] == [full_name]
    assert state[companion] is True
    assert state["user_rating"] == 7
    assert state[f"user_{list_name}"] is False
    assert _order(user, list_name) == original_order
    target.refresh_from_db()
    assert getattr(target, f"{list_name}_rank") == 3


def test_undo_naming_only_the_watchlist_restores_a_ranked_film_to_the_pool(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    target = _member(user, 550, "next_up", 1)
    assert json_patch(client, URL, {"user_on_watchlist": False}).status_code == 200

    response = json_patch(client, URL, {"user_on_watchlist": True, "undo": True})

    assert response.status_code == 200
    assert response.json()["user_on_watchlist"] is True
    assert response.json()["user_next_up"] is False
    assert _order(user, "next_up") == []
    target.refresh_from_db()
    assert target.next_up_rank == 1


def test_undo_after_record_deletion_rejoins_both_lists_as_new(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    with freeze_time("2020-01-01"):
        deleted = create_user_movie_data(user, user_next_up=True, user_favorite=True)
    _member(user, 601, "next_up", 1)
    _member(user, 602, "favorite", 1)
    assert client.delete(URL).status_code == 204

    restored_at = datetime.now(UTC)
    with freeze_time(restored_at):
        response = json_patch(
            client, URL, {"user_next_up": True, "user_favorite": True, "undo": True}
        )

    assert response.status_code == 201
    assert _order(user, "next_up") == [601, 550]
    assert _order(user, "favorite") == [602, 550]
    record = UserMovieData.objects.get(user=user, movie_id=550)
    assert record.pk != deleted.pk
    assert (
        record.watchlist_added_at
        == record.liked_added_at
        == record.watched_added_at
        == restored_at
    )


def test_undo_rejoins_next_up_when_favorites_is_full(signed_in: tuple[Client, User]) -> None:
    client, user = signed_in
    target = create_user_movie_data(user, next_up_rank=1, favorite_rank=1)
    _member(user, 801, "next_up", 1)
    _fill_list(user, "favorite")

    response = json_patch(
        client,
        URL,
        {"user_next_up": True, "user_favorite": True, "user_liked": True, "undo": True},
    )

    assert response.status_code == 200
    assert response.json()["full_lists"] == ["favorites"]
    assert response.json()["user_next_up"] is True
    assert response.json()["user_favorite"] is False
    assert response.json()["user_liked"] is True
    assert _order(user, "next_up") == [550, 801]
    target.refresh_from_db()
    assert target.favorite_rank == 1


def test_list_takes_a_tenth_film(signed_in: tuple[Client, User], list_name: str) -> None:
    client, user = signed_in
    _fill_list(user, list_name, 9)
    create_movie()

    response = json_patch(client, URL, {f"user_{list_name}": True})

    assert response.status_code == 201
    assert response.json()[f"user_{list_name}"] is True
    assert response.json()["full_lists"] == []
    assert _order(user, list_name) == [*range(601, 610), 550]


@pytest.mark.parametrize("position", [None, 1], ids=["last", "placed"])
@pytest.mark.parametrize("films", [10, 12], ids=["full", "over-full"])
def test_full_next_up_puts_the_film_on_the_watchlist_alone(
    signed_in: tuple[Client, User], films: int, position: int | None
) -> None:
    client, user = signed_in
    _fill_list(user, "next_up", films)
    payload: dict[str, object] = {"user_next_up": True}
    if position is not None:
        payload["next_up_position"] = position

    response = json_patch(client, URL, payload)

    assert response.status_code == 201
    state = response.json()
    assert state["full_lists"] == ["next_up"]
    assert state["user_next_up"] is False
    assert state["user_on_watchlist"] is True
    assert _order(user, "next_up") == list(range(601, 601 + films))
    record = UserMovieData.objects.get(user=user, movie_id=550)
    assert record.next_up_rank is None
    assert record.watchlist_added_at is not None
    assert list(UserMovieChange.objects.values_list("record", "field", "turned_on")) == [
        (record.pk, "watchlist", True)
    ]


def test_full_next_up_leaves_a_watchlist_film_as_it_was(signed_in: tuple[Client, User]) -> None:
    client, user = signed_in
    _fill_list(user, "next_up")
    with freeze_time("2020-01-01"):
        create_user_movie_data(user, user_on_watchlist=True, next_up_rank=3)
    records = UserMovieData.objects.filter(user=user).order_by("pk")
    unchanged = ("user_on_watchlist", "watchlist_added_at", "user_next_up", "next_up_rank")
    before = list(records.values(*unchanged))

    response = json_patch(client, URL, {"user_next_up": True})

    assert response.status_code == 200
    assert response.json()["full_lists"] == ["next_up"]
    assert response.json()["user_next_up"] is False
    assert response.json()["before"]["user_on_watchlist"] is True
    assert list(records.values(*unchanged)) == before
    assert not UserMovieChange.objects.exists()


def test_full_next_up_saves_the_other_fields_sent_with_it(signed_in: tuple[Client, User]) -> None:
    client, user = signed_in
    _fill_list(user, "next_up")

    response = json_patch(client, URL, {"user_next_up": True, "user_rating": 7})

    assert response.status_code == 201
    state = response.json()
    assert state["full_lists"] == ["next_up"]
    assert state["user_next_up"] is False
    assert state["user_on_watchlist"] is True
    assert state["user_rating"] == 7
    assert state["user_watched"] is True


@pytest.mark.parametrize("films", [10, 12], ids=["full", "over-full"])
@pytest.mark.parametrize("stored", ["record", "card", "neither"])
def test_full_favorites_refuses_the_entire_save(
    signed_in: tuple[Client, User], stored: str, films: int, tmdb: TMDBStub
) -> None:
    client, user = signed_in
    _fill_list(user, "favorite", films)
    if stored == "record":
        create_user_movie_data(user, user_watched=True, user_rating=4)
    elif stored == "card":
        create_movie()
    records = UserMovieData.objects.filter(user=user).order_by("pk")
    before = list(records.values())

    response = json_patch(
        client, URL, {"user_favorite": True, "favorite_position": 1, "user_rating": 7}
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Favorites is full."}
    assert tmdb.requested_ids == ([550] if stored == "neither" else [])
    assert Movie.objects.filter(pk=550).exists()
    assert list(records.values()) == before
    assert not UserMovieChange.objects.exists()


@pytest.mark.parametrize("ranked", [1, 10], ids=["next-up-has-room", "both-full"])
def test_joining_two_lists_is_refused_when_favorites_is_full(
    signed_in: tuple[Client, User], ranked: int
) -> None:
    client, user = signed_in
    _fill_list(user, "favorite")
    for rank in range(1, ranked + 1):
        _member(user, 800 + rank, "next_up", rank)
    records = UserMovieData.objects.filter(user=user).order_by("pk")
    before = list(records.values())

    response = json_patch(
        client, URL, {"user_next_up": True, "next_up_position": 1, "user_favorite": True}
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Favorites is full."}
    assert Movie.objects.filter(pk=550).exists()
    assert list(records.values()) == before
    assert not UserMovieChange.objects.exists()


def test_joining_two_lists_joins_favorites_when_next_up_is_full(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    _fill_list(user, "next_up")
    _member(user, 801, "favorite", 1)

    response = json_patch(client, URL, {"user_next_up": True, "user_favorite": True})

    assert response.status_code == 201
    state = response.json()
    assert state["full_lists"] == ["next_up"]
    assert state["user_next_up"] is False
    assert state["user_on_watchlist"] is True
    assert state["user_favorite"] is True
    assert _order(user, "next_up") == list(range(601, 611))
    assert _order(user, "favorite") == [801, 550]


@pytest.mark.parametrize("undo", [False, True], ids=["save", "undo"])
def test_a_list_over_ten_takes_a_film_once_it_holds_nine(
    signed_in: tuple[Client, User], list_name: str, undo: bool
) -> None:
    client, user = signed_in
    _fill_list(user, list_name, 12)
    create_movie()

    def join() -> bool:
        response = json_patch(client, URL, {f"user_{list_name}": True, "undo": undo})
        refused = list_name == "favorite" and response.status_code == 409
        return not refused and response.json()[f"user_{list_name}"]

    for leaving in (612, 611):
        left = json_patch(client, f"/api/user-movie-data/{leaving}", {f"user_{list_name}": False})
        assert left.status_code == 200
        assert join() is False
        assert _order(user, list_name) == list(range(601, leaving))
    json_patch(client, "/api/user-movie-data/610", {f"user_{list_name}": False})

    assert join() is True
    assert _order(user, list_name) == [*range(601, 610), 550]
