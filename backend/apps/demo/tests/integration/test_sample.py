"""a new demo's lists read back as a person's own would, wherever its visitor is"""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import pytest
from freezegun import freeze_time

from apps.core.exceptions import ServiceUnavailableError
from apps.core.models import Movie
from apps.demo.services.sample_writer import write_sample
from apps.demo.tests import expected_sample as expected
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry
from apps.user_movie_data.schemas import (
    ActivityQuerySchema,
    HistoryChangesQuerySchema,
    HistoryChangesSchema,
    HistoryQuerySchema,
    LibraryQuerySchema,
)
from apps.user_movie_data.services.user_movie_data_service import UserMovieDataService
from apps.user_movie_data.services.user_movie_entry_service import UserMovieEntryService
from apps.user_movie_data.services.user_movie_history_service import UserMovieHistoryService
from apps.users.models import User

pytestmark = pytest.mark.django_db

AHEAD = ("Pacific/Kiritimati", datetime(2026, 12, 28, 11, tzinfo=UTC), date(2026, 12, 29))
BEHIND = ("Pacific/Honolulu", datetime(2026, 12, 28, 5, tzinfo=UTC), date(2026, 12, 27))
in_each_zone = pytest.mark.parametrize(
    ("zone_name", "now", "today"), [AHEAD, BEHIND], ids=["ahead of UTC", "behind UTC"]
)


def store_cards(*missing: int) -> None:
    assert len(set(expected.EVERY_FILM)) == 36
    Movie.objects.bulk_create(
        Movie(tmdb_id=film, title=f"Film {film}", release_date=date(2000, 1, 1))
        for film in expected.EVERY_FILM
        if film not in missing
    )


def fill(zone_name: str, now: datetime) -> User:
    user = User(username="demo-visitor", is_demo=True)
    user.save()
    with freeze_time(now):
        write_sample(user, ZoneInfo(zone_name))
    return user


def library(user: User, **query: object) -> list[int]:
    schema = LibraryQuerySchema.model_validate({"page_size": 100, **query})
    return [film.tmdb_id for film in UserMovieDataService().get_library(user, schema).results]


@in_each_zone
def test_the_lists_hold_the_films_in_order(zone_name: str, now: datetime, today: date) -> None:
    store_cards()
    user = fill(zone_name, now)

    queue = [*expected.NEXT_UP, *expected.REST_OF_WATCHLIST]
    assert library(user, watchlist=True, sort="queue") == queue
    assert library(user, next_up=True, sort="place") == expected.NEXT_UP
    assert library(user, favorite=True, sort="place") == expected.FAVORITES
    assert library(user, watchlist=True) == [film for _, day in expected.ADDED for film in day]
    assert library(user, watched=True) == [
        *(film for film, _, _ in expected.VIEWINGS),
        *(film for film, _ in expected.MARKED),
    ]
    assert set(library(user, liked=True)) == set(expected.FAVORITES)


@in_each_zone
def test_the_films_carry_their_ratings_and_last_viewings(
    zone_name: str, now: datetime, today: date
) -> None:
    store_cards()
    user = fill(zone_name, now)

    records = UserMovieDataService().get_library(
        user, LibraryQuerySchema(watched=True, page_size=100)
    )
    shown = {
        film.tmdb_id: (film.user_movie_data.user_rating, film.user_movie_data.last_logged_on)
        for film in records.results
        if film.user_movie_data
    }
    assert shown == {
        **{
            film: (stars * 2, today - timedelta(days=days))
            for film, days, stars in expected.VIEWINGS
        },
        **{film: (stars and stars * 2, None) for film, stars in expected.MARKED},
    }


@in_each_zone
def test_the_viewings_keep_their_days_and_reviews(
    zone_name: str, now: datetime, today: date
) -> None:
    store_cards()
    user = fill(zone_name, now)

    viewings = UserMovieEntryService().get_activity(user, ActivityQuerySchema(page_size=100))
    assert [
        (viewing.tmdb_id, viewing.watched_on, viewing.rating, viewing.rewatch, viewing.review)
        for viewing in viewings.results
    ] == [
        (
            film,
            today - timedelta(days=days),
            stars * 2,
            film in expected.REWATCHED,
            expected.REVIEWS.get(film),
        )
        for film, days, stars in expected.VIEWINGS
    ]
    for entry in UserMovieEntry.objects.filter(record__user=user):
        assert entry.made_on == entry.watched_on


@in_each_zone
def test_history_has_the_additions_the_marks_and_the_viewings(
    zone_name: str, now: datetime, today: date
) -> None:
    store_cards()
    user = fill(zone_name, now)

    rows = UserMovieHistoryService().get_history(user, HistoryQuerySchema(page_size=100)).results
    shown = [
        (row.day, row.field, row.count)
        if isinstance(row, HistoryChangesSchema)
        else (row.day, row.kind, row.tmdb_id)
        for row in rows
    ]
    by_day = [
        *((days, "viewing", film) for film, days, _ in expected.VIEWINGS),
        *((days, "watchlist", len(films)) for days, films in expected.ADDED),
        (expected.MARKED_DAYS_AGO, "watched", len(expected.MARKED)),
    ]
    assert shown == [
        (today - timedelta(days=days), kind, value)
        for days, kind, value in sorted(by_day, key=lambda row: row[0])
    ]

    def changed(days: int, field: str) -> list[int]:
        query = HistoryChangesQuerySchema.model_validate(
            {"day": today - timedelta(days=days), "field": field}
        )
        return [
            film.tmdb_id for film in UserMovieHistoryService().get_changes(user, query).results
        ]

    for days, films in expected.ADDED:
        assert changed(days, "watchlist") == films
    marked = [film for film, _ in expected.MARKED]
    assert changed(expected.MARKED_DAYS_AGO, "watched") == marked

    changes = UserMovieChange.objects.filter(record__user=user)
    assert changes.count() == changes.filter(from_entry=False, turned_on=True).count() == 21


@in_each_zone
def test_films_of_one_day_are_a_minute_apart_from_noon(
    zone_name: str, now: datetime, today: date
) -> None:
    store_cards()
    user = fill(zone_name, now)
    records = {
        record.movie_id: record for record in UserMovieData.objects.filter(user=user).iterator()
    }
    day = today - timedelta(days=71)
    noon = datetime.combine(day, time(12), tzinfo=ZoneInfo(zone_name))

    joined = [
        *(records[film].watchlist_added_at for film in expected.ADDED[-1][1]),
        *(records[film].watched_added_at for film, _ in expected.MARKED),
    ]
    assert joined == [noon - timedelta(minutes=minute) for minute in range(15)]
    for film in expected.FAVORITES:
        assert records[film].liked_added_at == records[film].watched_added_at
    for change in UserMovieChange.objects.filter(record__user=user):
        record = records[UserMovieData.objects.get(pk=change.record_id).movie_id]
        joined_at = (
            record.watchlist_added_at if change.field == "watchlist" else record.watched_added_at
        )
        assert change.created_at == joined_at
        assert change.made_on == change.created_at.astimezone(ZoneInfo(zone_name)).date()


def test_a_film_with_no_card_is_left_out_and_the_rest_keep_their_order() -> None:
    store_cards(expected.ARRIVAL)
    user = fill(*AHEAD[:2])

    favorites = [film for film in expected.FAVORITES if film != expected.ARRIVAL]
    viewed = [film for film, _, _ in expected.VIEWINGS if film != expected.ARRIVAL]
    assert UserMovieData.objects.filter(user=user).count() == 35
    assert library(user, favorite=True, sort="place") == favorites
    assert library(user, watched=True) == [*viewed, *(film for film, _ in expected.MARKED)]
    viewings = UserMovieEntryService().get_activity(user, ActivityQuerySchema(page_size=100))
    assert [viewing.tmdb_id for viewing in viewings.results] == viewed
    rows = UserMovieHistoryService().get_history(user, HistoryQuerySchema(page_size=100)).results
    assert [row.tmdb_id for row in rows if not isinstance(row, HistoryChangesSchema)] == viewed


@pytest.mark.parametrize("missing", expected.NEXT_UP)
def test_nothing_is_written_without_every_next_up_card(missing: int) -> None:
    store_cards(missing)
    with pytest.raises(ServiceUnavailableError):
        fill(*AHEAD[:2])
    assert not UserMovieData.objects.exists()
