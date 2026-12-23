"""Shared user movie state and partial-save validation."""

from __future__ import annotations

from datetime import date
from errno import ENAMETOOLONG
from typing import Annotated, Literal, Self
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from ninja import Schema
from pydantic import (
    MISSING,
    AfterValidator,
    BeforeValidator,
    Field,
    ModelWrapValidatorHandler,
    ValidationInfo,
    model_validator,
)
from pydantic.json_schema import SkipJsonSchema

from apps.core.exceptions import InvalidInputError
from apps.user_movie_data.models import UserMovieData, UserMovieEntry


def validate_time_zone(name: str) -> str:
    """Reject unknown or invalid IANA names, including over-long paths."""
    try:
        ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError) as error:
        raise ValueError("Unknown time zone") from error
    except OSError as error:
        if error.errno != ENAMETOOLONG:
            raise
        raise ValueError("Unknown time zone") from error
    return name


TimeZoneName = Annotated[str, AfterValidator(validate_time_zone)]
ListPosition = Annotated[int, Field(strict=True, ge=1)]
OrderedMovieListName = Literal["next_up", "favorites"]


class UserMovieStateSchema(Schema):
    """Film state that can be restored by a record save."""

    user_watched: bool
    user_on_watchlist: bool
    user_liked: bool
    user_next_up: bool
    user_favorite: bool
    user_rating: int | None = Field(..., ge=1, le=10)

    @classmethod
    def from_record(cls, record: UserMovieData) -> UserMovieStateSchema:
        return cls(
            user_watched=record.user_watched,
            user_on_watchlist=record.user_on_watchlist,
            user_liked=record.user_liked,
            user_next_up=record.user_next_up,
            user_favorite=record.user_favorite,
            user_rating=record.user_rating,
        )


class UserMovieDataSchema(Schema):
    """The same complete user state on saved-data and movie responses."""

    tmdb_id: int
    user_watched: bool
    user_on_watchlist: bool
    user_liked: bool
    user_next_up: bool
    user_favorite: bool
    user_rating: int | None = Field(..., ge=1, le=10)
    has_entries: bool
    last_logged_on: date | None

    @classmethod
    def from_record(cls, record: UserMovieData) -> UserMovieDataSchema:
        return cls(
            tmdb_id=record.movie.tmdb_id,
            user_watched=record.user_watched,
            user_on_watchlist=record.user_on_watchlist,
            user_liked=record.user_liked,
            user_next_up=record.user_next_up,
            user_favorite=record.user_favorite,
            user_rating=record.user_rating,
            has_entries=record.has_entries,
            last_logged_on=record.last_logged_on,
        )


class UserMovieDataPatchSchema(Schema):
    """An absent field stays unchanged except where data rules change it; null clears it."""

    user_watched: bool = False
    user_on_watchlist: bool = False
    user_liked: bool = False
    user_next_up: bool = False
    user_favorite: bool = False
    next_up_position: ListPosition | MISSING = Field(default_factory=lambda: MISSING)
    favorite_position: ListPosition | MISSING = Field(default_factory=lambda: MISSING)
    user_rating: int | None = Field(default=None, ge=1, le=10)
    undo: bool = False
    press: bool = False
    time_zone: TimeZoneName | None = None

    @model_validator(mode="wrap")
    @classmethod
    def validate_press_keys(cls, values: object, handler: ModelWrapValidatorHandler[Self]) -> Self:
        payload = handler(values)
        if payload.press and isinstance(values, dict) and values.keys() - cls.model_fields.keys():
            raise InvalidInputError("A press accepts only one film control and a time zone.")
        return payload


class UserMovieDataSaveResponseSchema(UserMovieDataSchema):
    before: UserMovieStateSchema
    full_lists: list[OrderedMovieListName]
    reversed: bool


class UserMovieListMoveSchema(Schema):
    list: OrderedMovieListName
    position: ListPosition


class LibraryQuerySchema(Schema):
    """Validated bounds and stable ordering for database-served collections."""

    watchlist: bool = False
    watched: bool = False
    liked: bool = False
    rated: bool = False
    next_up: bool | None = None
    favorite: bool | None = None
    sort: Literal["added", "watched", "rating", "title", "release", "place", "queue"] = "added"
    direction: Literal["asc", "desc"] = "desc"
    page: int = Field(default=1, ge=1, le=1000000)
    page_size: int = Field(default=20, ge=1, le=100)

    @model_validator(mode="after")
    def validate_sort_filters(self) -> Self:
        if self.sort == "place" and (self.next_up is True) == (self.favorite is True):
            raise ValueError("place requires exactly one of next_up or favorite to be true")
        if self.sort == "queue" and not self.watchlist:
            raise ValueError("queue requires watchlist=true")
        return self


def refuse_null(value: object, info: ValidationInfo) -> object:
    """an omitted field keeps what is stored; a sent one must say which"""
    if value is None:
        raise ValueError(f"{str(info.field_name).capitalize()} must be true or false when sent")
    return value


def normalize_review(review: str | None) -> str | None:
    if review is not None and "\x00" in review:
        raise ValueError("Review must not contain NUL characters")
    return review if review is not None and review.strip() else None


# published as an optional boolean: null is refused
OptionalFlag = Annotated[bool | SkipJsonSchema[None], BeforeValidator(refuse_null)]
ReviewText = Annotated[str | None, Field(max_length=10000), AfterValidator(normalize_review)]


class UserMovieEntryWriteSchema(Schema):
    """A complete viewing or review write in the user's time zone; Like is sent to change it."""

    watched_on: date | None = None
    rating: int | None = Field(default=None, ge=1, le=10)
    review: ReviewText = None
    rewatch: bool = False
    liked: OptionalFlag = None
    time_zone: TimeZoneName


class UserMovieEntryCreateSchema(UserMovieEntryWriteSchema):
    """A new viewing or review with an optional draft ID."""

    draft_id: UUID | None = None


class UserMovieEntryEditSchema(Schema):
    """An absent field keeps its stored value; null clears the date, the rating or the review."""

    watched_on: date | None = None
    rating: int | None = Field(default=None, ge=1, le=10)
    review: ReviewText = None
    # the review the edit started from, so one changed elsewhere since isn't replaced unseen
    review_was: ReviewText = None
    rewatch: OptionalFlag = None
    liked: OptionalFlag = None
    time_zone: TimeZoneName

    @model_validator(mode="after")
    def validate_review_was(self) -> Self:
        if "review_was" in self.model_fields_set and "review" not in self.model_fields_set:
            raise ValueError("review_was requires a review")
        return self


class UserMovieEntrySchema(Schema):
    """A private viewing or review, without its internal ordering timestamps."""

    id: int
    tmdb_id: int
    watched_on: date | None
    rating: int | None = Field(..., ge=1, le=10)
    review: str | None
    rewatch: bool

    @classmethod
    def from_entry(cls, entry: UserMovieEntry, tmdb_id: int) -> UserMovieEntrySchema:
        return cls(
            id=entry.pk,
            tmdb_id=tmdb_id,
            watched_on=entry.watched_on,
            rating=entry.rating,
            review=entry.review,
            rewatch=entry.rewatch,
        )


class UserMovieEntryWriteResponseSchema(Schema):
    entry: UserMovieEntrySchema
    record: UserMovieDataSchema


class UserMovieEntryCreateResponseSchema(UserMovieEntryWriteResponseSchema):
    before: UserMovieStateSchema


class UserMovieEntryEditResponseSchema(UserMovieEntryWriteResponseSchema):
    before: UserMovieStateSchema


class MovieEntriesSchema(Schema):
    record: UserMovieDataSchema
    entries: list[UserMovieEntrySchema]


class ActivityQuerySchema(Schema):
    page: int = Field(default=1, ge=1, le=1000000)
    page_size: int = Field(default=20, ge=1, le=100)


class ActivityEntrySchema(UserMovieEntrySchema):
    title: str
    release_date: date | None
    poster_path: str | None


class HistoryQuerySchema(ActivityQuerySchema):
    """The private timeline uses the same validated database paging bounds."""


HistoryChangeField = Literal["watchlist", "watched", "liked", "rating"]


class HistoryChangesQuerySchema(HistoryQuerySchema):
    """Select one private day and field before paging its shown films."""

    day: date
    field: HistoryChangeField


class HistoryEntrySchema(ActivityEntrySchema):
    """A dated viewing or an undated review on its own calendar day."""

    kind: Literal["viewing", "review"]
    day: date


class HistoryChangeFilmSchema(Schema):
    """A stored film's latest shown change within one day and field."""

    tmdb_id: int
    title: str
    release_date: date | None
    poster_path: str | None
    rating: int | None


class HistoryChangesSchema(Schema):
    """One indivisible day and field in the private timeline."""

    kind: Literal["changes"]
    day: date
    field: HistoryChangeField
    count: int
    films: list[HistoryChangeFilmSchema]


HistoryRowSchema = HistoryEntrySchema | HistoryChangesSchema
