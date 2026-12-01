"""unit tests for genre quality filtering in TMDB result processing.

tests the genre completeness validation that ensures movies have at least one
genre assigned. empty genres are a strong signal of data quality problems.
"""

from __future__ import annotations

from unittest.mock import Mock

import pytest

from apps.movie.services.api_boundary import BrowseServiceParams
from apps.movie.services.movie_service import MovieService
from apps.movie.tests.test_helpers import create_mock_paginated_response
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie

# the data-quality filters read the blacklist from the database
pytestmark = pytest.mark.django_db


def test_genre_filter_excludes_movies_with_empty_genres() -> None:
    """test that movies with empty genre_ids are ALWAYS filtered (completeness check).

    TMDB data quality issue: some movies (especially misclassified or low-quality
    entries) have empty genre lists. empty genres is a strong signal of data quality
    problems and should be filtered out just like movies with missing posters.

    this is part of the completeness filter that ALWAYS applies (not conditional
    on rating filters).
    """
    # arrange: mock client returns movies with and without genres
    mock_client = Mock(spec=["get"])

    # TMDB returns mix of complete movies and incomplete (no genres) entries
    tmdb_movies = [
        # complete movies WITH genres (should pass)
        create_tmdb_movie(1, "Complete Movie A", "2020-01-01", 7.5, vote_count=100),
        create_tmdb_movie(2, "Complete Movie B", "2021-01-01", 8.0, vote_count=150),
        create_tmdb_movie(3, "Complete Movie C", "2022-01-01", 6.5, vote_count=75),
        # incomplete entries WITHOUT genres (should be filtered like missing posters)
        create_tmdb_movie(
            101, "No Genres Entry A", "2020-01-01", 7.0, vote_count=100, genre_ids=[]
        ),
        create_tmdb_movie(
            102, "No Genres Entry B", "2021-01-01", 8.5, vote_count=200, genre_ids=[]
        ),
    ]

    mock_response = create_mock_paginated_response(tmdb_movies, page=1, total_pages=1)
    mock_client.get.return_value = mock_response

    service = MovieService(tmdb_client=mock_client)

    # act: request movies WITHOUT rating filter (completeness check still applies)
    result = service.discover_movies(page=1)

    # assert: only movies with genres returned (incomplete entries excluded)
    # note: this test will FAIL initially (TDD Red phase) since genre filtering
    # is not implemented yet in completeness filter
    assert len(result.results) == 3, "Expected 3 complete movies with genres"
    returned_ids = {movie.tmdb_id for movie in result.results}
    assert returned_ids == {1, 2, 3}, "Movies without genres should be filtered out"

    # verify all returned movies have genres
    for movie in result.results:
        assert hasattr(movie, "genre_ids"), "MovieListItemSchema should have genre_ids field"
        assert isinstance(movie.genre_ids, list), "genre_ids should be a list"
        assert len(movie.genre_ids) > 0, "Movies should have at least one genre"


def test_genre_filter_works_with_completeness_checks() -> None:
    """test that genre filtering works alongside other completeness checks.

    genre check is part of completeness filtering (like poster/title checks).
    all completeness filters should work together consistently.
    """
    # arrange: mix of complete/incomplete movies with various issues
    mock_client = Mock(spec=["get"])

    tmdb_movies = [
        # complete movie (has poster, title, genres)
        create_tmdb_movie(1, "Complete Movie", "2022-01-01", 7.5, vote_count=100),
        # missing poster (should be filtered)
        create_tmdb_movie(2, "No Poster", "2022-01-01", 8.0, vote_count=150, poster_path=""),
        # missing genres (should be filtered)
        create_tmdb_movie(3, "No Genres", "2022-01-01", 6.5, vote_count=75, genre_ids=[]),
        # another complete movie
        create_tmdb_movie(4, "Another Complete", "2022-01-01", 7.0, vote_count=200),
    ]

    mock_response = create_mock_paginated_response(tmdb_movies, page=1, total_pages=1)
    mock_client.get.return_value = mock_response

    service = MovieService(tmdb_client=mock_client)

    # act: request movies
    result = service.discover_movies(page=1)

    # assert: only complete movies returned (both poster and genre checks applied)
    assert len(result.results) == 2, "Expected 2 complete movies"
    returned_ids = {movie.tmdb_id for movie in result.results}
    assert returned_ids == {1, 4}, "Incomplete movies should be filtered"


def test_combined_genre_and_vote_filters_with_rating_filter() -> None:
    """test that completeness (genre) and vote count filters both apply with rating filter.

    dual quality approach:
    - genre completeness filter: ALWAYS applies (like poster/title checks)
    - vote count threshold: moderate 3-vote minimum (spam filter)

    when rating filter is active, both should apply together.
    """
    # arrange: mock client returns movies with various genre/vote combinations
    mock_client = Mock(spec=["get"])

    tmdb_movies = [
        # pass both filters (has genres + 3+ votes)
        create_tmdb_movie(1, "Good Quality A", "2020-01-01", 2.0, vote_count=10),
        create_tmdb_movie(2, "Good Quality B", "2021-01-01", 1.5, vote_count=62),
        # fail completeness filter (no genres) - filtered by completeness check
        create_tmdb_movie(101, "No Genres", "2020-01-01", 2.5, vote_count=50, genre_ids=[]),
        # fail vote filter (has genres but < 3 votes) - filtered by vote threshold
        create_tmdb_movie(102, "Low Votes", "2021-01-01", 1.8, vote_count=2),
        # fail both (no genres + < 3 votes)
        create_tmdb_movie(103, "Fail Both", "2022-01-01", 2.2, vote_count=1, genre_ids=[]),
    ]

    mock_response = create_mock_paginated_response(tmdb_movies, page=1, total_pages=1)
    mock_client.get.return_value = mock_response

    service = MovieService(tmdb_client=mock_client)

    # act: request with rating filter (triggers moderate 3-vote threshold + completeness check)
    params = BrowseServiceParams(rating_min=1.0, rating_max=3.5)
    result = service.discover_movies(page=1, params=params)

    # assert: only movies passing BOTH filters returned
    assert len(result.results) == 2, "Expected 2 movies passing both filters"
    returned_ids = {movie.tmdb_id for movie in result.results}
    assert returned_ids == {1, 2}, "Movies failing either filter should be excluded"

    # verify all returned movies pass both filters
    for movie in result.results:
        assert hasattr(movie, "genre_ids")
        assert len(movie.genre_ids) > 0
        assert movie.vote_count is not None
        assert movie.vote_count >= 3
