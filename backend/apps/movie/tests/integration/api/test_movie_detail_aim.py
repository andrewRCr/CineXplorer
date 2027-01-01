"""a film page's data carries its still's aim from the first view, and is whole without one"""

from __future__ import annotations

from collections.abc import Callable
from io import BytesIO
from time import monotonic
from typing import cast

import pytest
from django.db import OperationalError, connection
from django.test import Client
from PIL import Image

from apps.core.models import Movie
from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.movie.models import StillAim
from apps.movie.services.tmdb_image_client import StillConnectionError, TMDBImageClient
from apps.movie.tests.image_server import ImageResponse, serve_images
from apps.movie.tests.still_stub import PHOTOGRAPH, StillStub, is_photographs_aim
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail
from apps.user_movie_data.tests.test_helpers import create_movie

pytestmark = pytest.mark.django_db

FILM = 550
STILL = "/still.jpg"


@pytest.fixture
def tmdb(monkeypatch: pytest.MonkeyPatch) -> TMDBStub:
    """serve a film's details to the route's own service"""
    stub = TMDBStub()
    stub.add_movie(
        create_tmdb_movie_detail(FILM, "The Crossing", "2020-01-01", 8.5, backdrop_path=STILL)
    )
    monkeypatch.setattr(TMDBApiClient, "get_movie_details", stub.get_movie_details)
    return stub


@pytest.fixture
def stills(monkeypatch: pytest.MonkeyPatch) -> StillStub:
    """serve the film's still to the route's own service"""
    stub = StillStub({STILL: PHOTOGRAPH.read_bytes()})
    monkeypatch.setattr(TMDBImageClient, "get_still", stub.get_still)
    return stub


def read_film() -> dict[str, object]:
    """read the film page's data, checking that it is whole"""
    response = Client().get(f"/api/movies/{FILM}")
    assert response.status_code == 200
    film: dict[str, object] = response.json()
    assert film["title"] == "The Crossing"
    return film


def assert_photographs_aim(film: dict[str, object]) -> None:
    assert film["backdrop_aim"] is not None
    aim = cast(dict[str, float], film["backdrop_aim"])
    assert set(aim) == {"x", "y", "aspect"}
    assert is_photographs_aim(aim["x"], aim["y"])
    assert aim["aspect"] == pytest.approx(16 / 9)


@pytest.mark.usefixtures("tmdb")
def test_a_first_view_is_aimed_and_a_second_downloads_nothing(stills: StillStub) -> None:
    create_movie(tmdb_id=FILM)

    first = read_film()
    second = read_film()

    assert_photographs_aim(first)
    assert second["backdrop_aim"] == first["backdrop_aim"]
    assert stills.requested == [STILL]


@pytest.mark.usefixtures("tmdb", "stills")
def test_a_film_that_is_not_stored_is_aimed_and_stays_unstored() -> None:
    assert_photographs_aim(read_film())

    assert not Movie.objects.exists()


@pytest.mark.usefixtures("tmdb")
def test_a_still_with_nothing_found_has_no_aim(stills: StillStub) -> None:
    plain = BytesIO()
    Image.new("RGB", (640, 360), (128, 128, 128)).save(plain, "PNG")
    stills.images[STILL] = plain.getvalue()

    assert read_film()["backdrop_aim"] is None

    assert StillAim.objects.get(backdrop_path=STILL).aim_x is None


@pytest.mark.parametrize("path", [None, "/" + "a" * 255])
def test_a_film_with_no_still_or_too_long_a_path_has_no_aim(
    path: str | None, tmdb: TMDBStub, stills: StillStub
) -> None:
    details = tmdb.details[FILM].get_json_data()
    assert details is not None
    tmdb.details[FILM] = ApiResponse(status_code=200, data={**details, "backdrop_path": path})

    film = read_film()

    assert film["backdrop_path"] == path
    assert film["backdrop_aim"] is None
    assert stills.requested == []


@pytest.mark.usefixtures("tmdb")
def test_a_failed_download_leaves_the_page_whole(monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(_client: TMDBImageClient, _path: str) -> bytes:
        raise StillConnectionError

    monkeypatch.setattr(TMDBImageClient, "get_still", refuse)

    assert read_film()["backdrop_aim"] is None


def test_a_slow_still_host_does_not_delay_the_next_film(
    tmdb: TMDBStub, monkeypatch: pytest.MonkeyPatch
) -> None:
    other_id = FILM + 1
    tmdb.add_movie(
        create_tmdb_movie_detail(
            other_id, "The Return", "2020-01-01", 8.5, backdrop_path="/other.jpg"
        )
    )
    stalled = ImageResponse(header_delay=3.25)
    with serve_images(stalled, stalled) as images:
        monkeypatch.setattr(TMDBImageClient, "base_url", images.base_url)
        started = monotonic()
        first = read_film()
        first_seconds = monotonic() - started
        started = monotonic()
        second = Client().get(f"/api/movies/{other_id}")
        second_seconds = monotonic() - started

        assert first_seconds >= 2.9
        assert first["backdrop_aim"] is None
        assert second.status_code == 200
        assert second.json()["title"] == "The Return"
        assert second.json()["backdrop_aim"] is None
        assert [request.path for request in images.requests] == ["/t/p/w1280" + STILL], (
            f"film reads took {first_seconds:.3f}s and {second_seconds:.3f}s"
        )


@pytest.mark.usefixtures("tmdb", "stills")
@pytest.mark.parametrize("statement", ["SELECT", "INSERT"])
def test_a_record_that_cannot_be_read_or_stored_leaves_the_page_whole(statement: str) -> None:
    def refuse(
        execute: Callable[..., object], sql: str, params: object, many: bool, context: object
    ) -> object:
        if sql.startswith(statement) and "movie_stillaim" in sql:
            raise OperationalError("the database refused the statement")
        return execute(sql, params, many, context)

    with connection.execute_wrapper(refuse):
        assert read_film()["backdrop_aim"] is None

    assert_photographs_aim(read_film())
