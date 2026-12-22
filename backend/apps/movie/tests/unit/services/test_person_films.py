from datetime import date

import pytest
from pydantic import ValidationError

from apps.core.tmdb_models.tmdb_responses import TMDBPersonDetail
from apps.movie.models import BlacklistedMovie
from apps.movie.services.person_films import PersonFilm, PersonRole, build_person_films
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie

TODAY = date(2026, 5, 10)
PERSON_NAME = "Casey Vale"


def movie(tmdb_id: int, **fields: object) -> dict[str, object]:
    base: dict[str, object] = create_tmdb_movie(
        tmdb_id, f"Film {tmdb_id}", "2020-06-01", 7.0
    ).model_dump()
    return base | fields


def films(
    cast: list[dict[str, object]] | None = None,
    crew: list[dict[str, object]] | None = None,
) -> list[PersonFilm]:
    person = TMDBPersonDetail.model_validate(
        {"id": 91, "name": PERSON_NAME, "movie_credits": {"cast": cast or [], "crew": crew or []}}
    )
    return build_person_films(person, today=TODAY)


def film_ids(filmography: list[PersonFilm]) -> list[int]:
    return [film.movie.tmdb_id for film in filmography]


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("job", "role"),
    [
        ("Director", "director"),
        ("Writer", "writer"),
        ("Screenplay", "writer"),
        ("Director of Photography", "cinematographer"),
        ("Editor", "editor"),
        ("Original Music Composer", "composer"),
        ("Composer", "composer"),
    ],
)
def test_crew_jobs_give_their_roles(job: str, role: PersonRole) -> None:
    assert [film.roles for film in films(crew=[movie(1, job=job)])] == [(role,)]


@pytest.mark.django_db
def test_producer_and_thanks_credits_alone_do_not_give_films() -> None:
    assert film_ids(
        films(
            cast=[movie(1, character="Pilot")],
            crew=[movie(2, job="Producer"), movie(3, job="Thanks")],
        )
    ) == [1]


@pytest.mark.django_db
@pytest.mark.parametrize(
    "incomplete_fields",
    [
        {"poster_path": None},
        {"title": " "},
        {"overview": ""},
        {"genre_ids": []},
        {"genre_ids": None},
        {"release_date": "1887-12-31"},
        {"release_date": ""},
        {"release_date": None},
    ],
)
def test_quality_rules_drop_only_the_incomplete_film(
    incomplete_fields: dict[str, object],
) -> None:
    result = films(cast=[movie(1, vote_count=None), movie(2, **incomplete_fields)])

    assert film_ids(result) == [1]
    assert result[0].movie.vote_count is None


@pytest.mark.django_db
def test_a_blacklisted_film_is_left_out() -> None:
    BlacklistedMovie.objects.create(tmdb_id=2, reason="Test entry")

    assert film_ids(films(cast=[movie(1), movie(2)])) == [1]


@pytest.mark.django_db
@pytest.mark.parametrize("flag", ["adult", "softcore"])
def test_a_flag_on_an_unselected_credit_excludes_the_whole_film(flag: str) -> None:
    assert film_ids(
        films(
            cast=[movie(1, **{flag: None}), movie(2)],
            crew=[movie(2, job="Producer", **{flag: True})],
        )
    ) == [1]


@pytest.mark.django_db
@pytest.mark.parametrize("genre", [99, 10770, 10402])
@pytest.mark.parametrize(
    "character", ["sELF", "Himself", "Herself", "Themself", "Themselves", "CASEY VALE"]
)
def test_parts_as_oneself_are_left_out_in_documentary_television_and_music(
    genre: int, character: str
) -> None:
    assert film_ids(
        films(
            cast=[
                movie(1, genre_ids=[18, genre], character="Selfridge"),
                movie(2, genre_ids=[genre], character=character),
            ]
        )
    ) == [1]


@pytest.mark.django_db
@pytest.mark.parametrize(
    "separator", ["-", "\N{EN DASH}", "\N{EM DASH}", "/", ",", ":", ";", "&", "(", "["]
)
def test_separators_mark_the_end_of_a_self_character(separator: str) -> None:
    suffix = f" {separator} Host"

    result = films(
        cast=[
            movie(1, genre_ids=[99], character=f"Casey Vale{suffix}"),
            movie(2, character=f"CASEY VALE{suffix}"),
        ]
    )

    assert [(film.movie.tmdb_id, film.characters) for film in result] == [(2, (f"Self{suffix}",))]


@pytest.mark.django_db
@pytest.mark.parametrize("genre", [18, 99])
def test_archived_recordings_are_left_out_in_every_genre(genre: int) -> None:
    result = films(
        cast=[
            movie(1, genre_ids=[genre], character="The Archivist"),
            movie(2, genre_ids=[genre], character="Guard of the archives"),
            movie(3, genre_ids=[genre], character="Guest (Archive footage)"),
            movie(4, genre_ids=[genre], character="ARCHIVAL SOUND"),
            movie(5, genre_ids=[genre], character="material de archivo"),
        ]
    )

    assert film_ids(result) == [1, 2]


@pytest.mark.django_db
@pytest.mark.parametrize("character", [None, "", " \t "])
def test_blank_characters_count_only_outside_documentaries(character: str | None) -> None:
    result = films(
        cast=[movie(1, genre_ids=[99], character=character), movie(2, character=character)]
    )

    assert [(film.movie.tmdb_id, film.roles, film.characters) for film in result] == [
        (2, ("actor",), ()),
    ]


@pytest.mark.django_db
def test_directing_a_documentary_counts_when_its_self_credit_does_not() -> None:
    result = films(
        cast=[movie(1, genre_ids=[99], character="Self")],
        crew=[movie(1, genre_ids=[99], job="Director")],
    )

    assert [(film.roles, film.characters) for film in result] == [(("director",), ())]


@pytest.mark.django_db
def test_three_credits_become_one_film_with_roles_in_display_order() -> None:
    result = films(
        cast=[movie(1, character="Pilot")],
        crew=[movie(1, job="Editor"), movie(1, job="Director")],
    )

    assert [(film.movie.tmdb_id, film.roles, film.characters) for film in result] == [
        (1, ("actor", "director", "editor"), ("Pilot",)),
    ]


@pytest.mark.django_db
def test_characters_keep_credit_order_and_skip_blanks_and_case_duplicates() -> None:
    result = films(
        cast=[
            movie(1, character="Himself - Host"),
            movie(1, character=""),
            movie(1, character="Pilot"),
            movie(1, character="PILOT"),
            movie(1, character="self - host"),
            movie(1, character="Self"),
            movie(1, character="Selfridge"),
        ]
    )

    assert [film.characters for film in result] == [("Self - Host", "Pilot", "Self", "Selfridge")]


@pytest.mark.django_db
def test_films_sort_by_date_votes_and_id_and_mark_todays_release() -> None:
    result = films(
        cast=[
            movie(4, release_date="2026-05-10", vote_count=100),
            movie(3, release_date="2026-05-10", vote_count=30),
            movie(2, release_date="2026-05-10", vote_count=100),
            movie(1, release_date="2026-05-09", vote_count=1000),
            movie(5, release_date="2026-05-11", vote_count=0),
        ]
    )

    assert [(film.movie.tmdb_id, film.released) for film in result] == [
        (5, False),
        (2, True),
        (4, True),
        (3, True),
        (1, True),
    ]


def test_person_parses_dates_and_allows_missing_null_or_empty_optional_fields() -> None:
    person = TMDBPersonDetail.model_validate(
        {
            "name": PERSON_NAME,
            "birthday": "1984-06-02",
            "deathday": "",
            "place_of_birth": None,
            "biography": "",
            "movie_credits": {
                "cast": [{"id": 1, "title": "First", "genre_ids": None}],
                "crew": [{"id": 2, "title": "Second"}],
            },
        }
    )

    assert person.birthday == date(1984, 6, 2)
    assert person.deathday is None
    assert person.place_of_birth is None
    assert person.biography == ""
    assert person.profile_path is None
    assert person.movie_credits.cast[0].genre_ids == []
    assert person.movie_credits.crew[0].genre_ids == []


@pytest.mark.parametrize(
    ("payload", "location"),
    [
        ({"name": None}, ("name",)),
        ({"movie_credits": None}, ("movie_credits",)),
        ({"movie_credits": {"cast": []}}, ("movie_credits", "crew")),
        ({"movie_credits": {"crew": []}}, ("movie_credits", "cast")),
        ({"movie_credits": {"cast": [], "crew": None}}, ("movie_credits", "crew")),
        (
            {"movie_credits": {"cast": [{"title": "Film"}], "crew": []}},
            ("movie_credits", "cast", 0, "id"),
        ),
        (
            {"movie_credits": {"cast": [], "crew": [{"id": 1}]}},
            ("movie_credits", "crew", 0, "title"),
        ),
        (
            {
                "movie_credits": {
                    "cast": [{"id": 1, "title": "Film", "genre_ids": "99"}],
                    "crew": [],
                }
            },
            ("movie_credits", "cast", 0, "genre_ids"),
        ),
        (
            {"movie_credits": {"cast": [{"id": 1, "title": "Film", "order": "4"}], "crew": []}},
            ("movie_credits", "cast", 0, "order"),
        ),
        ({"birthday": 0}, ("birthday",)),
        ({"birthday": "2020-02-30"}, ("birthday",)),
        ({"deathday": 0}, ("deathday",)),
        ({"deathday": "2020-02-30"}, ("deathday",)),
    ],
)
def test_person_rejects_missing_required_data_and_wrong_types(
    payload: dict[str, object], location: tuple[str | int, ...]
) -> None:
    with pytest.raises(ValidationError) as error:
        TMDBPersonDetail.model_validate(
            {"name": PERSON_NAME, "movie_credits": {"cast": [], "crew": []}} | payload
        )

    assert [item["loc"] for item in error.value.errors()] == [location]
