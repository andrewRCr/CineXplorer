"""A repeated film control can restore the last mark and erase its History."""

import json
from collections.abc import Iterator
from copy import deepcopy
from datetime import UTC, date, datetime, timedelta
from uuid import uuid4

import pytest
from django.conf import settings
from django.core.cache import cache, caches
from django.test import Client, override_settings
from django.urls import get_resolver
from freezegun import freeze_time
from freezegun.api import FrozenDateTimeFactory

from apps.core.tests.test_helpers import (
    authenticate_client,
    closed_local_port,
    create_user,
    json_patch,
    json_post,
    json_put,
)
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

pytestmark = pytest.mark.django_db

URL = "/api/user-movie-data/550"
ENTRIES = f"{URL}/entries"
OLD_TIME = datetime(2025, 1, 1, tzinfo=UTC)
STATE_FIELDS = (
    "user_watched",
    "user_on_watchlist",
    "user_liked",
    "user_rating",
    "user_next_up",
    "user_favorite",
)
DETAIL_FIELDS = (
    "watched_added_at",
    "watchlist_added_at",
    "liked_added_at",
    "next_up_rank",
    "favorite_rank",
)
ENTRY_WRITE: dict[str, object] = {"review": "A log", "liked": True, "time_zone": "UTC"}


@pytest.fixture(autouse=True)
def clock() -> Iterator[FrozenDateTimeFactory]:
    get_resolver().resolve("/api/csrf/")
    caches = deepcopy(settings.CACHES)
    caches["default"]["KEY_PREFIX"] = f"film-mark-test-{uuid4().hex}"
    with override_settings(CACHES=caches), freeze_time("2026-11-10 12:00:00") as frozen:
        yield frozen


def _client(user: User) -> Client:
    client = Client()
    authenticate_client(client, user.username, "testpass123")
    return client


@pytest.fixture
def signed_in() -> tuple[Client, User]:
    user = create_user()
    return _client(user), user


def _press(
    client: Client, field: str, value: object, *, url: str = URL, status: int = 200
) -> dict[str, object]:
    response = json_patch(client, url, {"press": True, field: value})
    assert response.status_code == status, response.content
    return response.json()


def _state(record: UserMovieData) -> dict[str, object]:
    return {field: getattr(record, field) for field in STATE_FIELDS}


def _details(record: UserMovieData) -> dict[str, object]:
    return {field: getattr(record, field) for field in DETAIL_FIELDS}


def _history(record: UserMovieData) -> list[tuple[str, bool, int | None]]:
    return list(
        UserMovieChange.objects.filter(record=record)
        .order_by("pk")
        .values_list("field", "turned_on", "rating")
    )


def _next_up(user: User) -> list[int]:
    return list(
        UserMovieData.objects.get_queryset()
        .for_user(user)
        .next_up()
        .values_list("movie_id", flat=True)
    )


@pytest.mark.parametrize(
    "fields",
    [
        pytest.param({"user_liked": True, "user_watched": True}, id="two-fields"),
        pytest.param({"user_next_up": True}, id="next-up"),
        pytest.param({"user_favorite": True, "favorite_position": 1}, id="position"),
        pytest.param({"user_liked": True, "unrecognized": True}, id="unknown-field"),
        pytest.param({"user_liked": True, "undo": True}, id="undo"),
    ],
)
def test_press_rejects_an_invalid_payload(
    signed_in: tuple[Client, User], fields: dict[str, object]
) -> None:
    client, user = signed_in
    create_movie()
    response = json_patch(client, URL, {"press": True, **fields})
    assert response.status_code == 400
    assert not UserMovieData.objects.filter(user=user).exists()


def test_press_accepts_time_zone_and_saves_without_a_mark(signed_in: tuple[Client, User]) -> None:
    client, user = signed_in
    create_movie()
    response = json_patch(
        client, URL, {"press": True, "user_liked": True, "time_zone": "Pacific/Kiritimati"}
    )
    assert response.status_code == 201
    assert response.json()["reversed"] is False
    record = UserMovieData.objects.get(user=user, movie_id=550)
    assert record.user_liked
    assert record.user_watched
    change = UserMovieChange.objects.get(record=record)
    assert (change.field, change.made_on) == ("liked", date(2026, 11, 11))


@pytest.mark.parametrize(
    ("field", "value", "initial", "changes"),
    [
        pytest.param(
            "user_liked",
            True,
            {"user_next_up": True, "liked_added_at": OLD_TIME},
            [("liked", True, None)],
            id="like",
        ),
        pytest.param(
            "user_watched",
            False,
            {"user_favorite": True, "liked_added_at": OLD_TIME},
            [("watched", False, None), ("liked", False, None)],
            id="watched",
        ),
        pytest.param(
            "user_rating",
            8,
            {"user_next_up": True, "watched_added_at": OLD_TIME},
            [("rating", True, 8)],
            id="rating",
        ),
        pytest.param(
            "user_on_watchlist",
            False,
            {"user_next_up": True, "watchlist_added_at": OLD_TIME},
            [("watchlist", False, None)],
            id="watchlist",
        ),
        pytest.param(
            "user_favorite",
            True,
            {"user_next_up": True, "favorite_rank": 4, "liked_added_at": OLD_TIME},
            [("liked", True, None)],
            id="favorites",
        ),
    ],
)
def test_reversal_restores_the_state_and_removes_only_the_marks_history(
    signed_in: tuple[Client, User],
    clock: FrozenDateTimeFactory,
    field: str,
    value: object,
    initial: dict[str, object],
    changes: list[tuple[str, bool, int | None]],
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, create_movie(), **initial)
    old_change = UserMovieChange.objects.create(
        record=record,
        field="watched",
        turned_on=True,
        from_entry=False,
        created_at=OLD_TIME,
        made_on=OLD_TIME.date(),
    )
    original_state, original_details = _state(record), _details(record)
    _press(client, field, value)
    assert _history(record) == [("watched", True, None), *changes]
    assert (
        UserMovieChange.objects.filter(record=record)
        .exclude(pk=old_change.pk)
        .values("created_at")
        .distinct()
        .count()
        == 1
    )
    record.refresh_from_db()
    marked_state = _state(record)
    clock.tick(delta=timedelta(seconds=119))

    response = _press(client, field, original_state[field])

    assert response["reversed"] is True
    assert response["before"] == marked_state
    assert response["full_lists"] == []
    assert {field: response[field] for field in STATE_FIELDS} == original_state
    record.refresh_from_db()
    assert _state(record) == original_state
    assert _details(record) == original_details
    assert list(UserMovieChange.objects.filter(record=record).values_list("pk", flat=True)) == [
        old_change.pk
    ]


def _fill_favorites(user: User) -> None:
    for rank in range(1, 101):
        create_user_movie_data(
            user, create_movie(1000 + rank), user_favorite=True, favorite_rank=rank
        )


def test_press_to_join_full_favorites_is_refused(signed_in: tuple[Client, User]) -> None:
    client, user = signed_in
    record = create_user_movie_data(user)
    _fill_favorites(user)

    _press(client, "user_favorite", True, status=409)

    record.refresh_from_db()
    assert not record.user_favorite
    assert not record.user_liked
    assert _history(record) == []


def test_reversal_skips_full_favorites_and_a_later_add_is_refused(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_favorite=True, liked_added_at=OLD_TIME)
    _press(client, "user_liked", False)
    _fill_favorites(user)
    clock.tick()

    response = _press(client, "user_liked", True)

    assert response["reversed"] is True
    assert response["full_lists"] == ["favorites"]
    assert response["user_liked"] is True
    assert response["user_favorite"] is False
    record.refresh_from_db()
    assert record.liked_added_at == OLD_TIME
    assert record.favorite_rank == 1
    assert _history(record) == []

    # A list's own control can also encounter the full list after a reversal.
    spare = UserMovieData.objects.get(user=user, movie_id=1001)
    assert (
        json_patch(client, "/api/user-movie-data/1001", {"user_favorite": False}).status_code
        == 200
    )
    clock.tick()
    _press(client, "user_favorite", True)
    clock.tick()
    assert _press(client, "user_favorite", False)["reversed"] is True
    clock.tick()
    assert (
        json_patch(
            client, f"/api/user-movie-data/{spare.movie_id}", {"user_favorite": True}
        ).status_code
        == 200
    )
    clock.tick()
    _press(client, "user_favorite", True, status=409)


@pytest.mark.parametrize("shorter", [False, True], ids=["reordered", "shorter"])
def test_reversal_rejoins_at_the_kept_number_in_the_current_order(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory, shorter: bool
) -> None:
    client, user = signed_in
    for rank, movie_id in enumerate([551, 552, 550, 553], start=1):
        create_user_movie_data(
            user, create_movie(movie_id), user_next_up=True, next_up_rank=rank * 2
        )
    _press(client, "user_on_watchlist", False)
    clock.tick()
    assert (
        json_put(
            client, "/api/user-movie-data/553/place", {"list": "next_up", "position": 1}
        ).status_code
        == 200
    )
    if shorter:
        for movie_id in (551, 552):
            response = json_patch(
                client, f"/api/user-movie-data/{movie_id}", {"user_next_up": False}
            )
            assert response.status_code == 200
    assert _next_up(user) == ([553] if shorter else [553, 551, 552])
    clock.tick()

    assert _press(client, "user_on_watchlist", True)["reversed"] is True

    assert _next_up(user) == ([553, 550] if shorter else [553, 551, 550, 552])
    assert UserMovieData.objects.get(user=user, movie_id=550).next_up_rank == (2 if shorter else 3)


def test_reversal_keeps_a_move_in_a_list_the_mark_did_not_change(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory
) -> None:
    client, user = signed_in
    for rank, movie_id in enumerate([551, 550, 552], start=1):
        create_user_movie_data(
            user, create_movie(movie_id), user_watched=True, user_next_up=True, next_up_rank=rank
        )
    _press(client, "user_liked", True)
    clock.tick()
    assert json_put(client, f"{URL}/place", {"list": "next_up", "position": 3}).status_code == 200
    assert _next_up(user) == [551, 552, 550]
    clock.tick()

    assert _press(client, "user_liked", False)["reversed"] is True
    assert _next_up(user) == [551, 552, 550]


@pytest.mark.parametrize(
    "intervention", ["time", "save", "entry-create", "entry-edit", "record-delete", "cache-loss"]
)
def test_press_saves_anew_after_an_interruption(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory, intervention: str
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True)
    entry = (
        UserMovieEntry.objects.create(record=record, review="Earlier log", made_on=OLD_TIME.date())
        if intervention == "entry-edit"
        else None
    )
    _press(client, "user_liked", True)
    clock.tick()
    if intervention == "time":
        clock.tick(delta=timedelta(seconds=119))
    elif intervention == "save":
        assert json_patch(client, URL, {"user_on_watchlist": True}).status_code == 200
    elif intervention == "entry-create":
        assert json_post(client, ENTRIES, ENTRY_WRITE).status_code == 201
    elif intervention == "entry-edit":
        assert entry is not None
        assert json_put(client, f"{ENTRIES}/{entry.pk}", ENTRY_WRITE).status_code == 200
    elif intervention == "record-delete":
        assert client.delete(URL).status_code == 204
    elif intervention == "cache-loss":
        cache.delete(f"movie-mark:{record.pk}")
    if intervention != "time":
        clock.tick()

    deleted = intervention == "record-delete"
    response = _press(client, "user_liked", False, status=201 if deleted else 200)

    assert response["reversed"] is False
    assert response["user_liked"] is False
    if not deleted:
        assert [change for change in _history(record) if change[0] == "liked"] == [
            ("liked", True, None),
            ("liked", False, None),
        ]


@pytest.mark.parametrize(
    ("payload", "expected"),
    [
        pytest.param(
            {"press": True, "user_favorite": False}, [("rating", True, 8)], id="other-field"
        ),
        pytest.param(
            {"press": True, "user_rating": None},
            [("rating", True, 8), ("rating", False, None)],
            id="other-value",
        ),
        pytest.param(
            {"user_rating": 6}, [("rating", True, 8), ("rating", True, 6)], id="no-press"
        ),
    ],
)
def test_only_a_press_of_the_same_field_and_previous_value_reverses(
    signed_in: tuple[Client, User],
    clock: FrozenDateTimeFactory,
    payload: dict[str, object],
    expected: list[tuple[str, bool, int | None]],
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True, user_rating=6)
    _press(client, "user_rating", 8)
    clock.tick()

    response = json_patch(client, URL, payload)

    assert response.status_code == 200
    assert response.json()["reversed"] is False
    assert _history(record) == expected


def test_rating_press_can_restore_a_previous_rating(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True, user_rating=6)
    _press(client, "user_rating", 8)
    clock.tick()

    assert _press(client, "user_rating", 6)["reversed"] is True
    assert _history(record) == []


def test_reversal_is_consumed_and_does_not_itself_become_a_mark(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user)
    _press(client, "user_liked", True)
    clock.tick()
    assert _press(client, "user_liked", False)["reversed"] is True
    assert cache.get(f"movie-mark:{record.pk}") is None
    clock.tick()

    assert _press(client, "user_liked", True)["reversed"] is False
    assert _history(record) == [("liked", True, None)]


def test_deleting_an_entry_leaves_the_mark_reversible(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True)
    entry = UserMovieEntry.objects.create(
        record=record, review="Earlier log", made_on=OLD_TIME.date()
    )
    _press(client, "user_liked", True)
    clock.tick()
    assert client.delete(f"{ENTRIES}/{entry.pk}").status_code == 200
    clock.tick()

    assert _press(client, "user_liked", False)["reversed"] is True
    assert _history(record) == []


def test_unreachable_cache_still_saves_and_logs_only_the_error_type(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory, caplog: pytest.LogCaptureFixture
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True)
    _press(client, "user_liked", True)
    clock.tick()
    caches = deepcopy(settings.CACHES)
    caches["default"]["LOCATION"] = f"redis://127.0.0.1:{closed_local_port()}/0"
    caches["default"]["OPTIONS"] = {"socket_connect_timeout": 0.05, "socket_timeout": 0.05}

    with override_settings(CACHES=caches):
        assert _press(client, "user_liked", False)["reversed"] is False

    assert _history(record) == [("liked", True, None), ("liked", False, None)]
    errors = [log for log in caplog.records if log.name.endswith(".mark_memory")]
    assert len(errors) == 2
    for error in errors:
        assert error.levelname == "ERROR"
        assert error.args == ("ConnectionError",)
        assert error.exc_info is None
        assert error.stack_info is None
        assert "127.0.0.1" not in error.getMessage()


def test_invalid_cached_state_is_ignored(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True)
    _press(client, "user_liked", True)
    clock.tick()
    key = f"movie-mark:{record.pk}"
    raw: object = cache.get(key)
    assert isinstance(raw, str)
    invalid = json.loads(raw)
    invalid["snapshot"]["state"]["user_watched"] = False
    invalid["snapshot"]["state"]["user_rating"] = 6
    cache.set(key, json.dumps(invalid), timeout=120)

    assert _press(client, "user_liked", False)["reversed"] is False
    assert _history(record) == [("liked", True, None), ("liked", False, None)]


def test_cache_delete_failure_still_saves_and_logs_only_the_error_type(
    signed_in: tuple[Client, User],
    clock: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True)
    _press(client, "user_liked", True)
    clock.tick()

    def failed_delete(key: str) -> bool:
        raise ConnectionError("private cache connection")

    monkeypatch.setattr(caches["default"], "delete", failed_delete)

    assert _press(client, "user_liked", False)["reversed"] is False
    assert _history(record) == [("liked", True, None), ("liked", False, None)]
    [error] = [log for log in caplog.records if log.name.endswith(".mark_memory")]
    assert error.args == ("ConnectionError",)
    assert error.exc_info is None
    assert "private cache connection" not in error.getMessage()


@pytest.mark.parametrize("same_user", [True, False], ids=["two-films", "two-users"])
def test_same_time_marks_remain_isolated(
    signed_in: tuple[Client, User], clock: FrozenDateTimeFactory, same_user: bool
) -> None:
    client, user = signed_in
    first = create_user_movie_data(user)
    other_user = user if same_user else create_user(username="other")
    other_client = client if same_user else _client(other_user)
    other_movie = create_movie(551) if same_user else first.movie
    second = create_user_movie_data(other_user, other_movie)
    second_url = f"/api/user-movie-data/{other_movie.tmdb_id}"
    _press(client, "user_liked", True)
    _press(other_client, "user_liked", True, url=second_url)
    assert (
        UserMovieChange.objects.get(record=first).created_at
        == UserMovieChange.objects.get(record=second).created_at
    )
    clock.tick()

    assert _press(client, "user_liked", False)["reversed"] is True
    assert _history(first) == []
    assert _history(second) == [("liked", True, None)]
    clock.tick()
    assert _press(other_client, "user_liked", False, url=second_url)["reversed"] is True
    assert _history(second) == []
