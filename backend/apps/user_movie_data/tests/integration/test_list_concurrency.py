"""Join requests serialize with each other and recover from a disappearing record."""

from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from queue import Queue
from threading import Event

import pytest
from django.db import close_old_connections, connection
from django.test import Client

from apps.core.tests.test_helpers import authenticate_client, create_user, json_patch
from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.schemas import UserMovieDataSchema
from apps.user_movie_data.tests.integration.test_save_concurrency import (
    _wait_for_competitor,  # pyright: ignore[reportPrivateUsage]
)
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

pytestmark = pytest.mark.django_db(transaction=True)


def _client(user: User) -> Client:
    client = Client()
    authenticate_client(client, user.username, "testpass123")
    return client


def _order(user: User, flag: str) -> list[int]:
    records = UserMovieData.objects.get_queryset().for_user(user)
    members = records.next_up() if flag == "user_next_up" else records.favorites()
    return list(members.values_list("movie_id", flat=True))


class _OverlappingWrites:
    """Pause the first real record lookup after it executes and launch a competing write."""

    def __init__(self) -> None:
        self.reached_lookup = Event()
        self.lookup_or_finished = Event()
        self.release_lookup = Event()
        self.pids: Queue[int] = Queue()

    def _pause_after_lookup(
        self,
        execute: Callable[..., object],
        sql: str,
        params: object,
        many: bool,
        context: dict[str, object],
    ) -> object:
        result = execute(sql, params, many, context)
        # A get_or_create of this film looks it up by movie and user before any record lock.
        if (
            sql.startswith("SELECT")
            and f'FROM "{UserMovieData._meta.db_table}"' in sql
            and '"movie_id" =' in sql
            and '"user_id" =' in sql
            and "FOR UPDATE" not in sql
            and 'AS "has_entries"' not in sql
        ):
            self.reached_lookup.set()
            self.lookup_or_finished.set()
            assert self.release_lookup.wait(timeout=15), "Film lookup was not released"
        return result

    def first_save(
        self, client: Client, movie_id: int, payload: dict[str, object]
    ) -> tuple[int, bytes]:
        close_old_connections()
        try:
            self._report_pid()
            with connection.execute_wrapper(self._pause_after_lookup):
                response = json_patch(client, f"/api/user-movie-data/{movie_id}", payload)
            return response.status_code, response.content
        finally:
            self.lookup_or_finished.set()
            connection.close()

    def compete(self, write: Callable[[], int]) -> int:
        close_old_connections()
        try:
            self._report_pid()
            return write()
        finally:
            connection.close()

    def _report_pid(self) -> None:
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_backend_pid()")
            row = cursor.fetchone()
        assert row is not None
        self.pids.put(row[0])

    def run(
        self,
        client: Client,
        movie_id: int,
        payload: dict[str, object],
        write: Callable[[], int],
        *,
        wait_for_join: bool = True,
    ) -> tuple[int, bytes, int]:
        with ThreadPoolExecutor(max_workers=2) as pool:
            first = pool.submit(self.first_save, client, movie_id, payload)
            try:
                first_pid = self.pids.get(timeout=10)
                assert self.lookup_or_finished.wait(timeout=10), (
                    "Save did not reach the film lookup"
                )
                assert self.reached_lookup.is_set(), "Save skipped the unlocked film lookup"
                second = pool.submit(self.compete, write)
                second_pid = self.pids.get(timeout=10)
                _wait_for_competitor(second, first_pid, second_pid)
                if wait_for_join:
                    assert not second.done(), (
                        "Competing join finished before the first join resumed"
                    )
                else:
                    assert second.result(timeout=3) == 204
            finally:
                self.release_lookup.set()
            status, content = first.result(timeout=20)
            return status, content, second.result(timeout=20)


def test_two_joins_compete_for_the_last_place() -> None:
    user = create_user()
    for rank in range(1, 100):
        create_user_movie_data(
            user, create_movie(600 + rank), user_next_up=True, next_up_rank=rank
        )
    for movie_id in (550, 551):
        create_user_movie_data(user, create_movie(movie_id))
    first, second = _client(user), _client(user)
    payload: dict[str, object] = {"user_next_up": True}

    status, _, competing_status = _OverlappingWrites().run(
        first,
        550,
        payload,
        lambda: json_patch(second, "/api/user-movie-data/551", payload).status_code,
    )

    assert (status, competing_status) == (200, 409)
    assert _order(user, "user_next_up") == [*range(601, 700), 550]


def test_joins_in_different_lists_serialize_with_overlapping_members() -> None:
    user = create_user()
    create_user_movie_data(user, create_movie(550), user_favorite=True, favorite_rank=2)
    create_user_movie_data(
        user, create_movie(551), user_watched=True, user_next_up=True, next_up_rank=1
    )
    create_user_movie_data(
        user, create_movie(552), user_next_up=True, next_up_rank=2, user_favorite=True
    )
    first, second = _client(user), _client(user)

    status, _, competing_status = _OverlappingWrites().run(
        first,
        550,
        {"user_next_up": True, "next_up_position": 2},
        lambda: (
            json_patch(
                second, "/api/user-movie-data/551", {"user_favorite": True, "favorite_position": 1}
            ).status_code
        ),
    )

    assert (status, competing_status) == (200, 200)
    assert _order(user, "user_next_up") == [551, 550, 552]
    assert _order(user, "user_favorite") == [551, 552, 550]


def test_join_recreates_a_record_deleted_after_its_lookup() -> None:
    user = create_user()
    record = create_user_movie_data(user)
    for movie_id, rank in [(551, 1), (552, 2)]:
        create_user_movie_data(user, create_movie(movie_id), user_next_up=True, next_up_rank=rank)
    first, second = _client(user), _client(user)

    status, content, competing_status = _OverlappingWrites().run(
        first,
        550,
        {"user_next_up": True, "next_up_position": 2},
        lambda: second.delete("/api/user-movie-data/550").status_code,
        wait_for_join=False,
    )

    assert competing_status == 204
    assert status == 201
    assert UserMovieDataSchema.model_validate_json(content).user_next_up is True
    assert UserMovieData.objects.get(user=user, movie_id=550).pk != record.pk
    assert _order(user, "user_next_up") == [551, 550, 552]
