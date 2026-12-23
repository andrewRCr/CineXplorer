"""Pydantic schemas for the movie API.

These schemas define the shape of HTTP request/response data only.
For parameter transformation logic, see services.api_boundary.param_transformer.
"""

from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from ninja import Schema
from ninja.orm import ModelSchema
from pydantic import Field, field_validator

from apps.core.models import Movie
from apps.movie.constants import TMDB_MAX_PAGE
from apps.movie.featured import FilmFocusPoint
from apps.movie.models import StillAim
from apps.user_movie_data.schemas import UserMovieDataSchema


class MovieSearchParamsSchema(Schema):
    """Schema for movie search parameters with empty string handling.

    Handles Django Ninja 1.4.3 + Pydantic 2.12.0 behavior where missing
    query parameters are sent as empty strings instead of being omitted.
    """

    query: str = Field(..., description="Search query string")
    page: int | None = Field(
        None, ge=1, le=TMDB_MAX_PAGE, description="Page number for pagination"
    )
    tmdb_page_start: int | None = Field(
        None,
        ge=1,
        le=TMDB_MAX_PAGE,
        description="TMDB page to start fetching from (cursor for infinite scroll)",
    )

    @field_validator("page", "tmdb_page_start", mode="before")
    @classmethod
    def convert_empty_to_none(cls, v: object) -> object:
        """Convert empty strings to None for optional integer parameters."""
        if isinstance(v, str) and v.strip() == "":
            return None
        return v


class PaginationParamsSchema(Schema):
    """Schema for pagination parameters with empty string handling.

    Handles Django Ninja 1.4.3 + Pydantic 2.12.0 behavior where missing
    query parameters are sent as empty strings instead of being omitted.
    """

    page: int | None = Field(
        None, ge=1, le=TMDB_MAX_PAGE, description="Page number for pagination"
    )

    @field_validator("page", mode="before")
    @classmethod
    def convert_empty_page_to_none(cls, v: object) -> object:
        """Convert empty strings to None for page parameter."""
        if isinstance(v, str) and v.strip() == "":
            return None
        return v


def _empty_genre_list() -> list[GenreSchema]:
    return []


def _empty_company_list() -> list[ProductionCompanySchema]:
    return []


def _empty_cast_list() -> list[CastMemberSchema]:
    return []


def _empty_crew_list() -> list[CrewMemberSchema]:
    return []


def _empty_movie_list() -> list[MovieListItemSchema]:
    return []


def _empty_keyword_list() -> list[KeywordSchema]:
    return []


def _empty_media_reference_list() -> list[MediaReferenceSchema]:
    return []


def _empty_person_list() -> list[PersonSchema]:
    return []


def _empty_genre_id_list() -> list[int]:
    return []


def _empty_spoken_language_list() -> list[SpokenLanguageSchema]:
    return []


class MovieModelSchema(ModelSchema):
    """Mirror of the local `Movie` model for endpoints that touch persisted data."""

    class Meta:
        model = Movie
        fields = ["tmdb_id", "title", "poster_path", "release_date"]


class StillAimSchema(Schema):
    """Where a still's subject is, as fractions of its width and height, with its shape."""

    x: float
    y: float
    aspect: float = Field(description="The still's width over its height")

    @classmethod
    def from_record(cls, record: StillAim | None) -> StillAimSchema | None:
        """return the record's aim, or nothing when it has none or there is no record"""
        if record is None or record.aim_x is None or record.aim_y is None:
            return None
        return cls(x=record.aim_x, y=record.aim_y, aspect=record.aspect_ratio)


class MovieListItemSchema(Schema):
    """Compact movie representation for list/grid endpoints.

    Contains essential display fields optimized for browse, search, and collection views.
    Uses genre_ids (integers) rather than full genre objects for efficiency.

    Extended by MovieDetailSchema for single-movie detail views, which adds full
    genre objects, cast, crew, certifications, and other detailed information.
    """

    tmdb_id: int
    title: str
    poster_path: str | None = None
    backdrop_path: str | None = None
    backdrop_aim: StillAimSchema | None = None
    release_date: date | None = None
    vote_average: float | None = None
    vote_count: int | None = None
    runtime: int | None = None
    genre_ids: list[int] = Field(default_factory=_empty_genre_id_list)
    overview: str | None = None
    user_movie_data: UserMovieDataSchema | None = None


class GenreSchema(Schema):
    id: int
    name: str


class ProductionCompanySchema(Schema):
    id: int
    name: str
    logo_path: str | None = None
    origin_country: str | None = None


class SpokenLanguageSchema(Schema):
    """Spoken language from TMDB movie details."""

    iso_639_1: str
    english_name: str


class CrewMemberSchema(Schema):
    id: int
    name: str
    job: str | None = None
    profile_path: str | None = None


class CastMemberSchema(Schema):
    id: int
    name: str
    character: str | None = None
    profile_path: str | None = None


def _empty_director_names() -> list[str]:
    return []


class FeaturedMovieSchema(Schema):
    """The film credit and backdrop shown on the homepage."""

    tmdb_id: int
    title: str
    release_date: date | None = None
    backdrop_path: str | None = None
    tagline: str | None = None
    focus_point: FilmFocusPoint | None = None
    mirrored: bool = False
    directors: list[str] = Field(default_factory=_empty_director_names)


class MovieDetailSchema(MovieListItemSchema):
    """Full movie representation for detail page endpoints.

    Inherits all fields from MovieListItemSchema (used in list views) and adds
    complete information: full genre objects, production companies, cast, crew,
    certifications, and spoken languages.

    The inheritance relationship means MovieDetailSchema contains everything
    MovieListItemSchema has, plus the additional detail-specific fields.
    """

    tagline: str | None = None
    overview: str | None = None
    genres: list[GenreSchema] = Field(default_factory=_empty_genre_list)
    production_companies: list[ProductionCompanySchema] = Field(
        default_factory=_empty_company_list
    )
    cast: list[CastMemberSchema] = Field(default_factory=_empty_cast_list)
    crew: list[CrewMemberSchema] = Field(default_factory=_empty_crew_list)
    us_certification: str | None = None
    spoken_languages: list[SpokenLanguageSchema] = Field(
        default_factory=_empty_spoken_language_list
    )


class MovieSuggestionSchema(Schema):
    """A film returned by title autocomplete."""

    tmdb_id: int
    title: str
    year: int
    poster_path: str
    directors: list[str]


class MovieListResponseSchema(Schema):
    """Response envelope for paginated film collections.

    Used by browse, search, discover, and paginated user collections.

    The next_tmdb_page_start field enables cursor-based pagination for TMDB-backed
    endpoints with the smart buffer mechanism; null signals their exhaustion.
    Database-served collections always leave it null and use page < total_pages
    to indicate another page.
    """

    page: int = 1
    total_pages: int = 0
    total_results: int = 0
    results: list[MovieListItemSchema] = Field(default_factory=_empty_movie_list)
    next_tmdb_page_start: int | None = Field(
        default=None,
        description="Next TMDB page to fetch for pagination continuation (smart buffer tracking)",
    )


class KeywordSchema(Schema):
    id: int
    name: str


class KeywordListResponseSchema(Schema):
    """Response envelope for keyword collection endpoints."""

    page: int = 1
    total_pages: int = 0
    total_results: int = 0
    results: list[KeywordSchema] = Field(default_factory=_empty_keyword_list)


class MediaReferenceSchema(Schema):
    id: int | None = None
    media_type: str | None = None
    title: str | None = None
    name: str | None = None
    poster_path: str | None = None
    profile_path: str | None = None


class PersonSchema(Schema):
    id: int
    name: str
    profile_path: str | None = None
    known_for_department: str | None = None
    known_for: list[MediaReferenceSchema] = Field(default_factory=_empty_media_reference_list)


class PersonListResponseSchema(Schema):
    """Response envelope for person/people collection endpoints."""

    page: int = 1
    total_pages: int = 0
    total_results: int = 0
    results: list[PersonSchema] = Field(default_factory=_empty_person_list)


PersonRole = Literal["actor", "director", "writer", "cinematographer", "editor", "composer"]


class PersonFilmSchema(MovieListItemSchema):
    """A film with the person's roles, characters and release status."""

    roles: list[PersonRole]
    characters: list[str]
    released: bool


class WikipediaCreditSchema(Schema):
    """The article named in a biography's Wikipedia credit and its license version."""

    article: str | None
    license_version: Literal["3.0", "4.0"]


class PersonDetailSchema(Schema):
    """A person's profile, biography, credited films and ranked highlights."""

    id: int
    name: str
    profile_path: str | None
    birthday: date | None
    place_of_birth: str | None
    deathday: date | None
    biography: str
    wikipedia: WikipediaCreditSchema | None
    roles: list[PersonRole]
    known_for: list[int]
    films: list[PersonFilmSchema]


class MovieDiscoverFilterSchema(Schema):
    """Schema for TMDB discover endpoint filtering with two-pass architecture.

    Extracts parameters for both:
    1. TMDB API filtering (primary) - Reduces millions of movies to thousands
    2. Backend filtering (second-pass) - Catches TMDB data quality issues

    For example, release_date_gte="2020-01-01" generates:
    - release_date.gte for TMDB API (primary filter)
    - year_min=2020 for backend filtering (data hygiene)

    Handles 40+ optional query parameters with automatic empty string to None
    conversion, solving Django Ninja 1.4.3 + Pydantic 2.12.0 validation issues
    where missing parameters are sent as empty strings instead of being omitted.

    See: External research on Django Ninja optional parameter handling (2025-10-09)
    """

    # pagination
    page: Annotated[
        int | None, Field(ge=1, le=TMDB_MAX_PAGE, description="Page number for pagination")
    ] = None
    tmdb_page_start: Annotated[
        int | None,
        Field(
            ge=1,
            le=TMDB_MAX_PAGE,
            description="TMDB page to start fetching from (smart buffer continuation)",
        ),
    ] = None

    # genre/keyword filters
    with_genres: Annotated[str | None, Field(description="Comma-separated genre IDs")] = None
    with_keywords: Annotated[str | None, Field(description="Comma-separated keyword IDs")] = None
    without_genres: str | None = None
    without_keywords: str | None = None

    # cast/crew filters
    with_cast: Annotated[str | None, Field(description="Comma-separated person IDs")] = None
    with_crew: str | None = None
    with_people: str | None = None

    # company/network filters
    with_companies: str | None = None
    with_networks: str | None = None
    without_companies: str | None = None
    without_networks: str | None = None

    # watch provider filters
    with_watch_providers: str | None = None
    without_watch_providers: str | None = None
    with_watch_monetization_types: str | None = None

    # boolean filters
    include_adult: bool | None = None
    include_video: bool | None = None

    # language/region filters
    language: Annotated[str | None, Field(description="ISO 639-1 language code")] = None
    region: Annotated[str | None, Field(description="ISO 3166-1 country code")] = None
    with_original_language: str | None = None
    without_original_language: str | None = None

    # release date filters
    primary_release_year: int | None = None
    year: int | None = None
    primary_release_date_gte: str | None = None
    primary_release_date_lte: str | None = None
    release_date_gte: str | None = None
    release_date_lte: str | None = None
    with_release_type: str | None = None

    # rating filters
    vote_count_gte: int | None = None
    vote_count_lte: int | None = None
    vote_average_gte: float | None = None
    vote_average_lte: float | None = None

    # runtime filters
    with_runtime_gte: int | None = None
    with_runtime_lte: int | None = None

    # certification filters
    certification_country: str | None = None
    certification: str | None = None
    certification_lte: str | None = None
    certification_gte: str | None = None

    # sorting
    sort_by: Annotated[
        str | None, Field(description="Sort by field (e.g., popularity.desc, vote_average.desc)")
    ] = None

    # frontend convenience aliases
    decade: Annotated[str | None, Field(description="Decade filter (e.g., '1990s')")] = None
    genres: Annotated[str | None, Field(description="Alias for with_genres")] = None

    @field_validator("*", mode="before")
    @classmethod
    def convert_empty_strings_to_none(cls, v: object) -> object:
        """Convert empty strings to None for all string fields.

        This handles the Django Test Client / Django Ninja 1.4.3 behavior of
        sending empty strings for omitted parameters, ensuring Pydantic validation
        passes for optional `str | None` and `int | None` fields.

        Args:
            v: The field value to validate

        Returns:
            None if v is an empty string, otherwise the original value
        """
        if isinstance(v, str) and v.strip() == "":
            return None
        return v


__all__ = [
    "CastMemberSchema",
    "CrewMemberSchema",
    "GenreSchema",
    "KeywordListResponseSchema",
    "KeywordSchema",
    "MediaReferenceSchema",
    "MovieDetailSchema",
    "MovieDiscoverFilterSchema",
    "MovieListItemSchema",
    "MovieListResponseSchema",
    "MovieModelSchema",
    "MovieSearchParamsSchema",
    "PaginationParamsSchema",
    "PersonListResponseSchema",
    "PersonSchema",
    "ProductionCompanySchema",
    "SpokenLanguageSchema",
    "UserMovieDataSchema",
]
