"""a Library page has fixed query cost and no external catalogue dependency"""

from datetime import date

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.core.tests.test_helpers import create_user
from apps.movie.models import StillAim
from apps.movie.schemas import StillAimSchema
from apps.movie.services.tmdb_image_client import TMDBImageClient
from apps.movie.tests.still_stub import StillStub
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail
from apps.user_movie_data.models import UserMovieEntry
from apps.user_movie_data.schemas import LibraryQuerySchema
from apps.user_movie_data.services.user_movie_data_service import UserMovieDataService
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data


@pytest.mark.django_db
def test_library_returns_the_saved_backdrop_path() -> None:
    user = create_user()
    stub = TMDBStub()
    stub.add_movie(
        create_tmdb_movie_detail(
            550, "Stored movie", "2023-01-01", 8.0, backdrop_path="/still.jpg"
        )
    )
    service = UserMovieDataService(tmdb_client=stub)
    service.save(user, 550, {"user_on_watchlist": True})

    result = service.get_library(user, LibraryQuerySchema(watchlist=True))

    assert result.results[0].backdrop_path == "/still.jpg"


@pytest.mark.django_db
def test_library_of_two_hundred_movies_uses_two_queries() -> None:
    user = create_user()
    stub = TMDBStub()
    for movie_id in range(1, 201):
        record = create_user_movie_data(
            user,
            create_movie(movie_id, runtime=117, overview="Stored overview"),
            user_on_watchlist=True,
        )
        UserMovieEntry.objects.create(record=record, review="Review", made_on=date(2020, 1, 1))
        stub.add_movie(create_tmdb_movie_detail(movie_id, f"Movie {movie_id}", "2023-01-01", 8.0))
    service = UserMovieDataService(tmdb_client=stub)
    with CaptureQueriesContext(connection) as queries:
        result = service.get_library(user)
    assert len(queries) == 2
    assert result.total_results == 200
    assert len(result.results) == 20
    assert result.results[0].runtime == 117
    assert result.results[0].overview == "Stored overview"
    assert stub.requested_ids == []


@pytest.mark.django_db
@pytest.mark.parametrize("sort", ["place", "queue"])
def test_library_list_sorts_use_two_queries(sort: str) -> None:
    user = create_user()
    stub = TMDBStub()
    for movie_id in range(1, 201):
        create_user_movie_data(
            user,
            create_movie(movie_id),
            user_on_watchlist=True,
            user_next_up=movie_id <= 4,
            next_up_rank=movie_id if movie_id <= 4 else None,
        )
    service = UserMovieDataService(tmdb_client=stub)
    query = LibraryQuerySchema.model_validate(
        {"sort": sort, "watchlist": True, **({"next_up": True} if sort == "place" else {})}
    )
    with CaptureQueriesContext(connection) as queries:
        result = service.get_library(user, query)

    assert len(queries) == 2
    assert result.total_results == (4 if sort == "place" else 200)
    assert len(result.results) == (4 if sort == "place" else 20)
    assert stub.requested_ids == []


def create_aim(path: str, x: float | None = 0.1, y: float | None = 0.7) -> StillAim:
    return StillAim.objects.create(backdrop_path=path, aim_x=x, aim_y=y, aspect_ratio=16 / 9)


@pytest.mark.django_db
def test_library_carries_each_films_stored_aim_and_downloads_nothing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    user = create_user()
    paths = {
        1: "/aimed.jpg",
        2: "/aimed.jpg",
        3: "/nothing-found.jpg",
        4: "/no-record.jpg",
        5: None,
    }
    for movie_id, path in paths.items():
        create_user_movie_data(
            user, create_movie(movie_id, backdrop_path=path), user_on_watchlist=True
        )
    create_aim("/aimed.jpg")
    create_aim("/nothing-found.jpg", None, None)
    create_aim("/another-films.jpg", 0.9, 0.9)
    stills = StillStub()
    monkeypatch.setattr(TMDBImageClient, "get_still", stills.get_still)

    result = UserMovieDataService(tmdb_client=TMDBStub()).get_library(user)

    aim = StillAimSchema(x=0.1, y=0.7, aspect=16 / 9)
    assert {film.tmdb_id: film.backdrop_aim for film in result.results} == {
        1: aim,
        2: aim,
        3: None,
        4: None,
        5: None,
    }
    assert stills.requested == []


@pytest.mark.django_db
@pytest.mark.parametrize(
    "sort", ["added", "watched", "rating", "title", "release", "place", "queue"]
)
def test_aims_add_no_query_in_any_sort(sort: str) -> None:
    user = create_user()
    for movie_id in range(1, 5):
        create_user_movie_data(
            user,
            create_movie(movie_id, backdrop_path=f"/{movie_id}.jpg"),
            user_next_up=True,
            next_up_rank=movie_id,
        )
        create_aim(f"/{movie_id}.jpg")
    service = UserMovieDataService(tmdb_client=TMDBStub())
    query = LibraryQuerySchema.model_validate(
        {"sort": sort, "watchlist": True, **({"next_up": True} if sort == "place" else {})}
    )

    with CaptureQueriesContext(connection) as queries:
        result = service.get_library(user, query)

    assert len(queries) == 2
    assert len(result.results) == 4
    assert all(film.backdrop_aim is not None for film in result.results)
