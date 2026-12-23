"""ordered list writes compose with concurrent joins, leaves and deletions"""

from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from queue import Queue
from threading import Event

import pytest
from django.db import close_old_connections, connection
from django.test import Client

from apps.core.tests.test_helpers import authenticate_client, create_user, json_patch, json_put
from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.schemas import UserMovieDataSchema
from apps.user_movie_data.services.user_movie_data_service import UserMovieDataService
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
    """pause the first real record lookup after it executes and launch a competing write"""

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
        # a get_or_create of this film looks it up by movie and user before any record lock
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


@pytest.mark.parametrize(
    ("list_name", "companion", "second_status"),
    [("next_up", "user_on_watchlist", 200), ("favorite", "user_liked", 409)],
)
def test_two_joins_compete_for_the_tenth_place(
    list_name: str, companion: str, second_status: int
) -> None:
    user = create_user()
    flag = f"user_{list_name}"
    for rank in range(1, 10):
        create_user_movie_data(
            user, create_movie(600 + rank), **{flag: True, f"{list_name}_rank": rank}
        )
    for movie_id in (550, 551):
        create_user_movie_data(user, create_movie(movie_id))
    first, second = _client(user), _client(user)
    payload: dict[str, object] = {flag: True}

    status, _, competing_status = _OverlappingWrites().run(
        first,
        550,
        payload,
        lambda: json_patch(second, "/api/user-movie-data/551", payload).status_code,
    )

    assert (status, competing_status) == (200, second_status)
    assert _order(user, flag) == [*range(601, 610), 550]
    # the film that came second is still put on the watchlist, but never liked
    left_out = UserMovieData.objects.get(user=user, movie_id=551)
    assert getattr(left_out, companion) is (second_status == 200)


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


@pytest.mark.parametrize("competing_write", ["leave", "delete"])
def test_leaving_both_lists_keeps_ranks_from_one_snapshot(competing_write: str) -> None:
    user = create_user()
    earlier, departing, later = [
        create_user_movie_data(
            user,
            create_movie(movie_id),
            user_next_up=True,
            next_up_rank=rank,
            user_favorite=True,
            favorite_rank=rank,
        )
        for movie_id, rank in [(550, 4), (551, 4), (552, 8)]
    ]
    leave_both: dict[str, object] = {"user_next_up": False, "user_favorite": False}
    count_statements = 0

    def remove_earlier_film() -> None:
        close_old_connections()
        try:
            if competing_write == "delete":
                assert (
                    UserMovieDataService.delete_records(
                        UserMovieData.objects.filter(user=user, pk=earlier.pk)
                    )
                    == 1
                )
            else:
                UserMovieDataService().save(user, earlier.movie_id, leave_both)
        finally:
            connection.close()

    with ThreadPoolExecutor(max_workers=2) as pool:

        def commit_competing_write_after_first_count(
            execute: Callable[..., object],
            sql: str,
            params: object,
            many: bool,
            context: dict[str, object],
        ) -> object:
            nonlocal count_statements
            result = execute(sql, params, many, context)
            if sql.startswith("SELECT COUNT(") and f'FROM "{UserMovieData._meta.db_table}"' in sql:
                count_statements += 1
                if count_statements == 1:
                    pool.submit(remove_earlier_film).result(timeout=10)
            return result

        def leave() -> None:
            close_old_connections()
            try:
                with connection.execute_wrapper(commit_competing_write_after_first_count):
                    UserMovieDataService().save(user, departing.movie_id, leave_both)
            finally:
                connection.close()

        pool.submit(leave).result(timeout=20)

    assert count_statements > 0, "The competing write was never started"
    assert _order(user, "user_next_up") == _order(user, "user_favorite") == [later.movie_id]
    departing.refresh_from_db()
    # the other write commits only after the count has run, so both ranks predate it
    assert (departing.next_up_rank, departing.favorite_rank) == (2, 2)
    assert count_statements == 1

    UserMovieDataService().save(
        user, departing.movie_id, {"user_next_up": True, "user_favorite": True, "undo": True}
    )

    expected = [later.movie_id, departing.movie_id]
    assert _order(user, "user_next_up") == _order(user, "user_favorite") == expected


def _run_while_first_write_holds_locks(
    first_write: Callable[[], int],
    pause_when: Callable[[str], bool],
    second_write: Callable[[], int],
) -> tuple[int, int]:
    """release the first transaction only once Postgres reports the competing wait"""
    reached_query = Event()
    query_or_finished = Event()
    release_query = Event()
    pids: Queue[int] = Queue()

    def pause_after_query(
        execute: Callable[..., object],
        sql: str,
        params: object,
        many: bool,
        context: dict[str, object],
    ) -> object:
        result = execute(sql, params, many, context)
        if f'"{UserMovieData._meta.db_table}"' in sql and pause_when(sql):
            reached_query.set()
            query_or_finished.set()
            assert release_query.wait(timeout=15), "First write was not released"
        return result

    def run_write(write: Callable[[], int], *, pause: bool) -> int:
        close_old_connections()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_backend_pid()")
                row = cursor.fetchone()
            assert row is not None
            pids.put(row[0])
            if pause:
                with connection.execute_wrapper(pause_after_query):
                    return write()
            return write()
        finally:
            if pause:
                query_or_finished.set()
            connection.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(run_write, first_write, pause=True)
        try:
            first_pid = pids.get(timeout=10)
            assert query_or_finished.wait(timeout=10), "First write did not reach its query"
            assert reached_query.is_set(), f"First write skipped its query ({first.result()})"
            second = pool.submit(run_write, second_write, pause=False)
            second_pid = pids.get(timeout=10)
            _wait_for_competitor(second, first_pid, second_pid)
            assert not second.done(), f"Second write did not wait ({second.result()})"
        finally:
            release_query.set()
        return first.result(timeout=20), second.result(timeout=20)


@pytest.fixture(params=["next_up", "favorites"])
def move_list(request: pytest.FixtureRequest) -> tuple[str, str, str]:
    if request.param == "next_up":
        return "next_up", "user_next_up", "next_up_rank"
    return "favorites", "user_favorite", "favorite_rank"


def test_move_after_a_concurrent_leave_preserves_the_kept_rank(
    move_list: tuple[str, str, str],
) -> None:
    list_name, flag, rank_field = move_list
    user = create_user()
    records = [
        create_user_movie_data(user, create_movie(549 + rank), **{flag: True, rank_field: rank})
        for rank in range(1, 4)
    ]
    leaving, moving = _client(user), _client(user)

    status = _run_while_first_write_holds_locks(
        lambda: json_patch(leaving, "/api/user-movie-data/551", {flag: False}).status_code,
        lambda sql: sql.startswith("UPDATE"),
        lambda: (
            json_put(
                moving, "/api/user-movie-data/550/place", {"list": list_name, "position": 3}
            ).status_code
        ),
    )

    assert status == (200, 200)
    assert _order(user, flag) == [552, 550]
    for record in records:
        record.refresh_from_db()
    assert [getattr(record, rank_field) for record in records] == [2, 2, 1]
    assert getattr(records[1], flag) is False


@pytest.mark.parametrize("first_writer", ["delete", "move"])
def test_move_and_bulk_deletion_serialize(
    move_list: tuple[str, str, str], first_writer: str
) -> None:
    list_name, flag, rank_field = move_list
    user = create_user()
    records = [
        create_user_movie_data(user, create_movie(549 + rank), **{flag: True, rank_field: rank})
        for rank in range(1, 4)
    ]
    client = _client(user)

    def move() -> int:
        return json_put(
            client, "/api/user-movie-data/550/place", {"list": list_name, "position": 3}
        ).status_code

    def delete() -> int:
        return UserMovieDataService.delete_records(
            UserMovieData.objects.filter(user=user, pk__in=[records[0].pk, records[1].pk])
        )

    def locks_records(sql: str) -> bool:
        return sql.startswith("SELECT") and "FOR UPDATE" in sql

    if first_writer == "delete":
        assert _run_while_first_write_holds_locks(delete, locks_records, move) == (2, 409)
        remaining_rank = 3
    else:
        assert _run_while_first_write_holds_locks(move, locks_records, delete) == (200, 2)
        remaining_rank = 2

    assert not UserMovieData.objects.filter(pk__in=[records[0].pk, records[1].pk]).exists()
    assert _order(user, flag) == [552]
    records[2].refresh_from_db()
    assert getattr(records[2], rank_field) == remaining_rank
