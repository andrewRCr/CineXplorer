"""a save that puts a film on a list finds its still's subject, and never fails because of it"""

from __future__ import annotations

from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import AbstractContextManager, nullcontext
from copy import deepcopy
from datetime import timedelta
from uuid import uuid4

import pytest
from django.conf import settings
from django.db import OperationalError, connection
from django.test import Client, override_settings
from django.urls import get_resolver
from freezegun import freeze_time
from freezegun.api import FrozenDateTimeFactory

from apps.core.tests.test_helpers import authenticate_client, create_user, json_patch, json_post
from apps.movie.models import StillAim
from apps.movie.services.tmdb_image_client import StillConnectionError, TMDBImageClient
from apps.movie.tests.still_stub import PHOTOGRAPH, StillStub, is_photographs_aim
from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

URL = "/api/user-movie-data/550"
STILL = "/still.jpg"
WATCHLIST: dict[str, object] = {"user_on_watchlist": True}
NEXT_UP: dict[str, object] = {"user_on_watchlist": True, "user_next_up": True}
WATCHED: dict[str, object] = {"user_watched": True}


@pytest.fixture(autouse=True)
def clock() -> Iterator[FrozenDateTimeFactory]:
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve("/api/csrf/")
    caches = deepcopy(settings.CACHES)
    caches["default"]["KEY_PREFIX"] = f"save-aims-test-{uuid4().hex}"
    with override_settings(CACHES=caches), freeze_time("2026-11-10 12:00:00") as frozen:
        yield frozen


@pytest.fixture
def stills(monkeypatch: pytest.MonkeyPatch) -> StillStub:
    """serve the film's still to the route's own service"""
    stub = StillStub({STILL: PHOTOGRAPH.read_bytes()})
    monkeypatch.setattr(TMDBImageClient, "get_still", stub.get_still)
    return stub


def sign_in(username: str = "testuser") -> tuple[Client, User]:
    user = create_user(username=username, email=f"{username}@example.com")
    client = Client()
    authenticate_client(client, user.username, "testpass123")
    return client, user


@pytest.fixture
def signed_in() -> tuple[Client, User]:
    return sign_in()


def save(client: Client, fields: dict[str, object], status: int = 200) -> dict[str, object]:
    response = json_patch(client, URL, fields)
    assert response.status_code == status, response.content
    return response.json()


def assert_still_aimed(stills: StillStub) -> None:
    record = StillAim.objects.get()
    assert record.backdrop_path == STILL
    assert is_photographs_aim(record.aim_x, record.aim_y)
    assert stills.requested == [STILL]


@pytest.mark.django_db
def test_adding_a_film_to_the_watchlist_aims_its_still(
    signed_in: tuple[Client, User], stills: StillStub
) -> None:
    client, _ = signed_in
    create_movie(backdrop_path=STILL)

    save(client, WATCHLIST, 201)

    assert_still_aimed(stills)


@pytest.mark.django_db
def test_moving_a_film_from_the_watchlist_into_next_up_aims_its_still(
    signed_in: tuple[Client, User], stills: StillStub
) -> None:
    client, user = signed_in
    create_user_movie_data(user, create_movie(backdrop_path=STILL), user_on_watchlist=True)

    save(client, {"user_next_up": True})

    assert_still_aimed(stills)


@pytest.mark.django_db
@pytest.mark.parametrize("place", [WATCHLIST, NEXT_UP])
def test_a_second_press_that_restores_a_place_aims_the_still(
    place: dict[str, object], signed_in: tuple[Client, User], stills: StillStub
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, create_movie(backdrop_path=STILL), **place)
    save(client, {"press": True, "user_watched": True})
    record.refresh_from_db()
    assert not record.user_on_watchlist
    assert stills.requested == []

    restored = save(client, {"press": True, "user_watched": False})

    assert restored["reversed"] is True
    record.refresh_from_db()
    assert record.user_on_watchlist
    assert record.user_next_up is (place is NEXT_UP)
    assert_still_aimed(stills)


@pytest.mark.django_db
@pytest.mark.parametrize("place", [WATCHLIST, NEXT_UP])
def test_an_undo_save_that_restores_a_place_aims_the_still(
    place: dict[str, object], signed_in: tuple[Client, User], stills: StillStub
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, create_movie(backdrop_path=STILL), **place)
    save(client, {"user_on_watchlist": False})
    assert stills.requested == []

    save(client, {**place, "undo": True})

    record.refresh_from_db()
    assert record.user_next_up is (place is NEXT_UP)
    assert_still_aimed(stills)


@pytest.mark.django_db
@pytest.mark.parametrize("before", [{}, WATCHLIST, NEXT_UP])
@pytest.mark.parametrize(
    "change", [{"user_rating": 8}, {"user_watched": False}, {"user_on_watchlist": False}]
)
def test_a_save_that_joins_no_list_looks_for_no_aim(
    before: dict[str, object],
    change: dict[str, object],
    signed_in: tuple[Client, User],
    stills: StillStub,
) -> None:
    client, user = signed_in
    create_user_movie_data(user, create_movie(backdrop_path=STILL), **before)

    save(client, change)

    assert stills.requested == []


@pytest.mark.django_db
def test_a_like_and_a_log_look_for_no_aim(
    signed_in: tuple[Client, User], stills: StillStub
) -> None:
    client, _ = signed_in
    create_movie(backdrop_path=STILL)

    save(client, {"user_liked": True}, 201)
    entry: dict[str, object] = {
        "draft_id": str(uuid4()),
        "review": "A log",
        "liked": True,
        "time_zone": "UTC",
    }
    assert json_post(client, f"{URL}/entries", entry).status_code == 201

    assert stills.requested == []


@pytest.mark.django_db
def test_a_film_already_on_the_watchlist_looks_for_no_aim(
    signed_in: tuple[Client, User], stills: StillStub
) -> None:
    client, user = signed_in
    create_user_movie_data(user, create_movie(backdrop_path=STILL), user_on_watchlist=True)

    save(client, WATCHLIST)

    assert stills.requested == []


@pytest.mark.django_db
def test_a_film_with_no_still_looks_for_no_aim(
    signed_in: tuple[Client, User], stills: StillStub
) -> None:
    client, _ = signed_in
    create_movie(backdrop_path=None)

    save(client, WATCHLIST, 201)

    assert stills.requested == []
    assert not StillAim.objects.exists()


@pytest.fixture
def slow_stills(
    stills: StillStub, clock: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch
) -> StillStub:
    """take two seconds to download, enough to end a press's two minutes during its save"""

    def get_still(backdrop_path: str) -> bytes:
        clock.tick(timedelta(seconds=2))
        return stills.get_still(backdrop_path)

    monkeypatch.setattr(TMDBImageClient, "get_still", staticmethod(get_still))
    return stills


@pytest.mark.django_db
def test_a_second_press_at_119_seconds_reverses_with_a_detection_in_the_save(
    signed_in: tuple[Client, User], slow_stills: StillStub, clock: FrozenDateTimeFactory
) -> None:
    client, user = signed_in
    record = create_user_movie_data(
        user, create_movie(backdrop_path=STILL), user_on_watchlist=True
    )
    save(client, {"press": True, "user_watched": True})
    clock.tick(timedelta(seconds=119))

    assert save(client, {"press": True, "user_watched": False})["reversed"] is True

    record.refresh_from_db()
    assert record.user_on_watchlist
    assert_still_aimed(slow_stills)


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("field", "first", "second", "joins"),
    [("user_watched", True, False, False), ("user_on_watchlist", False, True, True)],
)
def test_a_second_press_at_120_seconds_detects_only_if_it_joins_a_list(
    field: str,
    first: bool,
    second: bool,
    joins: bool,
    signed_in: tuple[Client, User],
    stills: StillStub,
    clock: FrozenDateTimeFactory,
) -> None:
    client, user = signed_in
    record = create_user_movie_data(
        user, create_movie(backdrop_path=STILL), user_on_watchlist=True
    )
    save(client, {"press": True, field: first})
    clock.tick(timedelta(seconds=120))

    assert save(client, {"press": True, field: second})["reversed"] is False

    record.refresh_from_db()
    assert record.user_on_watchlist is joins
    assert stills.requested == ([STILL] if joins else [])


def refuse_download(patch: pytest.MonkeyPatch) -> AbstractContextManager[object]:
    def get_still(_client: TMDBImageClient, _path: str) -> bytes:
        raise StillConnectionError

    patch.setattr(TMDBImageClient, "get_still", get_still)
    return nullcontext()


def refuse_record(_patch: pytest.MonkeyPatch) -> AbstractContextManager[object]:
    def refuse(
        execute: Callable[..., object], sql: str, params: object, many: bool, context: object
    ) -> object:
        if sql.startswith("INSERT") and "movie_stillaim" in sql:
            raise OperationalError("the database refused the statement")
        return execute(sql, params, many, context)

    return connection.execute_wrapper(refuse)


@pytest.mark.django_db
@pytest.mark.parametrize("fail", [refuse_download, refuse_record])
@pytest.mark.usefixtures("stills")
def test_a_failure_answers_the_save_as_it_would_without_the_aim(
    fail: Callable[[pytest.MonkeyPatch], AbstractContextManager[object]],
    signed_in: tuple[Client, User],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, user = signed_in
    movie = create_movie(backdrop_path=STILL)

    with monkeypatch.context() as patch, fail(patch):
        failed = save(client, WATCHLIST, 201)
    assert not StillAim.objects.exists()
    assert UserMovieData.objects.get(user=user, movie=movie).user_on_watchlist

    movie.backdrop_path = None
    movie.save()
    other, _ = sign_in("other")
    assert save(other, WATCHLIST, 201) == failed


@pytest.mark.django_db(transaction=True)
def test_the_download_starts_once_the_users_record_is_committed(
    signed_in: tuple[Client, User], stills: StillStub, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, _ = signed_in
    create_movie(backdrop_path=STILL)
    committed: list[bool] = []

    def on_another_connection() -> bool:
        try:
            return UserMovieData.objects.filter(movie_id=550, user_on_watchlist=True).exists()
        finally:
            connection.close()

    def get_still(backdrop_path: str) -> bytes:
        with ThreadPoolExecutor(max_workers=1) as pool:
            committed.append(pool.submit(on_another_connection).result(timeout=10))
        return stills.get_still(backdrop_path)

    monkeypatch.setattr(TMDBImageClient, "get_still", staticmethod(get_still))

    save(client, WATCHLIST, 201)

    assert committed == [True]
    assert_still_aimed(stills)
