"""Keep a short-lived snapshot of the last mark on a locked film record."""

from __future__ import annotations

import logging
from collections.abc import Mapping
from datetime import datetime, timedelta
from typing import Annotated, Literal, Self, cast, get_args

from django.core.cache import cache
from django.core.cache.backends.base import BaseCache
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, ValidationError, model_validator

from apps.core.exceptions import InvalidInputError
from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.schemas import UserMovieStateSchema

logger = logging.getLogger(__name__)
_MARK_SECONDS = 120
MarkField = Literal[
    "user_liked", "user_watched", "user_rating", "user_on_watchlist", "user_favorite"
]
StoredRank = Annotated[int, Field(ge=1, le=2_147_483_647)]


def press_field(fields: Mapping[str, object]) -> MarkField | None:
    if fields.get("press") is not True:
        return None
    controls = fields.keys() - {"press", "time_zone", "undo"}
    if len(controls) != 1 or fields.get("undo") is True:
        raise InvalidInputError("A press accepts only one film control and a time zone.")
    field = next(iter(controls))
    if field not in get_args(MarkField):
        raise InvalidInputError("This field does not support presses.")
    return cast(MarkField, field)


class MarkSnapshot(BaseModel):
    model_config = ConfigDict(extra="forbid")

    state: UserMovieStateSchema
    watched_added_at: AwareDatetime | None
    watchlist_added_at: AwareDatetime | None
    liked_added_at: AwareDatetime | None
    next_up_rank: StoredRank | None
    favorite_rank: StoredRank | None

    @classmethod
    def capture(cls, record: UserMovieData, state: UserMovieStateSchema) -> MarkSnapshot:
        return cls(
            state=state,
            watched_added_at=record.watched_added_at,
            watchlist_added_at=record.watchlist_added_at,
            liked_added_at=record.liked_added_at,
            next_up_rank=record.next_up_rank,
            favorite_rank=record.favorite_rank,
        )

    @model_validator(mode="after")
    def validate_record_invariants(self) -> Self:
        state = self.state
        if (
            (state.user_watched and self.watched_added_at is None)
            or (state.user_on_watchlist and self.watchlist_added_at is None)
            or (state.user_liked and (not state.user_watched or self.liked_added_at is None))
            or (state.user_rating is not None and not state.user_watched)
            or (state.user_next_up and (not state.user_on_watchlist or self.next_up_rank is None))
            or (state.user_favorite and (not state.user_liked or self.favorite_rank is None))
        ):
            raise ValueError("Invalid film state.")
        return self


class Mark(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field: MarkField
    snapshot: MarkSnapshot
    marked_at: AwareDatetime
    updated_at: AwareDatetime


def _key(record: UserMovieData) -> str:
    return f"movie-mark:{record.pk}"


def _log_cache_error(error: Exception) -> None:
    logger.error("Mark memory unavailable: %s", type(error).__name__)


class MarkMemory:
    """Read, write and consume a mark while the caller holds the film lock."""

    def __init__(self, backend: BaseCache = cache) -> None:
        self._cache = backend

    def remember(
        self, record: UserMovieData, field: MarkField, snapshot: MarkSnapshot, now: datetime
    ) -> None:
        mark = Mark(field=field, snapshot=snapshot, marked_at=now, updated_at=record.updated_at)
        value = mark.model_dump_json()
        try:
            self._cache.set(_key(record), value, timeout=_MARK_SECONDS)
        except Exception as error:  # noqa: BLE001 - a cache failure cannot fail the save
            _log_cache_error(error)

    def take(
        self, record: UserMovieData, field: MarkField, value: object, now: datetime
    ) -> Mark | None:
        key = _key(record)
        try:
            raw: object = self._cache.get(key)
        except Exception as error:  # noqa: BLE001 - a cache failure cannot fail the save
            _log_cache_error(error)
            return None
        if not isinstance(raw, str):
            return None
        try:
            mark = Mark.model_validate_json(raw, strict=True)
        except ValidationError:
            return None
        if (
            mark.field != field
            or getattr(mark.snapshot.state, field) != value
            or mark.updated_at != record.updated_at
            or not timedelta(0) <= now - mark.marked_at < timedelta(seconds=_MARK_SECONDS)
        ):
            return None
        try:
            # Django's Redis backend returns False when the key disappeared before deletion.
            deleted = cast(bool, self._cache.delete(key))
        except Exception as error:  # noqa: BLE001 - a cache failure cannot fail the save
            _log_cache_error(error)
            return None
        return mark if deleted else None
