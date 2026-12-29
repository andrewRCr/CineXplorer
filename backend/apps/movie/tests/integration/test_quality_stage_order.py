"""the measurement credits removals to the stage that first removes them"""

import sys
from collections.abc import Sized
from types import FrameType

import pytest

from apps.movie.models import BlacklistedMovie
from apps.movie.services.api_boundary import BrowseServiceParams
from apps.movie.services.data_quality import filters
from apps.movie.services.data_quality.measurement import count_stage_removals
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie


@pytest.mark.django_db
def test_measured_removals_match_the_catalogue_pipeline_for_a_title_with_two_failures() -> None:
    kept = create_tmdb_movie(1, "Complete film", "2023-01-01", 8.0)
    removed = create_tmdb_movie(2, "Film without a poster", "2023-01-01", 8.0, poster_path="")
    BlacklistedMovie.objects.create(tmdb_id=removed.id, reason="Test")

    stages = {
        filters.filter_movies_by_language_script.__code__: "Language script",
        filters.filter_movies_by_blacklist.__code__: "Blacklist",
        filters.filter_movies_by_completeness.__code__: "Completeness",
        filters.filter_movies_by_year.__code__: "Release date",
        filters.filter_movies_by_rating.__code__: "Votes and rating",
    }
    remaining = [kept, removed]
    counts: dict[str, int] = {}
    previous_size = len(remaining)

    def count_returns(frame: FrameType, event: str, result: object) -> None:
        # count the results of the real filters without changing their inputs or execution order
        nonlocal previous_size
        if event == "return" and isinstance(result, Sized) and frame.f_code in stages:
            counts[stages[frame.f_code]] = previous_size - len(result)
            previous_size = len(result)

    previous_profile = sys.getprofile()
    sys.setprofile(count_returns)
    try:
        actual = filters.apply_data_quality_filters(remaining)
    finally:
        sys.setprofile(previous_profile)

    ids, measured = count_stage_removals(remaining, BrowseServiceParams())
    assert [film.tmdb_id for film in actual] == ids == [kept.id]
    assert counts == measured
