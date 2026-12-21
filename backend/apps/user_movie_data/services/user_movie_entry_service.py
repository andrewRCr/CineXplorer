"""write private viewing and review history under the owning film's record lock"""

from datetime import date
from uuid import UUID
from zoneinfo import ZoneInfo

from django.contrib.auth.models import AbstractBaseUser
from django.db import transaction
from django.utils import timezone

from apps.core.exceptions import InvalidInputError, NotFoundError
from apps.core.pagination import paginate_queryset
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.core.utils.schemas import PaginatedResponse
from apps.user_movie_data.models import UserMovieData, UserMovieEntry
from apps.user_movie_data.schemas import (
    ActivityEntrySchema,
    ActivityQuerySchema,
    MovieEntriesSchema,
    UserMovieDataSchema,
    UserMovieEntryCreateResponseSchema,
    UserMovieEntryEditResponseSchema,
    UserMovieEntrySchema,
    UserMovieEntryWriteResponseSchema,
    UserMovieEntryWriteSchema,
    UserMovieStateSchema,
)
from apps.user_movie_data.services.list_order import apply_list_leaves
from apps.user_movie_data.services.movie_card import get_or_fetch_card
from apps.user_movie_data.services.movie_state_rules import (
    CHANGE_FIELDS,
    apply_entry_create,
    record_changes,
    stamp_list_joins,
)
from apps.user_movie_data.services.user_movie_data_service import UserMovieDataService


class UserMovieEntryService:
    """serialize writes of a film's history with writes of its current facts"""

    def __init__(self, tmdb_client: TMDBApiClient | None = None) -> None:
        self._tmdb_client = tmdb_client if tmdb_client is not None else TMDBApiClient()
        self._records = UserMovieDataService(tmdb_client=self._tmdb_client)

    @staticmethod
    def _validate(payload: UserMovieEntryWriteSchema) -> tuple[ZoneInfo, date]:
        zone = ZoneInfo(payload.time_zone)
        today = timezone.now().astimezone(zone).date()
        if payload.watched_on is None and payload.review is None:
            raise InvalidInputError("Provide a viewing date or a review")
        if payload.rewatch and payload.watched_on is None:
            raise InvalidInputError("A rewatch requires a viewing date")
        if payload.watched_on is not None and payload.watched_on > today:
            raise InvalidInputError("A viewing date cannot be in the future")
        return zone, today

    def _response(
        self, user: AbstractBaseUser, tmdb_id: int, entry: UserMovieEntry
    ) -> UserMovieEntryWriteResponseSchema:
        return UserMovieEntryWriteResponseSchema(
            entry=UserMovieEntrySchema.from_entry(entry, tmdb_id),
            record=UserMovieDataSchema.from_record(self._records.get_by_tmdb_id(user, tmdb_id)),
        )

    def create(
        self,
        user: AbstractBaseUser,
        tmdb_id: int,
        payload: UserMovieEntryWriteSchema,
        draft_id: UUID | None = None,
    ) -> UserMovieEntryCreateResponseSchema:
        zone, _ = self._validate(payload)
        movie = get_or_fetch_card(self._tmdb_client, tmdb_id)
        with transaction.atomic():
            record, _ = UserMovieData.objects.select_for_update().get_or_create(
                user=user, movie=movie
            )
            now = timezone.now()
            before = UserMovieStateSchema.from_record(record)
            fields = {
                "watched_on": payload.watched_on,
                "rating": payload.rating,
                "review": payload.review,
                "rewatch": payload.rewatch,
                "made_on": now.astimezone(zone).date(),
            }
            if draft_id is None:
                entry = UserMovieEntry.objects.create(record=record, **fields)
                created = True
            else:
                entry, created = UserMovieEntry.objects.get_or_create(
                    record=record, draft_id=draft_id, defaults=fields
                )
            if created:
                previous: dict[str, object] = before.model_dump()
                if payload.liked is not None:
                    record.user_liked = payload.liked
                latest = (
                    UserMovieEntry.objects.get_queryset()
                    .filter(record=record)
                    .ordered_for_history()
                    .first()
                )
                if payload.rating is not None and latest is not None and latest.pk == entry.pk:
                    record.user_rating = payload.rating
                apply_entry_create(record, payload.watched_on, zone)
                apply_list_leaves(record)
                stamp_list_joins(record, previous, now)
                record.save()
                record_changes(
                    record,
                    previous,
                    {"user_rating"},
                    now,
                    entry.made_on,
                    from_entry=True,
                )
            elif (
                entry.watched_on != payload.watched_on
                or entry.rating != payload.rating
                or entry.review != payload.review
                or entry.rewatch != payload.rewatch
                or (payload.liked is not None and record.user_liked != payload.liked)
            ):
                self._apply_edit(record, entry, payload, zone)
            written = self._response(user, tmdb_id, entry)
            return UserMovieEntryCreateResponseSchema(
                entry=written.entry, record=written.record, before=before
            )

    @staticmethod
    def _locked_entry(
        user: AbstractBaseUser, tmdb_id: int, entry_id: int
    ) -> tuple[UserMovieData, UserMovieEntry]:
        record = (
            UserMovieData.objects.select_for_update().filter(user=user, movie_id=tmdb_id).first()
        )
        if record is None:
            raise NotFoundError("Entry not found")
        entry = UserMovieEntry.objects.filter(record=record, pk=entry_id).first()
        if entry is None:
            raise NotFoundError("Entry not found")
        return record, entry

    def edit(
        self,
        user: AbstractBaseUser,
        tmdb_id: int,
        entry_id: int,
        payload: UserMovieEntryWriteSchema,
    ) -> UserMovieEntryEditResponseSchema:
        zone, _ = self._validate(payload)
        with transaction.atomic():
            record, entry = self._locked_entry(user, tmdb_id, entry_id)
            before = UserMovieStateSchema.from_record(record)
            self._apply_edit(record, entry, payload, zone)
            written = self._response(user, tmdb_id, entry)
            return UserMovieEntryEditResponseSchema(
                entry=written.entry, record=written.record, before=before
            )

    @staticmethod
    def _apply_edit(
        record: UserMovieData,
        entry: UserMovieEntry,
        payload: UserMovieEntryWriteSchema,
        zone: ZoneInfo,
    ) -> None:
        now = timezone.now()
        previous = {attribute: getattr(record, attribute) for _, attribute in CHANGE_FIELDS}
        history = UserMovieEntry.objects.get_queryset().filter(record=record)
        previous_latest = history.ordered_for_history().first()
        previous_rating = entry.rating
        entry.watched_on = payload.watched_on
        entry.rating = payload.rating
        entry.review = payload.review
        entry.rewatch = payload.rewatch
        entry.save()
        latest = history.ordered_for_history().first()
        if (
            entry.rating is not None
            and latest is not None
            and latest.pk == entry.pk
            and (
                previous_rating != entry.rating
                or previous_latest is None
                or previous_latest.pk != entry.pk
            )
        ):
            record.user_rating = entry.rating
        if payload.liked is not None:
            record.user_liked = payload.liked
        apply_list_leaves(record)
        stamp_list_joins(record, previous, now)
        record.save()
        record_changes(
            record,
            previous,
            {"user_rating"},
            now,
            now.astimezone(zone).date(),
            from_entry=True,
        )

    def delete(
        self, user: AbstractBaseUser, tmdb_id: int, entry_id: int
    ) -> UserMovieEntryWriteResponseSchema:
        with transaction.atomic():
            _, entry = self._locked_entry(user, tmdb_id, entry_id)
            deleted = UserMovieEntrySchema.from_entry(entry, tmdb_id)
            entry.delete()
            return UserMovieEntryWriteResponseSchema(
                entry=deleted,
                record=UserMovieDataSchema.from_record(
                    self._records.get_by_tmdb_id(user, tmdb_id)
                ),
            )

    def get_for_movie(self, user: AbstractBaseUser, tmdb_id: int) -> MovieEntriesSchema:
        """read only stored private history, returning defaults for an untracked film"""
        try:
            record = self._records.get_by_tmdb_id(user, tmdb_id)
        except NotFoundError:
            return MovieEntriesSchema(
                record=UserMovieDataSchema(
                    tmdb_id=tmdb_id,
                    user_watched=False,
                    user_on_watchlist=False,
                    user_liked=False,
                    user_next_up=False,
                    user_favorite=False,
                    user_rating=None,
                    has_entries=False,
                    last_logged_on=None,
                ),
                entries=[],
            )
        history = UserMovieEntry.objects.get_queryset().filter(record=record).ordered_for_history()
        return MovieEntriesSchema(
            record=UserMovieDataSchema.from_record(record),
            entries=[UserMovieEntrySchema.from_entry(entry, tmdb_id) for entry in history],
        )

    def get_activity(
        self, user: AbstractBaseUser, query: ActivityQuerySchema
    ) -> PaginatedResponse[ActivityEntrySchema]:
        """page dated viewings across the owner's stored films"""
        history = (
            UserMovieEntry.objects.filter(record__user=user, watched_on__isnull=False)
            .select_related("record__movie")
            .order_by("-watched_on", "-created_at", "-pk")
        )
        rows, metadata = paginate_queryset(history, query.page, query.page_size)
        return PaginatedResponse[ActivityEntrySchema](
            **metadata,
            results=[
                ActivityEntrySchema(
                    **UserMovieEntrySchema.from_entry(
                        entry, entry.record.movie.tmdb_id
                    ).model_dump(),
                    title=entry.record.movie.title,
                    release_date=entry.record.movie.release_date,
                    poster_path=entry.record.movie.poster_path,
                )
                for entry in rows
            ],
        )
