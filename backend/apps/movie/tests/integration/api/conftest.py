"""fixtures for the film suggestion tests"""

from __future__ import annotations

from collections.abc import Iterator
from copy import deepcopy
from uuid import uuid4

import pytest
from django.conf import settings
from django.test import override_settings

from apps.core.services.api_response import ApiResponse
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.movie.tests.integration.api.suggestion_stand_ins import SearchPages


@pytest.fixture
def isolated_cache() -> Iterator[None]:
    """give the test a cache key prefix of its own"""
    config = deepcopy(settings.CACHES)
    config["default"]["KEY_PREFIX"] = uuid4().hex
    with override_settings(CACHES=config):
        yield


@pytest.fixture
def tmdb(monkeypatch: pytest.MonkeyPatch) -> SearchPages:
    """answer the TMDB client's search and credits reads from stand-in pages"""
    search = SearchPages()
    search.add()

    def respond(
        _client: TMDBApiClient, query: str, page: int = 1, **params: object
    ) -> ApiResponse:
        search.requests.append((query, page, params))
        return search.pages[page]

    def respond_to_credits(_client: TMDBApiClient, endpoint: str) -> ApiResponse:
        return search.credits.get(endpoint)

    monkeypatch.setattr(TMDBApiClient, "search_movies", respond)
    monkeypatch.setattr(TMDBApiClient, "get", respond_to_credits)
    return search
