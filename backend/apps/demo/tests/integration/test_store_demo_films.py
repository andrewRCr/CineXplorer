"""the sample's films get their cards, and Home's stills their aims, before any visitor"""

from __future__ import annotations

from datetime import UTC, date, datetime
from io import StringIO

import pytest
from django.core.management import call_command
from freezegun import freeze_time

from apps.core.models import Movie
from apps.demo.management.commands.store_demo_films import Command
from apps.demo.tests import expected_sample as expected
from apps.movie.models import StillAim
from apps.movie.services.still_aim_service import StillAimService
from apps.movie.services.tmdb_image_client import StillConnectionError, StillHTTPStatusError
from apps.movie.tests.still_stub import PHOTOGRAPH, StillStub, is_photographs_aim
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail

pytestmark = pytest.mark.django_db

EARLIER = datetime(2026, 12, 1, tzinfo=UTC)
NOW = datetime(2026, 12, 28, 12, tzinfo=UTC)


def still_of(film: int) -> str:
    return f"/still_{film}.jpg"


def tmdb_with(*films: int) -> TMDBStub:
    stub = TMDBStub()
    for film in films:
        stub.add_movie(
            create_tmdb_movie_detail(
                film, f"Film {film}", "2001-02-03", 7.5, backdrop_path=still_of(film)
            )
        )
    return stub


def stills() -> StillStub:
    photograph = PHOTOGRAPH.read_bytes()
    return StillStub({still_of(film): photograph for film in expected.NEXT_UP})


def run(tmdb: TMDBStub, images: StillStub) -> str:
    output = StringIO()
    with freeze_time(NOW):
        call_command(Command(tmdb, StillAimService(images)), stdout=output, stderr=output)
    return output.getvalue()


def test_it_stores_missing_and_unfilled_cards_and_the_next_up_stills_aims() -> None:
    Movie.objects.create(tmdb_id=expected.FARGO, title="Filled", refreshed_at=EARLIER)
    Movie.objects.create(tmdb_id=expected.HEAT, title="Never filled")
    Movie.objects.create(
        tmdb_id=expected.PAST_LIVES,
        title="Filled",
        backdrop_path=still_of(expected.PAST_LIVES),
        refreshed_at=EARLIER,
    )
    StillAim.objects.create(
        backdrop_path=still_of(expected.PAST_LIVES), aim_x=0.1, aim_y=0.2, aspect_ratio=1.5
    )
    filled = {expected.FARGO, expected.PAST_LIVES}
    tmdb, images = tmdb_with(*expected.EVERY_FILM), stills()

    run(tmdb, images)

    assert sorted(tmdb.requested_ids) == sorted(set(expected.EVERY_FILM) - filled)
    for film in expected.EVERY_FILM:
        card = Movie.objects.get(pk=film)
        if film in filled:
            assert (card.title, card.refreshed_at) == ("Filled", EARLIER)
        else:
            assert (card.title, card.refreshed_at) == (f"Film {film}", NOW)
            assert card.release_date == date(2001, 2, 3)
    found = set(expected.NEXT_UP) - {expected.PAST_LIVES}
    assert sorted(images.requested) == sorted(still_of(film) for film in found)
    for film in found:
        aim = StillAim.objects.get(backdrop_path=still_of(film))
        assert is_photographs_aim(aim.aim_x, aim.aim_y)


def test_a_second_run_asks_for_nothing() -> None:
    run(tmdb_with(*expected.EVERY_FILM), stills())
    assert Movie.objects.count() == 36
    # neither client has an answer, so any request fails the test
    tmdb, images = TMDBStub(), StillStub()

    run(tmdb, images)

    assert tmdb.requested_ids == []
    assert images.requested == []


def test_films_tmdb_fails_on_are_named_and_the_rest_are_stored() -> None:
    tmdb = tmdb_with(*expected.EVERY_FILM)
    tmdb.add_error(expected.FARGO, 500)
    tmdb.add_error(expected.PAST_LIVES, 504, timeout=True)

    output = run(tmdb, stills())

    assert "Fargo (275)" in output
    assert "Past Lives (666277)" in output
    assert "Heat" not in output
    assert set(Movie.objects.values_list("pk", flat=True)) == (
        set(expected.EVERY_FILM) - {expected.FARGO, expected.PAST_LIVES}
    )
    assert StillAim.objects.count() == 3


def test_with_tmdb_down_every_film_is_named_and_the_command_still_succeeds() -> None:
    tmdb = TMDBStub()
    for film in expected.EVERY_FILM:
        tmdb.add_error(film, 503)

    output = run(tmdb, StillStub())

    for film in expected.EVERY_FILM:
        assert f"({film})" in output
    assert not Movie.objects.exists()


def test_a_still_that_cannot_be_read_is_named_and_does_not_stop_the_others() -> None:
    class OneStillMissing(StillStub):
        def get_still(self, backdrop_path: str) -> bytes:
            if backdrop_path == still_of(expected.SEVEN_SAMURAI):
                raise StillHTTPStatusError
            return super().get_still(backdrop_path)

    output = run(tmdb_with(*expected.EVERY_FILM), OneStillMissing(stills().images))

    assert "Seven Samurai (346)" in output
    assert "Blade Runner" not in output
    assert StillAim.objects.count() == 3


def test_with_the_image_host_down_every_still_is_named_and_every_card_is_stored() -> None:
    class HostDown(StillStub):
        def get_still(self, backdrop_path: str) -> bytes:
            self.requested.append(backdrop_path)
            raise StillConnectionError

    images = HostDown()

    output = run(tmdb_with(*expected.EVERY_FILM), images)

    for film in expected.NEXT_UP:
        assert f"({film})" in output
    # the first failure pauses the rest, so a deploy waits for one still and not for each
    assert len(images.requested) == 1
    assert set(Movie.objects.values_list("pk", flat=True)) == set(expected.EVERY_FILM)
    assert not StillAim.objects.exists()
