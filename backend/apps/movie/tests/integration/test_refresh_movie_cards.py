"""the nightly run keeps cards fresh, drops old still aims and finds missing ones"""

import logging
from collections.abc import Callable
from datetime import timedelta
from io import StringIO
from unittest.mock import Mock, patch

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import OperationalError, connection
from django.test.utils import override_settings
from django.utils import timezone
from freezegun import freeze_time

from apps.core.models import Movie
from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.tests.test_helpers import create_user
from apps.movie.management.commands.refresh_movie_cards import Command
from apps.movie.models import StillAim
from apps.movie.services.still_aim_service import StillAimService
from apps.movie.services.tmdb_image_client import StillConnectionError, StillHTTPStatusError
from apps.movie.tests.still_stub import PHOTOGRAPH, StillStub, is_photographs_aim
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data

pytestmark = pytest.mark.django_db


def configured_stub(*movie_ids: int) -> TMDBStub:
    stub = TMDBStub()
    for movie_id in movie_ids:
        stub.add_movie(
            create_tmdb_movie_detail(
                movie_id,
                f"Refreshed {movie_id}",
                "2020-01-01",
                8.5,
                runtime=117,
                backdrop_path=f"/still_{movie_id}.jpg",
            )
        )
    return stub


def test_refresh_orders_null_then_oldest_and_updates_timestamps() -> None:
    with freeze_time("2026-11-01 12:00:00"):
        create_movie(111, title="Old", runtime=80, refreshed_at=timezone.now() + timedelta(days=8))
        create_movie(222, title="Old", runtime=80, refreshed_at=timezone.now() + timedelta(days=1))
        create_movie(333, title="Old", runtime=80)
    stub = configured_stub(111, 222, 333)
    output = StringIO()
    with freeze_time("2026-11-10 12:00:00"):
        call_command(Command(tmdb_client=stub), stdout=output)
        for movie in Movie.objects.all():
            assert movie.title == f"Refreshed {movie.tmdb_id}"
            assert movie.runtime == 117
            assert movie.refreshed_at == timezone.now()
            assert movie.updated_at == timezone.now()
            assert movie.created_at < movie.updated_at
            assert movie.backdrop_path == f"/still_{movie.tmdb_id}.jpg"
    assert stub.requested_ids == [333, 222, 111]
    assert "Refreshed: 3; failed: 0" in output.getvalue()
    assert Movie.objects.count() == 3


@override_settings(TMDB_READ_ACCESS_TOKEN="test-token")
def test_scalar_tmdb_json_does_not_end_the_nightly_refresh() -> None:
    bad = create_movie(111, title="Keep card")
    later = create_movie(222, refreshed_at=timezone.now() - timedelta(days=1))
    create_user_movie_data(create_user(), later, user_on_watchlist=True)
    malformed = Mock(status_code=200, headers={}, content=b"null")
    malformed.json.return_value = None
    valid = Mock(status_code=200, headers={}, content=b"{}")
    valid.json.return_value = configured_stub(222).details[222].get_json_data()
    client = TMDBApiClient()
    output = StringIO()

    with (
        patch.object(client.session, "get", side_effect=[malformed, valid]) as get,
        pytest.raises(CommandError, match="Stale TMDB IDs: 111"),
    ):
        call_command(Command(client, StillAimService(photographs(222))), stdout=output)

    assert get.call_count == 2
    bad.refresh_from_db()
    later.refresh_from_db()
    assert bad.title == "Keep card"
    assert bad.refreshed_at is None
    assert later.title == "Refreshed 222"
    assert StillAim.objects.filter(backdrop_path="/still_222.jpg").exists()
    assert "Refreshed: 1; failed: 1" in output.getvalue()
    assert "Listed stills without a record: 0" in output.getvalue()


def test_twenty_minute_budget_leaves_unvisited_rows_for_next_run() -> None:
    with freeze_time("2026-11-10 12:00:00") as clock:
        create_movie(333)
        create_movie(222, refreshed_at=timezone.now() - timedelta(days=3))
        last = create_movie(111, refreshed_at=timezone.now() - timedelta(days=1))
        unchanged = last.refreshed_at

        class SlowTMDB(TMDBStub):
            def get_movie_details(self, movie_id: int, **kwargs: object) -> ApiResponse:
                clock.tick(delta=timedelta(minutes=10))
                return super().get_movie_details(movie_id, **kwargs)

        stub = SlowTMDB()
        for movie_id in (111, 222, 333):
            stub.add_movie(
                create_tmdb_movie_detail(movie_id, f"Refreshed {movie_id}", "2020-01-01", 8.0)
            )
        output = StringIO()
        call_command(Command(tmdb_client=stub), stdout=output)
        last.refresh_from_db()
        assert last.refreshed_at == unchanged
        assert (
            Movie.objects.filter(refreshed_at__gte=timezone.now() - timedelta(minutes=20)).count()
            == 2
        )
        assert Movie.objects.count() == 3
        assert stub.requested_ids == [333, 222]
        assert "Refreshed: 2; failed: 0" in output.getvalue()


@pytest.mark.parametrize(
    "failure", ["timeout", "server", "busy", "invalid", "removed", "never_refreshed"]
)
def test_failed_stale_row_is_unchanged_and_reports_its_id_last(failure: str) -> None:
    with freeze_time("2026-11-10 12:00:00"):
        create_movie(
            title="Keep card",
            runtime=80,
            refreshed_at=None
            if failure == "never_refreshed"
            else timezone.now() - timedelta(days=8),
        )
        before = Movie.objects.values().get(pk=550)
        stub = TMDBStub()
        if failure == "invalid":
            stub.details[550] = ApiResponse(status_code=200, data={"id": 550})
        else:
            status = {
                "timeout": 504,
                "server": 500,
                "busy": 429,
                "removed": 404,
                "never_refreshed": 500,
            }[failure]
            stub.add_error(550, status, timeout=failure == "timeout")
        output = StringIO()
        with pytest.raises(CommandError, match="Stale TMDB IDs: 550"):
            call_command(Command(tmdb_client=stub), stdout=output)
        assert "Refreshed: 0; failed: 1" in output.getvalue()
        assert Movie.objects.values().get(pk=550) == before


@pytest.mark.parametrize("age", [2, 7])
def test_failed_row_no_more_than_seven_days_old_does_not_fail_run(age: int) -> None:
    with freeze_time("2026-11-10 12:00:00"):
        create_movie(refreshed_at=timezone.now() - timedelta(days=age))
        before = Movie.objects.values().get(pk=550)
        stub = TMDBStub()
        stub.add_error(550, 500)
        output = StringIO()
        call_command(Command(tmdb_client=stub), stdout=output)
        assert "Refreshed: 0; failed: 1" in output.getvalue()
        assert Movie.objects.values().get(pk=550) == before


def test_empty_catalogue_reports_zero_counts_without_request() -> None:
    stub = TMDBStub()
    output = StringIO()
    call_command(Command(tmdb_client=stub), stdout=output)
    assert "Refreshed: 0; failed: 0" in output.getvalue()
    assert stub.requested_ids == []


@pytest.mark.parametrize("field", ["title", "poster_path", "backdrop_path"])
@pytest.mark.parametrize("age", [2, 8])
def test_unstorable_card_keeps_its_row_and_refreshes_later_movies(field: str, age: int) -> None:
    with freeze_time("2026-11-10 12:00:00"):
        create_movie(550, title="Keep card", refreshed_at=timezone.now() - timedelta(days=age))
        create_movie(551, refreshed_at=timezone.now() - timedelta(days=1))
        before = Movie.objects.values().get(pk=550)
        stub = configured_stub(550, 551)
        payload = create_tmdb_movie_detail(550, "Title", "2020-01-01", 8.0).model_dump()
        payload[field] = "x" * 256
        stub.details[550] = ApiResponse(status_code=200, data=payload)
        output = StringIO()
        if age > 7:
            with pytest.raises(CommandError, match="Stale TMDB IDs: 550"):
                call_command(Command(tmdb_client=stub), stdout=output)
        else:
            call_command(Command(tmdb_client=stub), stdout=output)
        assert Movie.objects.values().get(pk=550) == before
        refreshed = Movie.objects.get(pk=551)
        assert refreshed.title == "Refreshed 551"
        assert refreshed.refreshed_at == timezone.now()
        assert stub.requested_ids == [550, 551]
        assert Movie.objects.count() == 2
        assert "Refreshed: 1; failed: 1" in output.getvalue()


def create_aim(path: str, age: timedelta = timedelta()) -> None:
    record = StillAim.objects.create(backdrop_path=path, aspect_ratio=16 / 9)
    StillAim.objects.filter(pk=record.pk).update(created_at=timezone.now() - age)


def list_films(*movie_ids: int, **card: object) -> None:
    """store films, freshly refreshed, and put them on one user's watchlist"""
    user = create_user()
    for movie_id in movie_ids:
        path = f"/still_{movie_id}.jpg"
        movie = create_movie(
            movie_id, **{"backdrop_path": path, "refreshed_at": timezone.now(), **card}
        )
        create_user_movie_data(user, movie, user_on_watchlist=True)


def photographs(*movie_ids: int) -> StillStub:
    image = PHOTOGRAPH.read_bytes()
    return StillStub({f"/still_{movie_id}.jpg": image for movie_id in movie_ids})


@pytest.mark.parametrize("cards", ["refreshed", "failed", "stale"])
def test_records_older_than_four_months_are_deleted_before_the_first_card(cards: str) -> None:
    kept_when_read: list[list[str]] = []

    class Watching(TMDBStub):
        def get_movie_details(self, movie_id: int, **kwargs: object) -> ApiResponse:
            kept_when_read.append(list(StillAim.objects.values_list("backdrop_path", flat=True)))
            return super().get_movie_details(movie_id, **kwargs)

    stub = Watching()
    if cards == "refreshed":
        stub.add_movie(create_tmdb_movie_detail(550, "Refreshed", "2020-01-01", 8.0))
    else:
        stub.add_error(550, 500)
    with freeze_time("2026-11-10 12:00:00"):
        create_movie(refreshed_at=timezone.now() - timedelta(days=8 if cards == "stale" else 2))
        create_aim("/old.jpg", timedelta(days=120, seconds=1))
        create_aim("/kept.jpg", timedelta(days=120))
        command = Command(tmdb_client=stub)
        if cards == "stale":
            with pytest.raises(CommandError, match="Stale TMDB IDs: 550"):
                call_command(command, stdout=StringIO())
        else:
            call_command(command, stdout=StringIO())

    assert kept_when_read == [["/kept.jpg"]]


def test_a_failed_delete_ends_the_run_before_any_card_is_read() -> None:
    create_movie()
    stub = configured_stub(550)

    def refuse(
        execute: Callable[..., object], sql: str, params: object, many: bool, context: object
    ) -> object:
        if sql.startswith("DELETE") and "movie_stillaim" in sql:
            raise OperationalError("the database refused the statement")
        return execute(sql, params, many, context)

    with connection.execute_wrapper(refuse), pytest.raises(OperationalError):
        call_command(Command(tmdb_client=stub), stdout=StringIO())

    assert stub.requested_ids == []


def test_listed_stills_without_a_record_are_detected_once_after_the_cards() -> None:
    requested: list[object] = []

    class Cards(TMDBStub):
        def get_movie_details(self, movie_id: int, **kwargs: object) -> ApiResponse:
            requested.append(movie_id)
            return super().get_movie_details(movie_id, **kwargs)

    class Stills(StillStub):
        def get_still(self, backdrop_path: str) -> bytes:
            requested.append(backdrop_path)
            return super().get_still(backdrop_path)

    users = [create_user(username=name, email=f"{name}@example.com") for name in ("one", "two")]
    films = {movie_id: create_movie(movie_id) for movie_id in (666, 555, 444, 333, 222, 111)}
    for user in users:
        create_user_movie_data(user, films[333], user_on_watchlist=True)
    create_user_movie_data(users[0], films[111], user_next_up=True)
    create_user_movie_data(users[1], films[222], user_on_watchlist=True)
    create_user_movie_data(users[0], films[444], user_on_watchlist=True)
    create_user_movie_data(users[0], films[555], user_watched=True, user_liked=True)
    create_aim("/still_444.jpg")
    # the cards bring the films' stills, which no stored row had
    cards = Cards()
    cards.details = configured_stub(*films).details
    cards.details[222] = ApiResponse(
        status_code=200,
        data=create_tmdb_movie_detail(222, "No still", "2020-01-01", 8.0).model_dump(),
    )
    stills = Stills(photographs(111, 333).images)
    output = StringIO()

    call_command(Command(cards, StillAimService(stills)), stdout=output)

    assert sorted(str(card) for card in requested[:6]) == [str(film) for film in sorted(films)]
    assert requested[6:] == ["/still_111.jpg", "/still_333.jpg"]
    for path in ("/still_111.jpg", "/still_333.jpg"):
        record = StillAim.objects.get(backdrop_path=path)
        assert is_photographs_aim(record.aim_x, record.aim_y)
    assert "Listed stills without a record: 0" in output.getvalue()


@pytest.mark.parametrize(
    ("cards_took", "detected"), [(1195, ["/still_111.jpg"]), (1195.5, []), (1200, [])]
)
def test_a_detection_starts_only_with_five_seconds_left(
    cards_took: float, detected: list[str]
) -> None:
    with freeze_time("2026-11-10 12:00:00") as clock:
        list_films(111, 222)

        class SlowTMDB(TMDBStub):
            def get_movie_details(self, movie_id: int, **kwargs: object) -> ApiResponse:
                if not self.requested_ids:
                    clock.tick(delta=timedelta(seconds=cards_took))
                return super().get_movie_details(movie_id, **kwargs)

        class SlowStills(StillStub):
            def get_still(self, backdrop_path: str) -> bytes:
                clock.tick(delta=timedelta(milliseconds=100))
                return super().get_still(backdrop_path)

        cards = SlowTMDB()
        cards.details = configured_stub(111, 222).details
        stills = SlowStills(photographs(111, 222).images)
        output = StringIO()

        call_command(Command(cards, StillAimService(stills)), stdout=output)

    assert stills.requested == detected
    assert f"Listed stills without a record: {2 - len(detected)}" in output.getvalue()


def test_the_count_is_of_distinct_listed_stills_left_without_a_record() -> None:
    class Failing(StillStub):
        def get_still(self, backdrop_path: str) -> bytes:
            if backdrop_path == "/shared.jpg":
                self.requested.append(backdrop_path)
                raise StillHTTPStatusError
            return super().get_still(backdrop_path)

    list_films(111, 222, 333, 444)
    cards = configured_stub(333)
    for movie_id, path in ((111, "/shared.jpg"), (222, "/shared.jpg"), (444, None)):
        cards.add_movie(
            create_tmdb_movie_detail(movie_id, "Film", "2020-01-01", 8.0, backdrop_path=path)
        )
    stills = Failing(photographs(333).images)
    output = StringIO()

    call_command(Command(cards, StillAimService(stills)), stdout=output)

    assert stills.requested == ["/shared.jpg", "/still_333.jpg"]
    assert "Listed stills without a record: 1" in output.getvalue()


def test_nightly_refresh_counts_stills_left_during_an_image_host_pause() -> None:
    class Stills(StillStub):
        def get_still(self, backdrop_path: str) -> bytes:
            if backdrop_path == "/still_111.jpg":
                raise StillConnectionError
            return super().get_still(backdrop_path)

    list_films(111, 222)
    output = StringIO()
    stills = Stills(photographs(222).images)

    call_command(Command(configured_stub(111, 222), StillAimService(stills)), stdout=output)

    assert "Refreshed: 2; failed: 0" in output.getvalue()
    assert "Listed stills without a record: 2" in output.getvalue()
    assert not StillAim.objects.exists()


def test_both_totals_follow_the_stills_log_lines() -> None:
    # as in the maintenance journal, which keeps only the last lines of a failed run
    output = StringIO()
    log = logging.getLogger("cinexplorer.movie")
    handler = logging.StreamHandler(output)
    list_films(111, 222)
    stills = photographs(111)
    stills.images["/still_222.jpg"] = b"not an image"

    log.addHandler(handler)
    try:
        call_command(Command(configured_stub(111, 222), StillAimService(stills)), stdout=output)
    finally:
        log.removeHandler(handler)

    lines = output.getvalue().splitlines()
    assert any("Still aim failed | tmdb_id=222" in line for line in lines)
    assert lines[-2:] == ["Refreshed: 2; failed: 0", "Listed stills without a record: 1"]


def test_a_failed_search_for_missing_stills_leaves_the_stale_report_to_run(
    caplog: pytest.LogCaptureFixture,
) -> None:
    def refuse(
        execute: Callable[..., object], sql: str, params: object, many: bool, context: object
    ) -> object:
        if sql.startswith("SELECT") and "movie_stillaim" in sql:
            raise OperationalError("the database refused the statement")
        return execute(sql, params, many, context)

    cards = TMDBStub()
    cards.add_error(111, 500)
    list_films(111, refreshed_at=timezone.now() - timedelta(days=8))
    output = StringIO()

    with (
        connection.execute_wrapper(refuse),
        pytest.raises(CommandError, match="Stale TMDB IDs: 111"),
    ):
        call_command(Command(cards, StillAimService(StillStub())), stdout=output)

    assert "Listed stills without a record: unavailable" in output.getvalue()
    [record] = [entry for entry in caplog.records if "still" in entry.getMessage().lower()]
    assert record.levelname == "ERROR"
    assert "OperationalError" in record.getMessage()
    assert "refused" not in record.getMessage()
    assert record.exc_info is None
