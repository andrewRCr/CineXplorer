"""integration tests for date-constrained movie endpoints.

tests the thin wrapper pattern for now-playing and upcoming endpoints,
verifying filter support and preset enforcement per ADR-002.

**test organization:**
- preset verification: verify presets are applied correctly (date ranges, release_type)
- protected key tests: verify user cannot override protected params
- filter passthrough: verify non-protected filters work alongside presets
- browse endpoint: verify browse has full user control (no presets).

"""

from __future__ import annotations

from typing import TYPE_CHECKING
from unittest.mock import Mock, patch

import pytest

from apps.core.tests.test_helpers import HTTPStatus
from apps.movie.tests.mock_paths import TMDB_CLIENT_GET
from apps.movie.tests.test_helpers import create_mock_paginated_response, create_tmdb_movie

if TYPE_CHECKING:
    from datetime import date

    from django.test import Client


pytestmark = pytest.mark.django_db


# =============================================================================
# preset verification tests
# =============================================================================


@patch(TMDB_CLIENT_GET)
def test_now_playing_preset_includes_release_type(mock_tmdb_get: Mock, api_client: Client) -> None:
    """now-playing preset includes with_release_type for theatrical releases.

    the now-playing preset should filter for theatrical releases (types 2|3)
    to exclude digital-only premieres and limited releases.
    """
    movies = [
        create_tmdb_movie(
            tmdb_id=1,
            title="Theatrical Release",
            release_date="2025-10-15",
            vote_average=7.5,
            vote_count=1000,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    response = api_client.get("/api/movies/now-playing?page=1")

    assert response.status_code == HTTPStatus.OK

    # verify TMDB received with_release_type param
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    assert "with_release_type" in params
    # types 2|3 = Theatrical + Theatrical (limited)
    assert params["with_release_type"] == "2|3"


@patch(TMDB_CLIENT_GET)
def test_upcoming_preset_includes_release_type(mock_tmdb_get: Mock, api_client: Client) -> None:
    """upcoming preset includes with_release_type for theatrical releases.

    the upcoming preset should filter for theatrical releases (types 2|3)
    to exclude digital-only premieres and limited releases.
    """
    movies = [
        create_tmdb_movie(
            tmdb_id=1,
            title="Future Theatrical",
            release_date="2025-12-15",
            vote_average=0.0,
            vote_count=0,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    response = api_client.get("/api/movies/upcoming?page=1")

    assert response.status_code == HTTPStatus.OK

    # verify TMDB received with_release_type param
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    assert "with_release_type" in params
    # types 2|3 = Theatrical + Theatrical (limited)
    assert params["with_release_type"] == "2|3"


@patch(TMDB_CLIENT_GET)
def test_now_playing_preset_date_range_correct(
    mock_tmdb_get: Mock,
    api_client: Client,
    expected_date_ranges: dict[str, tuple[date, date]],
) -> None:
    """now-playing preset uses correct date range (today-30 to today+5).

    date range captures movies currently in theaters:
    - start: 30 days ago (recent releases still showing)
    - end: 5 days in future (accounts for timezone and early screenings).
    """
    movies = [
        create_tmdb_movie(
            tmdb_id=1,
            title="In Theaters",
            release_date="2025-10-15",
            vote_average=7.5,
            vote_count=1000,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    response = api_client.get("/api/movies/now-playing?page=1")

    assert response.status_code == HTTPStatus.OK

    # get expected date range from centralized fixture
    expected_min, expected_max = expected_date_ranges["now-playing"]

    # verify TMDB received correct date range
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    assert params["primary_release_date.gte"] == expected_min.isoformat()
    assert params["primary_release_date.lte"] == expected_max.isoformat()


@patch(TMDB_CLIENT_GET)
def test_upcoming_preset_date_range_correct(
    mock_tmdb_get: Mock,
    api_client: Client,
    expected_date_ranges: dict[str, tuple[date, date]],
) -> None:
    """upcoming preset uses correct date range (today+5 to today+65).

    date range captures upcoming theatrical releases:
    - start: 5 days from now (where now-playing ends)
    - end: 65 days from now (captures ~2 months of upcoming releases).
    """
    movies = [
        create_tmdb_movie(
            tmdb_id=1,
            title="Coming Soon",
            release_date="2025-12-15",
            vote_average=0.0,
            vote_count=0,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    response = api_client.get("/api/movies/upcoming?page=1")

    assert response.status_code == HTTPStatus.OK

    # get expected date range from centralized fixture
    expected_min, expected_max = expected_date_ranges["upcoming"]

    # verify TMDB received correct date range
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    assert params["primary_release_date.gte"] == expected_min.isoformat()
    assert params["primary_release_date.lte"] == expected_max.isoformat()


# =============================================================================
# protected key tests
# =============================================================================


@patch(TMDB_CLIENT_GET)
def test_now_playing_release_type_cannot_be_overridden(
    mock_tmdb_get: Mock, api_client: Client
) -> None:
    """protected key: user cannot override with_release_type on now-playing.

    even if user provides with_release_type in query params, the preset
    value should be used instead.
    """
    movies = [
        create_tmdb_movie(
            tmdb_id=1,
            title="Protected Release",
            release_date="2025-10-15",
            vote_average=7.5,
            vote_count=1000,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    # try to override with_release_type (should be ignored)
    response = api_client.get("/api/movies/now-playing?page=1&with_release_type=1")

    assert response.status_code == HTTPStatus.OK

    # verify TMDB received preset value, NOT user value
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    # should be preset "2|3", not user-provided "1"
    assert params["with_release_type"] == "2|3"


@patch(TMDB_CLIENT_GET)
def test_upcoming_release_type_cannot_be_overridden(
    mock_tmdb_get: Mock, api_client: Client
) -> None:
    """protected key: user cannot override with_release_type on upcoming.

    even if user provides with_release_type in query params, the preset
    value should be used instead.
    """
    movies = [
        create_tmdb_movie(
            tmdb_id=1,
            title="Protected Future",
            release_date="2025-12-15",
            vote_average=0.0,
            vote_count=0,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    # try to override with_release_type (should be ignored)
    response = api_client.get("/api/movies/upcoming?page=1&with_release_type=4")

    assert response.status_code == HTTPStatus.OK

    # verify TMDB received preset value, NOT user value
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    # should be preset "2|3", not user-provided "4"
    assert params["with_release_type"] == "2|3"


@patch(TMDB_CLIENT_GET)
def test_now_playing_date_preset_cannot_be_overridden(
    mock_tmdb_get: Mock, api_client: Client
) -> None:
    """protected key: user cannot override date range on now-playing"""
    movies = [
        create_tmdb_movie(
            tmdb_id=800,
            title="Protected Movie",
            release_date="2025-10-25",
            vote_average=7.0,
            vote_count=1000,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    # try to override date range (should be ignored)
    response = api_client.get(
        "/api/movies/now-playing?page=1&release_date_gte=2020-01-01&release_date_lte=2020-12-31"
    )

    assert response.status_code == HTTPStatus.OK

    # verify TMDB was called with preset dates, NOT user-provided dates
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    # the preset dates should be recent (today - 30 days to today + 5 days)
    # NOT the 2020 dates the user tried to provide
    assert "primary_release_date.gte" in params
    assert "primary_release_date.lte" in params
    # verify dates are NOT 2020 (protected keys worked)
    assert not params["primary_release_date.gte"].startswith("2020")
    assert not params["primary_release_date.lte"].startswith("2020")


@patch(TMDB_CLIENT_GET)
def test_upcoming_date_preset_cannot_be_overridden(
    mock_tmdb_get: Mock, api_client: Client
) -> None:
    """protected key: user cannot override date range on upcoming"""
    movies = [
        create_tmdb_movie(
            tmdb_id=900,
            title="Future Protected",
            release_date="2025-11-30",
            vote_average=6.5,
            vote_count=50,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    # try to override date range (should be ignored)
    response = api_client.get(
        "/api/movies/upcoming?page=1&release_date_gte=2020-01-01&release_date_lte=2020-12-31"
    )

    assert response.status_code == HTTPStatus.OK

    # verify TMDB was called with preset dates, NOT user-provided dates
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    # the preset dates should be future (today + 5 days to today + 65 days)
    # NOT the 2020 dates the user tried to provide
    assert "primary_release_date.gte" in params
    assert "primary_release_date.lte" in params
    # verify dates are NOT 2020 (protected keys worked)
    assert not params["primary_release_date.gte"].startswith("2020")
    assert not params["primary_release_date.lte"].startswith("2020")


# =============================================================================
# filter passthrough tests
# =============================================================================


@patch(TMDB_CLIENT_GET)
def test_now_playing_accepts_genre_filter(mock_tmdb_get: Mock, api_client: Client) -> None:
    """now-playing endpoint accepts genre filter alongside presets"""
    movies = [
        create_tmdb_movie(
            tmdb_id=550,
            title="Fight Club",
            release_date="2025-10-15",
            vote_average=8.4,
            vote_count=5000,
            genre_ids=[28, 18],
        ),
        create_tmdb_movie(
            tmdb_id=551,
            title="Action Movie",
            release_date="2025-10-20",
            vote_average=7.5,
            vote_count=3000,
            genre_ids=[28],
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=2,
    )

    response = api_client.get("/api/movies/now-playing?page=1&with_genres=28")

    assert response.status_code == HTTPStatus.OK
    data = response.json()
    assert len(data["results"]) == 2

    # verify TMDB received genre filter AND preset params
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    assert params["with_genres"] == "28"
    assert "primary_release_date.gte" in params  # preset still applied
    assert "with_release_type" in params  # preset still applied


@patch(TMDB_CLIENT_GET)
def test_upcoming_accepts_rating_filter(mock_tmdb_get: Mock, api_client: Client) -> None:
    """upcoming endpoint accepts rating filter alongside presets"""
    movies = [
        create_tmdb_movie(
            tmdb_id=600,
            title="Upcoming Blockbuster",
            release_date="2025-11-15",
            vote_average=8.0,
            vote_count=100,
        ),
        create_tmdb_movie(
            tmdb_id=601,
            title="Future Hit",
            release_date="2025-11-20",
            vote_average=7.8,
            vote_count=50,
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=2,
    )

    response = api_client.get("/api/movies/upcoming?page=1&vote_average_gte=7.5")

    assert response.status_code == HTTPStatus.OK
    data = response.json()
    assert len(data["results"]) == 2

    # verify TMDB received rating filter AND preset params
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    assert params["vote_average.gte"] == 7.5
    assert "primary_release_date.gte" in params  # preset still applied
    assert "with_release_type" in params  # preset still applied


# =============================================================================
# browse endpoint tests
# =============================================================================


@patch(TMDB_CLIENT_GET)
def test_browse_accepts_all_filters(mock_tmdb_get: Mock, api_client: Client) -> None:
    """browse endpoint accepts all filter types (no presets)"""
    movies = [
        create_tmdb_movie(
            tmdb_id=700,
            title="Classic Movie",
            release_date="1999-03-31",
            vote_average=8.8,
            vote_count=25000,
            genre_ids=[18],
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    response = api_client.get("/api/movies/browse?page=1&with_genres=18&sort_by=vote_average.desc")

    assert response.status_code == HTTPStatus.OK
    data = response.json()
    assert len(data["results"]) == 1
    assert data["results"][0]["title"] == "Classic Movie"

    # verify TMDB received all filter params
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    assert params["with_genres"] == "18"
    assert params["sort_by"] == "vote_average.desc"


@patch(TMDB_CLIENT_GET)
def test_browse_allows_full_date_control(mock_tmdb_get: Mock, api_client: Client) -> None:
    """browse endpoint: user has full control over date filters (no presets)"""
    movies = [
        create_tmdb_movie(
            tmdb_id=1000,
            title="2020 Movie",
            release_date="2020-06-15",
            vote_average=7.5,
            vote_count=5000,
            genre_ids=[18],
        ),
    ]
    mock_tmdb_get.return_value = create_mock_paginated_response(
        movies=movies,
        page=1,
        total_pages=1,
        total_results=1,
    )

    # user provides date range - should be respected (no presets)
    response = api_client.get(
        "/api/movies/browse?page=1&release_date_gte=2020-01-01&release_date_lte=2020-12-31"
    )

    assert response.status_code == HTTPStatus.OK

    # verify TMDB was called with USER-PROVIDED dates
    assert mock_tmdb_get.call_count >= 1
    call_args = mock_tmdb_get.call_args_list[0]
    params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1].get("params", {})

    # browse has no protected keys, so user dates should be used
    assert params["primary_release_date.gte"] == "2020-01-01"
    assert params["primary_release_date.lte"] == "2020-12-31"
