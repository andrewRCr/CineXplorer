"""demos are deleted once their time has passed, and nothing else is"""

from __future__ import annotations

import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from http import HTTPStatus
from io import StringIO
from typing import cast

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import close_old_connections, connection, transaction
from django.test import Client
from django.urls import get_resolver
from freezegun import freeze_time
from ninja_jwt.token_blacklist.models import OutstandingToken

from apps.core.models import Movie
from apps.core.tests.test_helpers import create_user, get_csrf_token, json_patch, json_post
from apps.demo.tests.expected_sample import DUNE_PART_TWO
from apps.demo.tests.test_helpers import start_demo, store_cards
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry
from apps.user_movie_data.schemas import UserMovieEntryWriteSchema
from apps.user_movie_data.services.user_movie_entry_service import UserMovieEntryService
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

STARTED = datetime(2026, 12, 28, 9, tzinfo=UTC)
ENDS = datetime(2026, 12, 29, 10, 30, tzinfo=UTC)
ANOTHER_FILM = 550


@pytest.fixture(autouse=True)
def loaded_api() -> None:
    # build Pydantic date schemas before freezegun replaces the date class
    get_resolver().resolve("/api/demo/")


def delete_demos(*arguments: str) -> str:
    output = StringIO()
    call_command("delete_demos", *arguments, stdout=output, stderr=output)
    return output.getvalue()


def add_demo(name: str, pk: int | None = None, started: datetime = STARTED) -> User:
    demo = User(pk=pk, username=name, is_demo=True, date_joined=started)
    demo.save()
    return demo


def names() -> set[str]:
    return set(User.objects.values_list("username", flat=True))


@pytest.mark.django_db
def test_a_demo_is_deleted_with_everything_in_it_at_its_end_and_not_a_second_before() -> None:
    store_cards()
    someone = create_user(username="someone")
    film = create_user_movie_data(someone, Movie.objects.get(pk=DUNE_PART_TWO), user_watched=True)
    UserMovieEntry.objects.create(record=film, review="Mine", made_on=date(2026, 12, 1))
    with freeze_time(STARTED):
        demo = User.objects.get(pk=start_demo(Client()).json()["user_id"])

    with freeze_time(ENDS - timedelta(seconds=1)):
        assert "Demos deleted: 0" in delete_demos()
    assert UserMovieData.objects.filter(user=demo).count() == 36

    with freeze_time(ENDS):
        assert "Demos deleted: 1" in delete_demos()
    assert names() == {"someone"}
    assert [record.pk for record in UserMovieData.objects.all()] == [film.pk]
    assert UserMovieEntry.objects.get().review == "Mine"
    assert not UserMovieChange.objects.exists()
    assert Movie.objects.count() == 36
    # the record of its refresh token outlives it, naming nobody
    assert OutstandingToken.objects.get().user is None


@pytest.mark.django_db
def test_a_demo_past_its_end_works_until_the_command_runs() -> None:
    store_cards()
    client = Client()
    with freeze_time(STARTED):
        start_demo(client)

    with freeze_time(ENDS + timedelta(days=2)):
        csrf = get_csrf_token(client)
        renewed = json_post(client, "/api/auth/refresh", {}, HTTP_X_CSRFTOKEN=csrf)
        assert renewed.status_code == HTTPStatus.OK
        bearer = f"Bearer {renewed.json()['access_token']}"
        saved = json_patch(
            client,
            f"/api/user-movie-data/{DUNE_PART_TWO}",
            {"user_watched": True},
            HTTP_X_CSRFTOKEN=csrf,
            HTTP_AUTHORIZATION=bearer,
        )
        assert saved.status_code == HTTPStatus.OK
        assert client.get("/api/profile/", HTTP_AUTHORIZATION=bearer).json()["username"]


@pytest.mark.django_db
def test_a_demo_that_cannot_be_deleted_is_counted_and_never_named(
    caplog: pytest.LogCaptureFixture,
) -> None:
    add_demo("first")
    stuck = add_demo("stuck", pk=987654321)
    create_user_movie_data(stuck, create_movie(ANOTHER_FILM), user_watched=True)
    add_demo("last", pk=stuck.pk + 1)
    with connection.cursor() as cursor:
        cursor.execute("CREATE TABLE holds_a_user (user_id bigint REFERENCES users_user (id))")
        cursor.execute("INSERT INTO holds_a_user VALUES (%s)", [stuck.pk])
    output = StringIO()

    with (
        caplog.at_level(logging.DEBUG),
        freeze_time(ENDS),
        pytest.raises(CommandError) as failure,
    ):
        call_command("delete_demos", stdout=output, stderr=output)

    assert names() == {"stuck"}
    assert UserMovieData.objects.filter(user=stuck).count() == 1
    assert "Demos deleted: 2" in output.getvalue()
    assert str(failure.value) == "Demos not deleted: 1 (IntegrityError)"
    # the database's own message quotes the ID, so nothing may carry it along
    assert failure.value.__cause__ is None
    assert failure.value.__context__ is None
    assert str(stuck.pk) not in output.getvalue() + str(failure.value) + caplog.text


@pytest.mark.django_db
def test_all_deletes_demos_that_are_not_due_and_no_other_account() -> None:
    add_demo("due")
    add_demo("just started", started=ENDS)
    create_user(username="demo-by-name")
    with freeze_time(ENDS):
        assert "Demos deleted: 2" in delete_demos("--all")
    assert names() == {"demo-by-name"}


def delete_in_a_thread() -> str:
    close_old_connections()
    try:
        return delete_demos("--all")
    finally:
        connection.close()


def wait_for_blocked(count: int) -> None:
    """wait until that many of this database's other connections are held up by a lock"""
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_stat_clear_snapshot()")
            cursor.execute(
                "SELECT count(*) FROM pg_stat_activity "
                "WHERE datname = current_database() AND pid <> pg_backend_pid() "
                "AND wait_event_type = 'Lock'"
            )
            if cast(tuple[int], cursor.fetchone())[0] >= count:
                return
        time.sleep(0.01)
    raise AssertionError(f"{count} connections were never blocked at once")


@pytest.mark.django_db(transaction=True)
def test_a_first_save_made_during_the_deletion_fails_and_leaves_no_row() -> None:
    store_cards()
    create_movie(ANOTHER_FILM)
    client = Client(raise_request_exception=False)
    demo = start_demo(client).json()
    csrf = get_csrf_token(client)

    def save_another_film() -> int:
        close_old_connections()
        try:
            return json_patch(
                client,
                f"/api/user-movie-data/{ANOTHER_FILM}",
                {"user_watched": True},
                HTTP_X_CSRFTOKEN=csrf,
                HTTP_AUTHORIZATION=f"Bearer {demo['access_token']}",
            ).status_code
        finally:
            connection.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        with transaction.atomic():
            # holds the deletion up once it has begun, with the user locked
            UserMovieData.objects.select_for_update().get(
                user_id=demo["user_id"], movie_id=DUNE_PART_TWO
            )
            deletion = pool.submit(delete_in_a_thread)
            wait_for_blocked(1)
            save = pool.submit(save_another_film)
            wait_for_blocked(2)
        assert "Demos deleted: 1" in deletion.result(timeout=20)
        assert save.result(timeout=20) == HTTPStatus.INTERNAL_SERVER_ERROR

    assert not User.objects.filter(pk=demo["user_id"]).exists()
    assert not UserMovieData.objects.exists()


@pytest.mark.django_db(transaction=True)
def test_a_first_save_already_under_way_finishes_and_is_deleted_too() -> None:
    demo = add_demo("visitor")
    film = create_movie(ANOTHER_FILM)
    with ThreadPoolExecutor(max_workers=1) as pool:
        with transaction.atomic():
            create_user_movie_data(demo, film, user_watched=True)
            with connection.cursor() as cursor:
                # as its commit does, check that the user is there, which holds on to the row
                cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")
            deletion = pool.submit(delete_in_a_thread)
            wait_for_blocked(1)
        assert "Demos deleted: 1" in deletion.result(timeout=20)
    assert not UserMovieData.objects.exists()


@pytest.mark.django_db(transaction=True)
def test_a_viewing_already_being_saved_finishes_and_is_deleted_too() -> None:
    demo = add_demo("visitor")
    record = create_user_movie_data(demo, create_movie(ANOTHER_FILM), user_watched=True)
    with ThreadPoolExecutor(max_workers=1) as pool:
        with transaction.atomic():
            UserMovieData.objects.select_for_update().get(pk=record.pk)
            deletion = pool.submit(delete_in_a_thread)
            wait_for_blocked(1)
            UserMovieEntryService().create(
                demo, ANOTHER_FILM, UserMovieEntryWriteSchema(review="Late", time_zone="UTC")
            )
        assert "Demos deleted: 1" in deletion.result(timeout=20)
    assert not UserMovieEntry.objects.exists()
