"""unit tests for TMDB response factory functions.

tests the data extraction and transformation logic in response_factories.py:
- error handling functions (handle_tmdb_api_error, get_validated_response)
- movie schema factories (create_movie_base_from_tmdb, create_movie_detail_from_tmdb)
- paginated response factories
- genre list factory
- certification extraction helper.
"""

from __future__ import annotations

from unittest.mock import Mock

import pytest
from pydantic import ValidationError

from apps.core.exceptions import InvalidInputError, NotFoundError, UpstreamError
from apps.core.services.api_response import ApiResponse
from apps.core.tmdb_models.tmdb_responses import (
    TMDBCountryReleases,
    TMDBReleaseDate,
    TMDBReleaseDatesResponse,
)
from apps.movie.schemas import (
    GenreSchema,
    KeywordListResponseSchema,
    MovieDetailSchema,
    MovieListItemSchema,
    MovieListResponseSchema,
    PersonListResponseSchema,
)
from apps.movie.services.tmdb_api_boundary.response_factories import (
    create_genre_list_from_tmdb,
    create_movie_base_from_tmdb,
    create_movie_detail_from_tmdb,
    create_paginated_keyword_response_from_tmdb,
    create_paginated_movie_response_from_tmdb,
    create_paginated_person_response_from_tmdb,
    extract_us_certification,
    get_validated_response,
    handle_tmdb_api_error,
)

# ============================================================================
# extract_us_certification tests
# ============================================================================


class TestExtractUsCertification:
    """tests for US certification extraction from TMDB release_dates"""

    def test_returns_none_when_release_dates_is_none(self) -> None:
        """should return None when no release_dates provided"""
        result = extract_us_certification(None)
        assert result is None

    def test_returns_none_when_no_results(self) -> None:
        """should return None when results array is empty"""
        release_dates = TMDBReleaseDatesResponse(results=[])
        result = extract_us_certification(release_dates)
        assert result is None

    def test_returns_none_when_no_us_entry(self) -> None:
        """should return None when no US country entry exists"""
        release_dates = TMDBReleaseDatesResponse(
            results=[
                TMDBCountryReleases(
                    iso_3166_1="GB", release_dates=[TMDBReleaseDate(certification="15", type=3)]
                ),
                TMDBCountryReleases(
                    iso_3166_1="FR", release_dates=[TMDBReleaseDate(certification="12", type=3)]
                ),
            ]
        )
        result = extract_us_certification(release_dates)
        assert result is None

    def test_returns_theatrical_certification_when_available(self) -> None:
        """should return theatrical (type 3) certification when present"""
        release_dates = TMDBReleaseDatesResponse(
            results=[
                TMDBCountryReleases(
                    iso_3166_1="US",
                    release_dates=[
                        TMDBReleaseDate(certification="PG", type=2),  # limited theatrical
                        TMDBReleaseDate(certification="PG-13", type=3),  # theatrical
                        TMDBReleaseDate(certification="R", type=4),  # digital
                    ],
                )
            ]
        )
        result = extract_us_certification(release_dates)
        assert result == "PG-13"

    def test_prefers_theatrical_over_other_types(self) -> None:
        """should prefer type 3 (theatrical) even if other types come first"""
        release_dates = TMDBReleaseDatesResponse(
            results=[
                TMDBCountryReleases(
                    iso_3166_1="US",
                    release_dates=[
                        TMDBReleaseDate(certification="R", type=1),  # premiere
                        TMDBReleaseDate(certification="PG-13", type=3),  # theatrical
                    ],
                )
            ]
        )
        result = extract_us_certification(release_dates)
        assert result == "PG-13"

    def test_falls_back_to_first_valid_cert_when_no_theatrical(self) -> None:
        """should return first valid certification when no theatrical exists"""
        release_dates = TMDBReleaseDatesResponse(
            results=[
                TMDBCountryReleases(
                    iso_3166_1="US",
                    release_dates=[
                        TMDBReleaseDate(certification="", type=1),  # empty
                        TMDBReleaseDate(certification="R", type=4),  # digital
                        TMDBReleaseDate(certification="PG-13", type=5),  # physical
                    ],
                )
            ]
        )
        result = extract_us_certification(release_dates)
        assert result == "R"

    def test_returns_none_when_all_certifications_empty(self) -> None:
        """should return None when all certification strings are empty"""
        release_dates = TMDBReleaseDatesResponse(
            results=[
                TMDBCountryReleases(
                    iso_3166_1="US",
                    release_dates=[
                        TMDBReleaseDate(certification="", type=3),
                        TMDBReleaseDate(certification="", type=4),
                    ],
                )
            ]
        )
        result = extract_us_certification(release_dates)
        assert result is None

    def test_returns_none_when_us_entry_has_no_releases(self) -> None:
        """should return None when US entry exists but has no release_dates"""
        release_dates = TMDBReleaseDatesResponse(
            results=[TMDBCountryReleases(iso_3166_1="US", release_dates=[])]
        )
        result = extract_us_certification(release_dates)
        assert result is None

    def test_finds_us_entry_among_multiple_countries(self) -> None:
        """should correctly find US entry when mixed with other countries"""
        release_dates = TMDBReleaseDatesResponse(
            results=[
                TMDBCountryReleases(
                    iso_3166_1="GB", release_dates=[TMDBReleaseDate(certification="15", type=3)]
                ),
                TMDBCountryReleases(
                    iso_3166_1="US", release_dates=[TMDBReleaseDate(certification="R", type=3)]
                ),
                TMDBCountryReleases(
                    iso_3166_1="AU", release_dates=[TMDBReleaseDate(certification="MA15+", type=3)]
                ),
            ]
        )
        result = extract_us_certification(release_dates)
        assert result == "R"

    @pytest.mark.parametrize("rating", ["G", "PG", "PG-13", "R", "NC-17", "NR"])
    def test_returns_all_mpaa_ratings_correctly(self, rating: str) -> None:
        """should correctly return all standard MPAA ratings"""
        release_dates = TMDBReleaseDatesResponse(
            results=[
                TMDBCountryReleases(
                    iso_3166_1="US", release_dates=[TMDBReleaseDate(certification=rating, type=3)]
                )
            ]
        )
        result = extract_us_certification(release_dates)
        assert result == rating


# ============================================================================
# error handling tests
# ============================================================================


class TestHandleTmdbApiError:
    """tests for TMDB API error handling and HTTP status code mapping"""

    def test_raises_404_for_not_found_on_a_lookup(self) -> None:
        """should raise NotFoundError (404) for a TMDB 404 when looking up one resource"""
        api_response = ApiResponse(status_code=404, data=None, error_message="Not found")

        with pytest.raises(NotFoundError) as exc_info:
            handle_tmdb_api_error(api_response, operation="test_operation", lookup=True)

        assert exc_info.value.status_code == 404
        assert "not found" in exc_info.value.detail.lower()

    def test_raises_502_for_not_found_outside_a_lookup(self) -> None:
        """should raise UpstreamError (502) for a TMDB 404 on a list or search request"""
        api_response = ApiResponse(status_code=404, data=None, error_message="Not found")

        with pytest.raises(UpstreamError) as exc_info:
            handle_tmdb_api_error(api_response, operation="test_operation")

        assert exc_info.value.status_code == 502

    def test_raises_503_for_rate_limit(self) -> None:
        """should raise UpstreamError (503) when TMDB rate limits the server's key"""
        api_response = ApiResponse(status_code=429, data=None, error_message="Rate limited")

        with pytest.raises(UpstreamError) as exc_info:
            handle_tmdb_api_error(api_response, operation="test_operation")

        assert exc_info.value.status_code == 503
        assert exc_info.value.detail == "External API is busy, please try again later"

    @pytest.mark.parametrize("status_code", [400, 422])
    def test_raises_400_for_rejected_parameters(self, status_code: int) -> None:
        """should raise a fixed InvalidInputError (400) when TMDB rejects the parameters"""
        api_response = ApiResponse(
            status_code=status_code, data=None, error_message="Invalid page"
        )

        with pytest.raises(InvalidInputError) as exc_info:
            handle_tmdb_api_error(api_response, operation="test_operation")

        assert exc_info.value.status_code == 400
        assert exc_info.value.detail == "Invalid request"

    @pytest.mark.parametrize("status_code", [401, 403, 500, 502, 503])
    def test_raises_502_for_other_upstream_failures(self, status_code: int) -> None:
        """should raise a fixed UpstreamError (502) for any other failed TMDB response"""
        api_response = ApiResponse(
            status_code=status_code, data=None, error_message="api_key=SECRET rejected"
        )

        with pytest.raises(UpstreamError) as exc_info:
            handle_tmdb_api_error(api_response, operation="test_operation")

        assert exc_info.value.status_code == 502
        assert exc_info.value.detail == "External API error"

    def test_raises_504_for_timeouts(self) -> None:
        """should raise UpstreamError (504) when the request to TMDB timed out"""
        api_response = ApiResponse(status_code=504, data=None, error_message="timed out")

        with pytest.raises(UpstreamError) as exc_info:
            handle_tmdb_api_error(api_response, operation="test_operation")

        assert exc_info.value.status_code == 504
        assert exc_info.value.detail == "External API timed out"


class TestGetValidatedResponse:
    """tests for API response validation and data extraction"""

    def test_returns_data_on_success(self) -> None:
        """should return JSON data when API response is successful"""
        expected_data = {"id": 123, "title": "Test Movie"}
        api_response = ApiResponse(status_code=200, data=expected_data)

        result = get_validated_response(api_response, operation="test_operation")

        assert result == expected_data

    def test_raises_error_on_api_failure(self) -> None:
        """should raise a gateway error when a list request fails upstream, even with a 404"""
        api_response = ApiResponse(status_code=404, data=None, error_message="Not found")

        with pytest.raises(UpstreamError) as exc_info:
            get_validated_response(api_response, operation="test_operation")

        assert exc_info.value.status_code == 502

    def test_raises_502_when_data_is_empty(self) -> None:
        """should raise UpstreamError (502) when successful response has no data"""
        # mock a response that is_success() but returns None from get_json_data()
        api_response = Mock(spec=ApiResponse)
        api_response.is_success.return_value = True
        api_response.get_json_data.return_value = None
        api_response.correlation_id = "test-123"

        with pytest.raises(UpstreamError) as exc_info:
            get_validated_response(api_response, operation="test_operation")

        assert exc_info.value.status_code == 502


# ============================================================================
# movie schema factory tests
# ============================================================================


class TestCreateMovieBaseFromTmdb:
    """tests for MovieListItemSchema creation from TMDB data"""

    def test_creates_schema_with_valid_data(self) -> None:
        """should create MovieListItemSchema from valid TMDB movie data"""
        from datetime import date

        tmdb_data = {
            "id": 550,
            "title": "Fight Club",
            "poster_path": "/poster.jpg",
            "backdrop_path": "/still.jpg",
            "release_date": "1999-10-15",
            "vote_average": 8.4,
            "vote_count": 25000,
            "genre_ids": [18, 53],
            "overview": "An insomniac office worker...",
        }

        result = create_movie_base_from_tmdb(tmdb_data)

        assert isinstance(result, MovieListItemSchema)
        assert result.tmdb_id == 550
        assert result.title == "Fight Club"
        assert result.backdrop_path == "/still.jpg"
        assert result.release_date == date(1999, 10, 15)
        assert result.vote_average == 8.4

    def test_normalizes_empty_string_release_date_to_none(self) -> None:
        """should convert empty string release_date to None (TMDB API quirk)"""
        tmdb_data = {
            "id": 999,
            "title": "Unreleased Movie",
            "poster_path": "/poster.jpg",
            "release_date": "",  # empty string from TMDB
            "vote_average": 0.0,
            "vote_count": 0,
            "genre_ids": [28],
            "overview": "Coming soon...",
        }

        result = create_movie_base_from_tmdb(tmdb_data)

        assert result.release_date is None

    def test_normalizes_whitespace_release_date_to_none(self) -> None:
        """should convert whitespace-only release_date to None"""
        tmdb_data = {
            "id": 998,
            "title": "Another Movie",
            "release_date": "   ",  # whitespace only
            "vote_average": 5.0,
        }

        result = create_movie_base_from_tmdb(tmdb_data)

        assert result.release_date is None

    def test_handles_missing_optional_fields(self) -> None:
        """should handle missing optional fields gracefully"""
        tmdb_data = {
            "id": 100,
            "title": "Minimal Movie",
            # no poster_path, release_date, overview, etc
        }

        result = create_movie_base_from_tmdb(tmdb_data)

        assert result.tmdb_id == 100
        assert result.title == "Minimal Movie"

    def test_reraises_validation_error_on_invalid_data(self) -> None:
        """should log and re-raise the validation error when data validation fails"""
        tmdb_data = {
            # missing required 'id' field
            "title": "Invalid Movie",
        }

        with pytest.raises(ValidationError) as exc_info:
            create_movie_base_from_tmdb(tmdb_data)

        assert any(error["loc"] == ("id",) for error in exc_info.value.errors())


class TestCreateMovieDetailFromTmdb:
    """tests for MovieDetailSchema creation from TMDB data"""

    def test_creates_schema_with_movie_data_only(self) -> None:
        """should create MovieDetailSchema from movie data without credits"""
        movie_data = {
            "id": 550,
            "title": "Fight Club",
            "poster_path": "/poster.jpg",
            "release_date": "1999-10-15",
            "vote_average": 8.4,
            "runtime": 139,
            "overview": "An insomniac office worker...",
            "genres": [
                {"id": 18, "name": "Drama"},
                {"id": 53, "name": "Thriller"},
            ],
            "production_companies": [
                {"id": 508, "name": "Regency", "logo_path": "/logo.png", "origin_country": "US"},
            ],
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert isinstance(result, MovieDetailSchema)
        assert result.tmdb_id == 550
        assert result.runtime == 139
        assert len(result.genres) == 2
        assert result.genres[0].name == "Drama"
        assert len(result.production_companies) == 1

    def test_creates_schema_with_credits_data(self) -> None:
        """should create MovieDetailSchema including cast and crew"""
        movie_data: dict[str, object] = {
            "id": 550,
            "title": "Fight Club",
            "release_date": "1999-10-15",
            "vote_average": 8.4,
            "runtime": 139,
            "overview": "Test overview",
            "genres": [],
            "production_companies": [],
        }
        credits_data: dict[str, object] = {
            "cast": [
                {
                    "id": 819,
                    "name": "Edward Norton",
                    "character": "The Narrator",
                    "profile_path": "/profile.jpg",
                    "cast_id": 1,
                    "credit_id": "abc123",
                    "order": 0,
                },
            ],
            "crew": [
                {
                    "id": 7467,
                    "name": "David Fincher",
                    "job": "Director",
                    "department": "Directing",
                    "profile_path": "/director.jpg",
                    "credit_id": "def456",
                },
            ],
        }

        result = create_movie_detail_from_tmdb(movie_data, credits_data)

        assert len(result.cast) == 1
        assert result.cast[0].name == "Edward Norton"
        assert result.cast[0].character == "The Narrator"
        assert len(result.crew) == 1
        assert result.crew[0].name == "David Fincher"
        assert result.crew[0].job == "Director"

    def test_normalizes_empty_release_date(self) -> None:
        """should convert empty string release_date to None"""
        movie_data: dict[str, object] = {
            "id": 999,
            "title": "Upcoming Film",
            "release_date": "",
            "vote_average": 0.0,
            "runtime": 0,
            "overview": "",
            "genres": [],
            "production_companies": [],
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert result.release_date is None

    def test_handles_null_runtime(self) -> None:
        """should default runtime to 0 when null"""
        movie_data: dict[str, object] = {
            "id": 100,
            "title": "No Runtime",
            "release_date": "2023-01-01",
            "vote_average": 7.0,
            "runtime": None,
            "overview": "Test",
            "genres": [],
            "production_companies": [],
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert result.runtime == 0

    def test_extracts_us_certification_from_release_dates(self) -> None:
        """should extract US certification when release_dates included"""
        movie_data: dict[str, object] = {
            "id": 550,
            "title": "Fight Club",
            "release_date": "1999-10-15",
            "vote_average": 8.4,
            "runtime": 139,
            "overview": "Test",
            "genres": [],
            "production_companies": [],
            "release_dates": {
                "results": [
                    {
                        "iso_3166_1": "US",
                        "release_dates": [
                            {"certification": "R", "type": 3, "release_date": "", "note": ""},
                        ],
                    },
                ],
            },
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert result.us_certification == "R"


# ============================================================================
# paginated response factory tests
# ============================================================================


class TestCreatePaginatedMovieResponseFromTmdb:
    """tests for paginated movie response creation"""

    def test_creates_paginated_response(self) -> None:
        """should create MovieListResponseSchema from TMDB response"""
        tmdb_response: dict[str, object] = {
            "page": 1,
            "total_pages": 5,
            "total_results": 100,
            "results": [
                {
                    "id": 550,
                    "title": "Fight Club",
                    "release_date": "1999-10-15",
                    "vote_average": 8.4,
                    "vote_count": 25000,
                    "poster_path": "/poster.jpg",
                    "backdrop_path": "/still.jpg",
                    "genre_ids": [18],
                    "overview": "Test",
                },
                {
                    "id": 680,
                    "title": "Pulp Fiction",
                    "release_date": "1994-09-10",
                    "vote_average": 8.5,
                    "vote_count": 24000,
                    "poster_path": "/pulp.jpg",
                    "genre_ids": [53],
                    "overview": "Test",
                },
            ],
        }

        result = create_paginated_movie_response_from_tmdb(tmdb_response)

        assert isinstance(result, MovieListResponseSchema)
        assert result.page == 1
        assert result.total_pages == 5
        assert result.total_results == 100
        assert len(result.results) == 2
        assert result.results[0].tmdb_id == 550
        assert result.results[1].tmdb_id == 680
        # a list from TMDB carries the still's path, but its aim is not looked up
        assert result.results[0].backdrop_path == "/still.jpg"
        assert result.results[0].backdrop_aim is None

    def test_handles_empty_results(self) -> None:
        """should handle empty results array gracefully"""
        tmdb_response: dict[str, object] = {
            "page": 1,
            "total_pages": 0,
            "total_results": 0,
            "results": [],
        }

        result = create_paginated_movie_response_from_tmdb(tmdb_response)

        assert result.page == 1
        assert result.total_results == 0
        assert len(result.results) == 0


class TestCreatePaginatedKeywordResponseFromTmdb:
    """tests for paginated keyword response creation"""

    def test_creates_paginated_keyword_response(self) -> None:
        """should create KeywordListResponseSchema from TMDB response"""
        tmdb_response: dict[str, object] = {
            "page": 1,
            "total_pages": 1,
            "total_results": 2,
            "results": [
                {"id": 9715, "name": "superhero"},
                {"id": 9717, "name": "based on comic"},
            ],
        }

        result = create_paginated_keyword_response_from_tmdb(tmdb_response)

        assert isinstance(result, KeywordListResponseSchema)
        assert len(result.results) == 2
        assert result.results[0].name == "superhero"


class TestCreatePaginatedPersonResponseFromTmdb:
    """tests for paginated person response creation"""

    def test_creates_paginated_person_response(self) -> None:
        """should create PersonListResponseSchema from TMDB response"""
        tmdb_response: dict[str, object] = {
            "page": 1,
            "total_pages": 1,
            "total_results": 1,
            "results": [
                {
                    "id": 819,
                    "name": "Edward Norton",
                    "profile_path": "/profile.jpg",
                    "known_for_department": "Acting",
                },
            ],
        }

        result = create_paginated_person_response_from_tmdb(tmdb_response)

        assert isinstance(result, PersonListResponseSchema)
        assert len(result.results) == 1
        assert result.results[0].name == "Edward Norton"


# ============================================================================
# genre list factory tests
# ============================================================================


# ============================================================================
# spoken languages in MovieDetail tests
# ============================================================================


class TestMovieDetailSpokenLanguages:
    """tests for spoken_languages extraction in MovieDetailSchema"""

    def test_extracts_spoken_languages_from_tmdb_data(self) -> None:
        """should extract spoken_languages with english_name from TMDB data"""
        movie_data: dict[str, object] = {
            "id": 550,
            "title": "Fight Club",
            "release_date": "1999-10-15",
            "vote_average": 8.4,
            "runtime": 139,
            "overview": "Test",
            "genres": [],
            "production_companies": [],
            "spoken_languages": [
                {"iso_639_1": "en", "english_name": "English", "name": "English"},
                {"iso_639_1": "ja", "english_name": "Japanese", "name": "日本語"},
            ],
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert len(result.spoken_languages) == 2
        assert result.spoken_languages[0].iso_639_1 == "en"
        assert result.spoken_languages[0].english_name == "English"
        assert result.spoken_languages[1].iso_639_1 == "ja"
        assert result.spoken_languages[1].english_name == "Japanese"

    def test_handles_empty_spoken_languages_array(self) -> None:
        """should return empty list when spoken_languages is empty array"""
        movie_data: dict[str, object] = {
            "id": 550,
            "title": "Silent Film",
            "release_date": "1920-01-01",
            "vote_average": 7.0,
            "runtime": 60,
            "overview": "Test",
            "genres": [],
            "production_companies": [],
            "spoken_languages": [],
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert result.spoken_languages == []

    def test_handles_missing_spoken_languages_field(self) -> None:
        """should return empty list when spoken_languages field is missing"""
        movie_data: dict[str, object] = {
            "id": 550,
            "title": "Old Movie",
            "release_date": "1950-01-01",
            "vote_average": 6.5,
            "runtime": 90,
            "overview": "Test",
            "genres": [],
            "production_companies": [],
            # no spoken_languages field
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert result.spoken_languages == []

    def test_handles_single_spoken_language(self) -> None:
        """should correctly handle movies with single spoken language"""
        movie_data: dict[str, object] = {
            "id": 100,
            "title": "French Film",
            "release_date": "2020-05-01",
            "vote_average": 7.5,
            "runtime": 120,
            "overview": "Test",
            "genres": [],
            "production_companies": [],
            "spoken_languages": [
                {"iso_639_1": "fr", "english_name": "French", "name": "Français"},
            ],
        }

        result = create_movie_detail_from_tmdb(movie_data)

        assert len(result.spoken_languages) == 1
        assert result.spoken_languages[0].iso_639_1 == "fr"
        assert result.spoken_languages[0].english_name == "French"


class TestCreateGenreListFromTmdb:
    """tests for genre list creation"""

    def test_creates_genre_list(self) -> None:
        """should create list of GenreSchema from TMDB genre response"""
        tmdb_response: dict[str, object] = {
            "genres": [
                {"id": 28, "name": "Action"},
                {"id": 12, "name": "Adventure"},
                {"id": 16, "name": "Animation"},
            ],
        }

        result = create_genre_list_from_tmdb(tmdb_response)

        assert len(result) == 3
        assert all(isinstance(g, GenreSchema) for g in result)
        assert result[0].id == 28
        assert result[0].name == "Action"

    def test_handles_empty_genres(self) -> None:
        """should return empty list when no genres"""
        tmdb_response: dict[str, object] = {"genres": []}

        result = create_genre_list_from_tmdb(tmdb_response)

        assert result == []
