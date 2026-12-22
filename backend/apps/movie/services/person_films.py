from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date
from typing import Literal

from apps.core.tmdb_models.tmdb_responses import (
    TMDBMovieBase,
    TMDBPersonCastCredit,
    TMDBPersonDetail,
)
from apps.movie.schemas import MovieListItemSchema

from .data_quality.filters import apply_data_quality_filters

PersonRole = Literal["actor", "director", "writer", "cinematographer", "editor", "composer"]

_ROLE_ORDER: tuple[PersonRole, ...] = (
    "actor",
    "director",
    "writer",
    "cinematographer",
    "editor",
    "composer",
)

# keep the TMDB jobs aligned with crewJobs in filmCredits.ts
_CREW_ROLES: dict[str, PersonRole] = {
    "Director": "director",
    "Writer": "writer",
    "Screenplay": "writer",
    "Director of Photography": "cinematographer",
    "Editor": "editor",
    "Original Music Composer": "composer",
    "Composer": "composer",
}

_DOCUMENTARY = 99
_SELF_EXCLUDED_GENRES = {_DOCUMENTARY, 10770, 10402}
_ARCHIVE_WORD = re.compile(r"\barchiv\w*")
_ARCHIVE_EXCEPTIONS = {"archivist", "archives"}


@dataclass(frozen=True)
class _Credit:
    role: PersonRole
    order: int | None = None
    uncredited: bool = False


@dataclass(frozen=True)
class PersonFilm:
    movie: MovieListItemSchema
    roles: tuple[PersonRole, ...]
    characters: tuple[str, ...]
    released: bool
    _credits: tuple[_Credit, ...]


@dataclass
class _FilmCredits:
    movie: TMDBMovieBase
    credits: list[_Credit] = field(default_factory=list[_Credit])
    characters: dict[str, str] = field(default_factory=dict[str, str])


def _self_character_pattern(name: str) -> re.Pattern[str]:
    self_names = (name.strip(), "Self", "Himself", "Herself", "Themself", "Themselves")
    alternation = "|".join(re.escape(value) for value in self_names if value)
    return re.compile(rf"(?:{alternation})(?=$|\s*[-\u2010-\u2015/,:;&(\[])", re.IGNORECASE)


def _acting_character(credit: TMDBPersonCastCredit, self_pattern: re.Pattern[str]) -> str | None:
    """return the display character, or None when the acting credit is excluded"""
    character = (credit.character or "").strip()
    if not character and _DOCUMENTARY in credit.genre_ids:
        return None
    if any(
        word not in _ARCHIVE_EXCEPTIONS for word in _ARCHIVE_WORD.findall(character.casefold())
    ):
        return None

    self_match = self_pattern.match(character)
    if self_match:
        if _SELF_EXCLUDED_GENRES.intersection(credit.genre_ids):
            return None
        return "Self" + character[self_match.end() :]
    return character


def _collect_film_credits(person: TMDBPersonDetail) -> dict[int, _FilmCredits]:
    credits = person.movie_credits
    excluded_ids = {
        credit.id for credit in [*credits.cast, *credits.crew] if credit.adult or credit.softcore
    }
    self_pattern = _self_character_pattern(person.name)
    films: dict[int, _FilmCredits] = {}

    for cast_credit in credits.cast:
        if cast_credit.id in excluded_ids:
            continue
        character = _acting_character(cast_credit, self_pattern)
        if character is None:
            continue

        entry = films.setdefault(cast_credit.id, _FilmCredits(cast_credit))
        entry.credits.append(
            _Credit(
                "actor",
                cast_credit.order,
                "uncredited" in (cast_credit.character or "").casefold(),
            )
        )
        if character:
            entry.characters.setdefault(character.casefold(), character)

    for crew_credit in credits.crew:
        role = _CREW_ROLES.get(crew_credit.job or "")
        if role is not None and crew_credit.id not in excluded_ids:
            films.setdefault(crew_credit.id, _FilmCredits(crew_credit)).credits.append(
                _Credit(role)
            )

    return films


def _to_person_film(movie: MovieListItemSchema, group: _FilmCredits, today: date) -> PersonFilm:
    credited_roles = {credit.role for credit in group.credits}
    return PersonFilm(
        movie=movie,
        roles=tuple(role for role in _ROLE_ORDER if role in credited_roles),
        characters=tuple(group.characters.values()),
        released=movie.release_date is not None and movie.release_date <= today,
        _credits=tuple(group.credits),
    )


def _release_day(movie: MovieListItemSchema) -> int:
    return (movie.release_date or date.min).toordinal()


def build_person_films(person: TMDBPersonDetail, *, today: date) -> list[PersonFilm]:
    """choose and order the person's films using the supplied UTC date"""
    groups = _collect_film_credits(person)
    movies = apply_data_quality_filters(
        [group.movie for group in groups.values()], min_vote_count=None
    )
    movies.sort(key=lambda movie: (-_release_day(movie), -(movie.vote_count or 0), movie.tmdb_id))
    return [_to_person_film(movie, groups[movie.tmdb_id], today) for movie in movies]
