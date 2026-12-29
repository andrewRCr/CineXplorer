"""browse keeps the catalogue's content setting when a caller supplies it"""

from io import BytesIO
from urllib.parse import parse_qs, urlsplit

import pytest
from django.test import Client, override_settings
from requests import PreparedRequest, Response
from requests.adapters import HTTPAdapter

from apps.movie.tests.tmdb_test_builders import create_paginated_tmdb_response, create_tmdb_movie


@pytest.mark.django_db
@override_settings(TMDB_READ_ACCESS_TOKEN="synthetic-read-token")
def test_browse_does_not_forward_an_explicit_include_adult_request(
    api_client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    movie = create_tmdb_movie(1_000_001, "Fixture film", "2023-01-01", 8.0)
    payload = create_paginated_tmdb_response([movie]).model_dump_json().encode()
    urls: list[str] = []

    def respond(_adapter: HTTPAdapter, request: PreparedRequest, **_kwargs: object) -> Response:
        assert request.url is not None
        urls.append(request.url)
        response = Response()
        response.status_code = 200
        response.headers["Content-Type"] = "application/json"
        response.encoding = "utf-8"
        response.raw = BytesIO(payload)
        response.url = request.url
        response.request = request
        return response

    monkeypatch.setattr(HTTPAdapter, "send", respond)
    response = api_client.get("/api/movies/browse", {"include_adult": "true"})

    assert response.status_code == 200, response.content
    assert [film["tmdb_id"] for film in response.json()["results"]] == [movie.id]
    [sent_url] = urls
    upstream = urlsplit(sent_url)
    assert upstream.path == "/3/discover/movie"
    assert [value.lower() for value in parse_qs(upstream.query)["include_adult"]] == ["false"]
