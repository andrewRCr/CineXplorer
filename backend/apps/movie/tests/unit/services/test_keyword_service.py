"""unit tests for KeywordService class-based architecture.

tests the KeywordService class with dependency injection pattern, verifying:
- constructor injection of TMDB client
- all service methods use injected client (not global tmdb_client)
- error handling and data transformation
- factory function provides proper default client

these tests use mocked TMDBApiClient to verify service behavior without external API calls.

test coverage target: 80% (general service layer coverage).
"""

from __future__ import annotations

from unittest.mock import Mock

import pytest

from apps.core.exceptions import UpstreamError
from apps.core.services.api_response import ApiResponse
from apps.movie.schemas import KeywordListResponseSchema
from apps.movie.tests.tmdb_test_builders import TMDBKeywordResponse

# ============================================================================
# KeywordService class tests - constructor and DI
# ============================================================================


def test_keyword_service_constructor_with_injected_client() -> None:
    """test KeywordService constructor accepts injected TMDB client"""
    from apps.movie.services.keyword_service import KeywordService

    # arrange: create mock client
    mock_client = Mock(spec=["get"])

    # act: inject client via constructor
    service = KeywordService(tmdb_client=mock_client)

    # assert: service stores the injected client (access protected attr for testing)
    assert service._tmdb_client is mock_client  # pyright: ignore[reportPrivateUsage]


def test_keyword_service_constructor_with_default_client() -> None:
    """test KeywordService constructor creates default client when none injected"""
    from apps.movie.services.keyword_service import KeywordService

    # act: create service without injecting client
    service = KeywordService()

    # assert: service has a TMDBApiClient instance (access protected attr for testing)
    assert service._tmdb_client is not None  # pyright: ignore[reportPrivateUsage]
    assert hasattr(service._tmdb_client, "get")  # pyright: ignore[reportPrivateUsage]


# ============================================================================
# KeywordService.get_popular_keywords tests
# ============================================================================


def test_get_popular_keywords_uses_injected_client() -> None:
    """test get_popular_keywords calls injected client, not global tmdb_client"""
    from apps.movie.services.keyword_service import KeywordService

    # arrange: create mock client with successful response
    mock_client = Mock(spec=["get"])

    keyword_data: TMDBKeywordResponse = {
        "page": 1,
        "total_pages": 10,
        "total_results": 200,
        "results": [{"id": 1, "name": "action"}, {"id": 2, "name": "adventure"}],
    }
    mock_response = ApiResponse(status_code=200, data=keyword_data)
    mock_client.get.return_value = mock_response

    # act: call service method with injected client
    service = KeywordService(tmdb_client=mock_client)
    result = service.get_popular_keywords(page=1)

    # assert: injected client was called with correct endpoint and params
    mock_client.get.assert_called_once_with("keyword/popular", {"page": 1})

    # assert: response is properly structured
    assert isinstance(result, KeywordListResponseSchema)
    assert result.page == 1
    assert result.total_pages == 10
    assert result.total_results == 200
    assert len(result.results) == 2
    assert result.results[0].id == 1
    assert result.results[0].name == "action"


def test_get_popular_keywords_handles_api_error() -> None:
    """test get_popular_keywords raises UpstreamError when TMDB API fails"""
    from apps.movie.services.keyword_service import KeywordService

    # arrange: create mock client that returns error response
    mock_client = Mock(spec=["get"])
    mock_response = ApiResponse(status_code=500, data=None)
    mock_client.get.return_value = mock_response

    # act & assert: service raises UpstreamError
    service = KeywordService(tmdb_client=mock_client)
    with pytest.raises(UpstreamError):
        service.get_popular_keywords(page=1)


def test_get_popular_keywords_default_page() -> None:
    """test get_popular_keywords uses default page=1 when not specified"""
    from apps.movie.services.keyword_service import KeywordService

    # arrange: create mock client
    mock_client = Mock(spec=["get"])
    keyword_data: TMDBKeywordResponse = {
        "page": 1,
        "total_pages": 5,
        "total_results": 100,
        "results": [],
    }
    mock_response = ApiResponse(status_code=200, data=keyword_data)
    mock_client.get.return_value = mock_response

    # act: call without page parameter
    service = KeywordService(tmdb_client=mock_client)
    result = service.get_popular_keywords()

    # assert: default page=1 was used
    mock_client.get.assert_called_once_with("keyword/popular", {"page": 1})
    assert result.page == 1


# ============================================================================
# KeywordService.search_keywords tests
# ============================================================================


def test_search_keywords_uses_injected_client() -> None:
    """test search_keywords calls injected client, not global tmdb_client"""
    from apps.movie.services.keyword_service import KeywordService

    # arrange: create mock client with successful response
    mock_client = Mock(spec=["get"])

    keyword_data: TMDBKeywordResponse = {
        "page": 1,
        "total_pages": 1,
        "total_results": 3,
        "results": [
            {"id": 10, "name": "superhero"},
            {"id": 11, "name": "superhero movie"},
            {"id": 12, "name": "superhero team"},
        ],
    }
    mock_response = ApiResponse(status_code=200, data=keyword_data)
    mock_client.get.return_value = mock_response

    # act: call service method with injected client
    service = KeywordService(tmdb_client=mock_client)
    result = service.search_keywords(query="superhero")

    # assert: injected client was called with correct endpoint and params
    mock_client.get.assert_called_once_with("search/keyword", {"query": "superhero"})

    # assert: response is properly structured
    assert isinstance(result, KeywordListResponseSchema)
    assert result.total_results == 3
    assert len(result.results) == 3
    assert result.results[0].name == "superhero"


def test_search_keywords_handles_empty_query() -> None:
    """test search_keywords returns empty response for invalid queries"""
    from apps.movie.services.keyword_service import KeywordService

    # arrange: create service (client won't be called)
    mock_client = Mock(spec=["get"])
    service = KeywordService(tmdb_client=mock_client)

    # act & assert: empty query returns empty response
    result_empty = service.search_keywords(query="")
    assert result_empty.total_results == 0
    assert len(result_empty.results) == 0
    mock_client.get.assert_not_called()

    # act & assert: single character query returns empty response
    result_short = service.search_keywords(query="a")
    assert result_short.total_results == 0
    assert len(result_short.results) == 0
    mock_client.get.assert_not_called()

    # act & assert: whitespace-only query returns empty response
    result_whitespace = service.search_keywords(query="  ")
    assert result_whitespace.total_results == 0
    assert len(result_whitespace.results) == 0
    mock_client.get.assert_not_called()


def test_search_keywords_handles_api_error() -> None:
    """test search_keywords raises UpstreamError when TMDB API fails"""
    from apps.movie.services.keyword_service import KeywordService

    # arrange: create mock client that returns error response
    mock_client = Mock(spec=["get"])
    mock_response = ApiResponse(status_code=404, data=None)
    mock_client.get.return_value = mock_response

    # act & assert: service raises UpstreamError
    service = KeywordService(tmdb_client=mock_client)
    with pytest.raises(UpstreamError):
        service.search_keywords(query="nonexistent")


# ============================================================================
# KeywordService factory function tests
# ============================================================================


def test_get_keyword_service_factory_creates_service_with_default_client() -> None:
    """test get_keyword_service factory function returns service with default client"""
    from apps.movie.services.service_factory import get_keyword_service

    # act: create service via factory
    service = get_keyword_service()

    # assert: service is KeywordService instance with client
    from apps.movie.services.keyword_service import KeywordService

    assert isinstance(service, KeywordService)
    assert service._tmdb_client is not None  # pyright: ignore[reportPrivateUsage]


def test_get_keyword_service_factory_returns_keyword_service_instance() -> None:
    """test get_keyword_service factory returns correct service type"""
    from apps.movie.services.keyword_service import KeywordService
    from apps.movie.services.service_factory import get_keyword_service

    # act: create service via factory
    service = get_keyword_service()

    # assert: service is KeywordService type
    assert isinstance(service, KeywordService)
    assert hasattr(service, "get_popular_keywords")
    assert hasattr(service, "search_keywords")
