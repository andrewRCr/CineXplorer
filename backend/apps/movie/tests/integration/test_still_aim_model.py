"""the database keeps at most one record for each still, holding a whole aim or none"""

from __future__ import annotations

import pytest
from django.db import IntegrityError, connection, transaction
from django.db.migrations.executor import MigrationExecutor

from apps.core.models import Movie
from apps.movie.models import StillAim


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("aim_x", "aim_y", "aspect_ratio", "constraint"),
    [
        (0.5, None, 1.78, "still_aim_whole"),
        (None, 0.5, 1.78, "still_aim_whole"),
        (-0.01, 0.5, 1.78, "still_aim_x_range"),
        (1.01, 0.5, 1.78, "still_aim_x_range"),
        (0.5, -0.01, 1.78, "still_aim_y_range"),
        (0.5, 1.01, 1.78, "still_aim_y_range"),
        (0.5, 0.5, 0, "still_aim_aspect_ratio_positive"),
        (None, None, -1.78, "still_aim_aspect_ratio_positive"),
    ],
)
def test_a_record_no_frame_could_use_is_refused(
    aim_x: float | None, aim_y: float | None, aspect_ratio: float, constraint: str
) -> None:
    with pytest.raises(IntegrityError, match=constraint), transaction.atomic():
        StillAim.objects.create(
            backdrop_path="/still.jpg", aim_x=aim_x, aim_y=aim_y, aspect_ratio=aspect_ratio
        )

    assert not StillAim.objects.exists()


@pytest.mark.django_db
def test_a_second_record_for_a_still_is_refused() -> None:
    StillAim.objects.create(backdrop_path="/still.jpg", aspect_ratio=1.78)

    with pytest.raises(IntegrityError, match="backdrop_path"), transaction.atomic():
        StillAim.objects.create(backdrop_path="/still.jpg", aspect_ratio=1.5)

    assert StillAim.objects.get().aspect_ratio == pytest.approx(1.78)


@pytest.mark.django_db
@pytest.mark.parametrize("aim", [(0, 0), (1, 1), (None, None)])
def test_an_aim_at_a_corner_or_none_at_all_is_stored(
    aim: tuple[float | None, float | None],
) -> None:
    StillAim.objects.create(
        backdrop_path="/still.jpg", aim_x=aim[0], aim_y=aim[1], aspect_ratio=1.78
    )

    stored = StillAim.objects.get(backdrop_path="/still.jpg")
    assert (stored.aim_x, stored.aim_y) == aim
    assert stored.created_at is not None
    assert stored.updated_at is not None


@pytest.mark.django_db(transaction=True)
def test_the_table_is_added_and_dropped_beside_stored_films() -> None:
    previous: list[tuple[str, str | None]] = [("movie", "0001_add_blacklisted_movie")]
    executor = MigrationExecutor(connection)
    latest = executor.loader.graph.leaf_nodes()
    table = "movie_stillaim"
    try:
        executor.migrate(previous)
        Movie.objects.create(tmdb_id=550, title="Existing movie", backdrop_path="/still.jpg")
        assert table not in connection.introspection.table_names()

        MigrationExecutor(connection).migrate(latest)
        StillAim.objects.create(backdrop_path="/still.jpg", aspect_ratio=1.78)
        assert Movie.objects.get(pk=550).title == "Existing movie"

        MigrationExecutor(connection).migrate(previous)
        assert table not in connection.introspection.table_names()
        assert Movie.objects.get(pk=550).title == "Existing movie"
    finally:
        MigrationExecutor(connection).migrate(latest)
