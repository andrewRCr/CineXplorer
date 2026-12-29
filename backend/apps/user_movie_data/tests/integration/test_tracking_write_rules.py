"""ordered writes keep their locks and preserve film tracking history"""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from django.db import OperationalError, connection, transaction
from django.test import Client
from django.utils import timezone
from freezegun import freeze_time
from psycopg.errors import LockNotAvailable

from apps.core.tests.test_helpers import (
    authenticate_client,
    create_user,
    json_patch,
    json_post,
    json_put,
)
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

pytestmark = pytest.mark.django_db
RECORD_URL = "/api/user-movie-data/550"


@pytest.fixture
def signed_in() -> tuple[Client, User]:
    user = create_user()
    client = Client()
    authenticate_client(client, user.username, "testpass123")
    return client, user


def _lock_row_nowait(model: type[User] | type[UserMovieData], pk: int) -> None:
    try:
        with transaction.atomic():
            model.objects.select_for_update(nowait=True, no_key=True).get(pk=pk)
    finally:
        connection.close()


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("operation", ["move", "press"])
@pytest.mark.parametrize("lock_target", ["owner", "unchanged member"])
def test_list_writes_hold_the_owner_and_member_locks(
    signed_in: tuple[Client, User], operation: str, lock_target: str
) -> None:
    client, user = signed_in
    for rank in (1, 2):
        create_user_movie_data(
            user,
            create_movie(549 + rank),
            user_watched=True,
            user_next_up=True,
            next_up_rank=rank,
        )
    member = create_user_movie_data(
        user, create_movie(552), user_watched=True, user_next_up=True, next_up_rank=3
    )
    model, pk = (User, user.pk) if lock_target == "owner" else (UserMovieData, member.pk)

    # the request's writes finish, but its locks stay held until this transaction commits
    with ThreadPoolExecutor(max_workers=1) as pool, transaction.atomic():
        if operation == "move":
            response = json_put(client, f"{RECORD_URL}/place", {"list": "next_up", "position": 2})
        else:
            response = json_patch(client, RECORD_URL, {"user_liked": True, "press": True})
        assert response.status_code == 200, response.content

        # a different connection must be refused even on a member whose rank did not change
        with pytest.raises(OperationalError) as refused:
            pool.submit(_lock_row_nowait, model, pk).result(timeout=10)
        assert isinstance(refused.value.__cause__, LockNotAvailable)


def test_watched_press_cannot_restore_the_state_from_before_a_log(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user)

    with freeze_time(timezone.now()) as clock:
        watched = json_patch(client, RECORD_URL, {"user_watched": True, "press": True})
        assert watched.status_code == 200, watched.content
        assert watched.json()["user_watched"] is True
        clock.tick(timedelta(seconds=1))
        logged = json_post(
            client,
            f"{RECORD_URL}/entries",
            {"watched_on": "2020-01-01", "time_zone": "UTC"},
        )
        assert logged.status_code == 201, logged.content
        clock.tick(timedelta(seconds=1))

        refused = json_patch(client, RECORD_URL, {"user_watched": False, "press": True})

    assert refused.status_code == 409, refused.content
    assert refused.json()["detail"] == "Delete this film's entries before marking it unwatched"
    record.refresh_from_db()
    assert record.user_watched is True
    assert UserMovieEntry.objects.filter(record=record, pk=logged.json()["entry"]["id"]).exists()


def test_a_later_rating_save_appends_without_rewriting_history(
    signed_in: tuple[Client, User],
) -> None:
    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True)
    changes = UserMovieChange.objects.filter(record=record, field=UserMovieChange.Field.RATING)

    with freeze_time(timezone.now()) as clock:
        first = json_patch(client, RECORD_URL, {"user_rating": 6})
        assert first.status_code == 200, first.content
        original = changes.values().get()
        clock.tick(timedelta(seconds=1))
        second = json_patch(client, RECORD_URL, {"user_rating": 8})
        assert second.status_code == 200, second.content

    assert changes.values().get(pk=original["id"]) == original
    assert list(changes.order_by("created_at", "pk").values_list("rating", flat=True)) == [6, 8]
