"""a request is refused when its page shows someone other than the person signed in"""

from __future__ import annotations

import json
from http import HTTPStatus
from typing import TYPE_CHECKING, cast
from unittest.mock import patch

import pytest
from django.contrib.auth.base_user import AbstractBaseUser
from django.test import Client
from ninja_jwt.tokens import AccessToken

from apps.core.tests.test_helpers import create_user, get_csrf_token
from apps.movie.tests.mock_paths import TMDB_CLIENT_GET_MOVIE_DETAILS
from apps.movie.tests.test_helpers import create_mock_error_response
from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.tests.test_helpers import create_movie

if TYPE_CHECKING:
    from apps.users.models import User

pytestmark = pytest.mark.django_db
REFUSED = {"detail": "Signed in as someone else"}


def sign_in(user: User, how: str) -> tuple[Client, dict[str, str]]:
    """a browser signed in as the user, and the headers its requests carry for that"""
    client = Client()
    account = cast(AbstractBaseUser, user)
    if how == "session":
        client.force_login(account)
        return client, {}
    return client, {"authorization": f"Bearer {AccessToken.for_user(account)}"}


@pytest.mark.parametrize("how", ["token", "session"])
@pytest.mark.parametrize(
    ("shown", "accepted"),
    [("self", True), ("not said", True), ("someone else", False), ("not a number", False)],
)
def test_a_request_acts_only_for_the_person_its_page_shows(
    verified_user: User, how: str, shown: str, accepted: bool
) -> None:
    other = create_user(username="other", email="other@example.com")
    create_movie()
    client, headers = sign_in(verified_user, how)
    headers["x-csrftoken"] = get_csrf_token(client)
    names = {"self": str(verified_user.id), "someone else": str(other.id), "not a number": "x"}
    if shown in names:
        headers["x-shown-user"] = names[shown]

    read = client.get("/api/profile/", headers=headers)
    with patch(TMDB_CLIENT_GET_MOVIE_DETAILS, return_value=create_mock_error_response(503)):
        public_read = client.get("/api/movies/550", headers=headers)
    save = client.patch(
        "/api/user-movie-data/550",
        data=json.dumps({"user_on_watchlist": True}),
        content_type="application/json",
        headers=headers,
    )

    if accepted:
        assert read.json()["id"] == verified_user.id
        assert public_read.status_code != HTTPStatus.PRECONDITION_FAILED
        assert save.status_code == HTTPStatus.CREATED
        assert UserMovieData.objects.get().user_id == verified_user.id
    else:
        for response in (read, public_read, save):
            assert response.status_code == HTTPStatus.PRECONDITION_FAILED
            assert response.json() == REFUSED
        assert not UserMovieData.objects.exists()


def test_with_no_one_signed_in_a_named_person_changes_nothing(verified_user: User) -> None:
    headers = {"x-shown-user": str(verified_user.id)}
    assert Client().get("/api/profile/", headers=headers).status_code == HTTPStatus.UNAUTHORIZED


def test_a_provider_session_gives_the_page_the_id_the_server_compares(verified_user: User) -> None:
    client, _ = sign_in(verified_user, "session")
    session = client.get("/_allauth/browser/v1/auth/session").json()
    assert session["data"]["user"]["id"] == verified_user.id
