"""fill a new demo account with the sample's films, marks, viewings and reviews"""

from __future__ import annotations

from collections import Counter
from datetime import datetime, time, timedelta
from typing import TYPE_CHECKING

from django.utils import timezone

from apps.core.exceptions import ServiceUnavailableError
from apps.core.models import Movie
from apps.demo.sample import (
    FAVORITES,
    MARKED_WATCHED,
    NEXT_UP,
    REST_OF_WATCHLIST,
    SAMPLE_FILMS,
    VIEWED,
    SampleFilm,
)
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry

if TYPE_CHECKING:
    from zoneinfo import ZoneInfo

    from apps.users.models import User

NOON = time(12)
NEXT_UP_RANKS = {film.tmdb_id: rank for rank, film in enumerate(NEXT_UP, start=1)}
FAVORITE_RANKS = {tmdb_id: rank for rank, tmdb_id in enumerate(FAVORITES, start=1)}


def write_sample(user: User, zone: ZoneInfo) -> None:
    """write the sample for a user who has no films, dated back from today in their zone.

    the rows are written directly, since a save would date everything now. the caller holds the
    transaction. a film with no stored card is left out, which leaves a gap in its list's ranks,
    as leaving a list does.

    Raises:
        ServiceUnavailableError: a Next Up film has no stored card. nothing has been written.
    """
    stored = set(
        Movie.objects.filter(pk__in=[film.tmdb_id for film in SAMPLE_FILMS]).values_list(
            "pk", flat=True
        )
    )
    if not stored.issuperset(NEXT_UP_RANKS):
        raise ServiceUnavailableError("The demo isn't ready. Try again later.")

    joined = _join_times(zone)
    records = {
        record.movie_id: record
        for record in UserMovieData.objects.bulk_create(
            _record(user, film, joined[film.tmdb_id])
            for film in SAMPLE_FILMS
            if film.tmdb_id in stored
        )
    }
    UserMovieEntry.objects.bulk_create(
        UserMovieEntry(
            record=records[film.tmdb_id],
            watched_on=joined[film.tmdb_id].date(),
            made_on=joined[film.tmdb_id].date(),
            rating=_stored_rating(film),
            rewatch=film.rewatch,
            review=film.review,
        )
        for film in VIEWED
        if film.tmdb_id in stored
    )
    UserMovieChange.objects.bulk_create(
        UserMovieChange(
            record=records[film.tmdb_id],
            field=field,
            turned_on=True,
            from_entry=False,
            created_at=joined[film.tmdb_id],
            made_on=joined[film.tmdb_id].date(),
        )
        for field, films in (
            (UserMovieChange.Field.WATCHLIST, (*NEXT_UP, *REST_OF_WATCHLIST)),
            (UserMovieChange.Field.WATCHED, MARKED_WATCHED),
        )
        for film in films
        if film.tmdb_id in stored
    )


def _join_times(zone: ZoneInfo) -> dict[int, datetime]:
    """when each film joined its list: from noon, those of one day a minute apart, first latest"""
    today = timezone.localdate(timezone=zone)
    on_day: Counter[int] = Counter()
    joined: dict[int, datetime] = {}
    for film in SAMPLE_FILMS:
        noon = datetime.combine(today - timedelta(days=film.days_ago), NOON, tzinfo=zone)
        joined[film.tmdb_id] = noon - timedelta(minutes=on_day[film.days_ago])
        on_day[film.days_ago] += 1
    return joined


def _record(user: User, film: SampleFilm, joined: datetime) -> UserMovieData:
    watched = film in VIEWED or film in MARKED_WATCHED
    liked = film.tmdb_id in FAVORITE_RANKS
    return UserMovieData(
        user=user,
        movie_id=film.tmdb_id,
        user_on_watchlist=not watched,
        watchlist_added_at=None if watched else joined,
        user_next_up=film.tmdb_id in NEXT_UP_RANKS,
        next_up_rank=NEXT_UP_RANKS.get(film.tmdb_id),
        user_watched=watched,
        watched_added_at=joined if watched else None,
        user_rating=_stored_rating(film),
        user_liked=liked,
        liked_added_at=joined if liked else None,
        user_favorite=liked,
        favorite_rank=FAVORITE_RANKS.get(film.tmdb_id),
    )


def _stored_rating(film: SampleFilm) -> int | None:
    """the rating as the site stores it, in half stars"""
    return None if film.stars is None else int(film.stars * 2)
