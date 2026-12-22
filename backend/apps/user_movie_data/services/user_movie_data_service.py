"""persist and read a user's movie state, with TMDB at the external boundary"""

from __future__ import annotations

from dataclasses import dataclass
from zoneinfo import ZoneInfo

from django.contrib.auth.models import AbstractBaseUser
from django.db import transaction
from django.db.models import QuerySet
from django.utils import timezone

from apps.core.exceptions import InvalidInputError, NotFoundError
from apps.core.pagination import paginate_queryset
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.movie.schemas import MovieListItemSchema, MovieListResponseSchema, StillAimSchema
from apps.movie.services.still_aim_service import StillAimService, stored_aim
from apps.user_movie_data.models import UserMovieChange, UserMovieData
from apps.user_movie_data.schemas import (
    LibraryQuerySchema,
    OrderedMovieListName,
    UserMovieDataSchema,
    UserMovieStateSchema,
)
from apps.user_movie_data.services.list_order import (
    apply_list_joins,
    apply_list_leaves,
    lock_join_records,
    move_list_member,
    prepare_list_changes,
    restore_list_memberships,
)
from apps.user_movie_data.services.mark_memory import Mark, MarkMemory, MarkSnapshot, press_field
from apps.user_movie_data.services.movie_card import get_or_fetch_card
from apps.user_movie_data.services.movie_state_rules import (
    apply_record_save,
    record_changes,
    stamp_list_joins,
)


@dataclass(frozen=True)
class UserMovieDataSaveResult:
    record: UserMovieData
    created: bool
    before: UserMovieStateSchema
    full_lists: list[OrderedMovieListName]
    reversed: bool


class UserMovieDataService:
    """scope every user-data operation to its owner and inject only the clients of TMDB"""

    def __init__(
        self,
        tmdb_client: TMDBApiClient | None = None,
        still_aim_service: StillAimService | None = None,
    ) -> None:
        self._tmdb_client = tmdb_client if tmdb_client is not None else TMDBApiClient()
        self._still_aim_service = (
            still_aim_service if still_aim_service is not None else StillAimService()
        )
        self._mark_memory = MarkMemory()

    def save(
        self, user: AbstractBaseUser, tmdb_id: int, fields: dict[str, object]
    ) -> UserMovieDataSaveResult:
        """apply supplied fields and derived rules under the user's movie lock

        once they are committed, a film this put on the watchlist or in Next Up has its still's
        subject found, if it wasn't already.
        """
        field = press_field(fields)
        allowed = {
            "user_watched",
            "user_on_watchlist",
            "user_liked",
            "user_next_up",
            "user_favorite",
            "next_up_position",
            "favorite_position",
            "user_rating",
        }
        changes = {key: value for key, value in fields.items() if key in allowed}
        if not changes:
            raise InvalidInputError("Provide at least one movie data field")
        joins, leaves = prepare_list_changes(changes)
        if changes.get("user_watched") is False and changes.get("user_rating") is not None:
            raise InvalidInputError("A rating requires a watched movie")

        if changes.get("user_watched") is False and changes.get("user_liked") is True:
            raise InvalidInputError("A like requires a watched movie")

        movie = get_or_fetch_card(self._tmdb_client, tmdb_id)
        undo = fields.get("undo") is True

        with transaction.atomic():
            if joins or field is not None:
                record, created, locked = lock_join_records(
                    user, movie, joins, all_lists=field is not None
                )
            else:
                record, created = UserMovieData.objects.select_for_update().get_or_create(
                    user=user, movie=movie
                )
                locked = []
            now = timezone.now()
            before = UserMovieStateSchema.from_record(record)
            mark = (
                self._mark_memory.take(record, field, fields[field], now)
                if field is not None
                else None
            )
            if mark is not None:
                full_lists = self._restore_mark(record, mark, locked)
            else:
                snapshot = MarkSnapshot.capture(record, before) if field is not None else None
                previous: dict[str, object] = before.model_dump()
                full_lists = apply_list_joins(record, joins, locked, undo=undo)
                apply_record_save(record, changes)
                apply_list_leaves(record, leaves)
                stamp_list_joins(record, previous, now, undo=undo)
                record.save()
                zone_name = fields.get("time_zone")
                zone = ZoneInfo(zone_name) if isinstance(zone_name, str) else ZoneInfo("UTC")
                record_changes(
                    record, previous, set(changes), now, now.astimezone(zone).date(), undo=undo
                )
                if field is not None and snapshot is not None:
                    self._mark_memory.remember(record, field, snapshot, now)
            result = UserMovieDataSaveResult(
                record=self.get_by_tmdb_id(user, tmdb_id),
                created=created,
                before=before,
                full_lists=full_lists,
                reversed=mark is not None,
            )
        saved = result.record
        if (saved.user_on_watchlist and not before.user_on_watchlist) or (
            saved.user_next_up and not before.user_next_up
        ):
            # after the commit, so the download holds no lock on the user's films
            self._still_aim_service.aim_for(saved.movie.backdrop_path, tmdb_id)
        return result

    @staticmethod
    def _restore_mark(
        record: UserMovieData, mark: Mark, locked: list[UserMovieData]
    ) -> list[OrderedMovieListName]:
        snapshot = mark.snapshot
        state = snapshot.state
        record.user_watched = state.user_watched
        record.user_on_watchlist = state.user_on_watchlist
        record.user_liked = state.user_liked
        record.user_rating = state.user_rating
        record.watched_added_at = snapshot.watched_added_at
        record.watchlist_added_at = snapshot.watchlist_added_at
        record.liked_added_at = snapshot.liked_added_at
        full_lists = restore_list_memberships(
            record,
            state,
            {"next_up_rank": snapshot.next_up_rank, "favorite_rank": snapshot.favorite_rank},
            locked,
        )
        record.save()
        UserMovieChange.objects.filter(record=record, created_at=mark.marked_at).delete()
        return full_lists

    def move(
        self, user: AbstractBaseUser, tmdb_id: int, list_name: OrderedMovieListName, position: int
    ) -> UserMovieData:
        """place a film in one of its owner's lists and return its state under the same locks"""
        with transaction.atomic():
            move_list_member(user, tmdb_id, list_name, position)
            return self.get_by_tmdb_id(user, tmdb_id)

    def delete(self, user: AbstractBaseUser, tmdb_id: int) -> None:
        """delete the requesting user's state while keeping its movie card"""
        records = UserMovieData.objects.filter(user=user, movie_id=tmdb_id)
        if not self.delete_records(records):
            raise NotFoundError("User movie data not found for this TMDB ID")

    @staticmethod
    def delete_records(records: QuerySet[UserMovieData]) -> int:
        """lock an authorized selection of records before collecting dependent entries"""
        with transaction.atomic():
            record_ids = list(
                records.order_by("pk").select_for_update(of=("self",)).values_list("pk", flat=True)
            )
            if record_ids:
                UserMovieData.objects.filter(pk__in=record_ids).delete()
            return len(record_ids)

    def get_by_tmdb_id(self, user: AbstractBaseUser, tmdb_id: int) -> UserMovieData:
        record = (
            UserMovieData.objects.get_queryset()
            .for_user(user)
            .with_log_summary()
            .select_related("movie")
            .filter(movie_id=tmdb_id)
            .first()
        )
        if record is None:
            raise NotFoundError("User movie data not found for this TMDB ID")
        return record

    def get_library(
        self, user: AbstractBaseUser, query: LibraryQuerySchema | None = None
    ) -> MovieListResponseSchema:
        """read stored cards, sorting added by the first filtered list's join time"""
        query = query if query is not None else LibraryQuerySchema()
        records = (
            UserMovieData.objects.get_queryset()
            .for_user(user)
            .with_log_summary()
            .select_related("movie")
            .annotate(backdrop_aim=stored_aim("movie__backdrop_path"))
        )
        if query.watchlist:
            records = records.on_watchlist()
        if query.watched:
            records = records.watched()
        if query.liked:
            records = records.liked()
        if query.rated:
            records = records.rated()
        if not any(
            (
                query.watchlist,
                query.watched,
                query.liked,
                query.rated,
                query.next_up,
                query.favorite,
            )
        ):
            records = records.with_state()
        if query.next_up is not None:
            records = records.filter(user_next_up=query.next_up)
        if query.favorite is not None:
            records = records.filter(user_favorite=query.favorite)
        joined_lists = [
            field
            for active, field in [
                (query.watchlist, "watchlist_added_at"),
                (query.watched, "watched_added_at"),
                (query.liked, "liked_added_at"),
            ]
            if active
        ]
        added_field = joined_lists[0] if joined_lists else "created_at"
        records = records.ordered_for_library(
            query.sort, query.direction, added_field, next_up=query.next_up is True
        )
        rows, metadata = paginate_queryset(records, query.page, query.page_size)
        movies: list[MovieListItemSchema] = []
        for record in rows:
            movie = record.movie
            movies.append(
                MovieListItemSchema(
                    tmdb_id=movie.tmdb_id,
                    title=movie.title,
                    poster_path=movie.poster_path,
                    backdrop_path=movie.backdrop_path,
                    backdrop_aim=(
                        StillAimSchema.model_validate(record.backdrop_aim)
                        if record.backdrop_aim is not None
                        else None
                    ),
                    release_date=movie.release_date,
                    vote_average=movie.vote_average,
                    vote_count=movie.vote_count,
                    runtime=movie.runtime,
                    genre_ids=movie.genre_ids,
                    overview=movie.overview,
                    user_movie_data=UserMovieDataSchema.from_record(record),
                )
            )
        return MovieListResponseSchema(**metadata, results=movies, next_tmdb_page_start=None)
