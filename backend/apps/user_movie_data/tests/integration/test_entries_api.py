"""entry routes expose private history with shared errors and record summaries"""

import json
from collections.abc import Iterator
from datetime import UTC, datetime
from unittest.mock import patch
from uuid import uuid4

import pytest
from django.core.serializers.json import DjangoJSONEncoder
from django.http import HttpResponse
from django.test import Client

from apps.core.models import Movie
from apps.core.tests.test_helpers import authenticate_client, create_user, get_csrf_token
from apps.movie.tests.mock_paths import TMDB_CLIENT_GET_MOVIE_DETAILS
from apps.movie.tests.tmdb_stub import TMDBStub
from apps.movie.tests.tmdb_test_builders import create_tmdb_movie_detail
from apps.user_movie_data.models import UserMovieChange, UserMovieData, UserMovieEntry
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User
from config.api import api

pytestmark = pytest.mark.django_db
URL = "/api/user-movie-data/550/entries"
BODY: dict[str, object] = {
    "watched_on": "2020-01-01",
    "rating": 7,
    "review": "Review",
    "liked": True,
    "time_zone": "UTC",
}


@pytest.fixture(autouse=True)
def tmdb() -> Iterator[TMDBStub]:
    stub = TMDBStub()
    stub.add_movie(create_tmdb_movie_detail(550, "Stored card", "2020-01-01", 8.0))
    with patch(TMDB_CLIENT_GET_MOVIE_DETAILS, side_effect=stub.get_movie_details):
        yield stub


@pytest.fixture
def signed_in() -> tuple[Client, User]:
    return sign_in(create_user())


def sign_in(user: User) -> tuple[Client, User]:
    client = Client()
    authenticate_client(client, user.username, "testpass123")
    client.defaults["HTTP_X_CSRFTOKEN"] = get_csrf_token(client)
    return client, user


def test_entry_create_returns_history_and_record(
    signed_in: tuple[Client, User], tmdb: TMDBStub
) -> None:
    client, user = signed_in
    response = client.post(URL, BODY, content_type="application/json")
    assert response.status_code == 201
    payload = response.json()
    assert set(payload) == {"entry", "record", "before"}
    assert payload["before"] == {
        "user_watched": False,
        "user_on_watchlist": False,
        "user_liked": False,
        "user_rating": None,
        "user_next_up": False,
        "user_favorite": False,
    }
    assert payload["entry"] == {
        "id": UserMovieEntry.objects.get().pk,
        "tmdb_id": 550,
        "watched_on": "2020-01-01",
        "rating": 7,
        "review": "Review",
        "rewatch": False,
    }
    assert payload["record"] == {
        "tmdb_id": 550,
        "user_watched": True,
        "user_on_watchlist": False,
        "user_liked": True,
        "user_next_up": False,
        "user_favorite": False,
        "user_rating": 7,
        "has_entries": True,
        "last_logged_on": "2020-01-01",
    }
    assert UserMovieData.objects.get().user == user
    assert tmdb.requested_endpoints == ["movie/550"]


def test_creating_twice_without_a_draft_id_logs_two_viewings(
    signed_in: tuple[Client, User],
) -> None:
    client, _ = signed_in
    first = client.post(URL, BODY, content_type="application/json")
    second = client.post(URL, BODY, content_type="application/json")
    assert first.status_code == second.status_code == 201
    assert first.json()["entry"]["id"] != second.json()["entry"]["id"]
    assert len(client.get(URL).json()["entries"]) == 2


def test_unchanged_draft_keeps_both_timestamps_and_a_later_rating(
    signed_in: tuple[Client, User],
) -> None:
    client, _ = signed_in
    draft = {**BODY, "draft_id": str(uuid4())}
    first = client.post(URL, draft, content_type="application/json")
    assert first.status_code == 201
    assert (
        client.patch(
            URL.removesuffix("/entries"), {"user_rating": 9}, content_type="application/json"
        ).status_code
        == 200
    )
    entry = UserMovieEntry.objects.get()
    record = UserMovieData.objects.get()
    changes = list(UserMovieChange.objects.order_by("pk").values())

    retry = client.post(URL, draft, content_type="application/json")

    assert retry.status_code == 201
    assert retry.json()["entry"] == first.json()["entry"]
    assert "draft_id" not in retry.json()["entry"]
    assert client.get(URL).json()["entries"] == [first.json()["entry"]]
    assert retry.json()["record"]["user_rating"] == retry.json()["before"]["user_rating"] == 9
    assert retry.json()["before"]["user_watched"] is True
    assert UserMovieEntry.objects.get().updated_at == entry.updated_at
    assert UserMovieData.objects.get().updated_at == record.updated_at
    assert list(UserMovieChange.objects.order_by("pk").values()) == changes


@pytest.mark.parametrize(("new_rating", "expected_rating"), [(7, 9), (8, 8)])
def test_changed_draft_updates_its_entry_using_edit_rating_and_watchlist_rules(
    signed_in: tuple[Client, User], new_rating: int, expected_rating: int
) -> None:
    client, _ = signed_in
    record_url = URL.removesuffix("/entries")
    draft = {**BODY, "draft_id": str(uuid4())}
    first = client.post(URL, draft, content_type="application/json")
    assert first.status_code == 201
    assert (
        client.patch(
            record_url,
            {"user_rating": 9, "user_on_watchlist": True},
            content_type="application/json",
        ).status_code
        == 200
    )

    retry = client.post(
        URL,
        {
            **draft,
            "watched_on": datetime.now(UTC).date().isoformat(),
            "rating": new_rating,
            "review": "Corrected",
            "rewatch": True,
            "liked": False,
        },
        content_type="application/json",
    )

    assert retry.status_code == 201
    result = retry.json()
    assert result["entry"]["id"] == first.json()["entry"]["id"]
    assert result["entry"]["review"] == "Corrected"
    assert result["entry"]["rewatch"] is True
    assert result["entry"]["rating"] == new_rating
    assert result["record"]["user_rating"] == expected_rating
    assert result["record"]["user_liked"] is False
    assert result["record"]["user_watched"] is True
    assert result["record"]["user_on_watchlist"] is True
    assert result["before"]["user_rating"] == 9
    assert result["before"]["user_liked"] is True
    assert result["before"]["user_on_watchlist"] is True
    assert client.get(URL).json()["entries"] == [result["entry"]]


@pytest.mark.parametrize("other", ["user", "film"])
def test_draft_id_is_only_unique_within_one_record(
    signed_in: tuple[Client, User], other: str
) -> None:
    client, _ = signed_in
    draft = {**BODY, "draft_id": str(uuid4())}
    first = client.post(URL, draft, content_type="application/json")
    assert first.status_code == 201
    other_client = client
    other_url = URL
    if other == "user":
        other_client, _ = sign_in(create_user(username="other"))
    else:
        create_movie(551)
        other_url = "/api/user-movie-data/551/entries"
    second = other_client.post(
        other_url, {**draft, "review": "Another viewing"}, content_type="application/json"
    )
    assert second.status_code == 201
    assert second.json()["entry"]["id"] != first.json()["entry"]["id"]
    assert client.get(URL).json()["entries"] == [first.json()["entry"]]
    assert other_client.get(other_url).json()["entries"] == [second.json()["entry"]]


def test_deleting_a_retried_log_leaves_the_first_saves_marks(
    signed_in: tuple[Client, User],
) -> None:
    client, _ = signed_in
    draft = {**BODY, "draft_id": str(uuid4())}
    first = client.post(URL, draft, content_type="application/json")
    assert first.status_code == 201
    retry = client.post(URL, draft, content_type="application/json")
    assert retry.status_code == 201
    result = retry.json()
    removed = client.delete(f"{URL}/{result['entry']['id']}")
    assert removed.status_code == 200
    assert client.get(URL).json()["entries"] == []
    marks = {field: first.json()["record"][field] for field in result["before"]}
    assert result["before"] == marks
    assert {field: removed.json()["record"][field] for field in marks} == marks


@pytest.mark.parametrize(
    ("watched_on", "already_watched"),
    [("2020-01-02", True), (None, False)],
    ids=["dated", "first-undated"],
)
def test_creating_an_entry_leaves_next_up_when_it_removes_the_watchlist_flag(
    signed_in: tuple[Client, User], watched_on: str | None, already_watched: bool
) -> None:
    client, user = signed_in
    target = create_user_movie_data(
        user,
        user_watched=already_watched,
        user_next_up=True,
        next_up_rank=8,
        watchlist_added_at=datetime(2020, 1, 1, tzinfo=UTC),
    )
    create_user_movie_data(user, create_movie(601), user_next_up=True, next_up_rank=3)

    response = client.post(
        URL, {**BODY, "watched_on": watched_on}, content_type="application/json"
    )

    assert response.status_code == 201
    assert response.json()["before"] == {
        "user_watched": already_watched,
        "user_on_watchlist": True,
        "user_liked": False,
        "user_rating": None,
        "user_next_up": True,
        "user_favorite": False,
    }
    state = response.json()["record"]
    assert state["user_watched"] is True
    assert state["user_on_watchlist"] is False
    assert state["user_next_up"] is False
    target.refresh_from_db()
    assert target.next_up_rank == 2


@pytest.mark.parametrize("method", ["post", "patch"], ids=["create", "edit"])
def test_writing_an_entry_with_liked_false_leaves_favorites(
    signed_in: tuple[Client, User], method: str
) -> None:
    client, user = signed_in
    target = create_user_movie_data(user, user_favorite=True, favorite_rank=8)
    create_user_movie_data(user, create_movie(601), user_favorite=True, favorite_rank=3)
    if method == "patch":
        created = client.post(URL, BODY, content_type="application/json")
        assert created.status_code == 201
        url = f"{URL}/{created.json()['entry']['id']}"
    else:
        url = URL

    response = getattr(client, method)(
        url, {**BODY, "liked": False}, content_type="application/json"
    )

    assert response.status_code == (200 if method == "patch" else 201)
    state = response.json()["record"]
    assert state["user_liked"] is False
    assert state["user_favorite"] is False
    target.refresh_from_db()
    assert target.favorite_rank == 2


WITHOUT_LIKED = {key: value for key, value in BODY.items() if key != "liked"}


@pytest.mark.parametrize("liked", [True, False])
def test_creating_an_entry_without_liked_leaves_the_films_like(
    signed_in: tuple[Client, User], liked: bool
) -> None:
    client, user = signed_in
    create_user_movie_data(user, user_watched=True, user_liked=liked)

    response = client.post(URL, WITHOUT_LIKED, content_type="application/json")

    assert response.status_code == 201
    assert response.json()["record"]["user_liked"] is liked
    assert UserMovieData.objects.get().user_liked is liked


@pytest.mark.parametrize("liked", [True, False])
def test_editing_an_entry_without_liked_leaves_a_like_changed_elsewhere(
    signed_in: tuple[Client, User], liked: bool
) -> None:
    client, _ = signed_in
    created = client.post(URL, {**BODY, "liked": not liked}, content_type="application/json")
    assert created.status_code == 201
    assert (
        client.patch(
            URL.removesuffix("/entries"), {"user_liked": liked}, content_type="application/json"
        ).status_code
        == 200
    )

    response = client.patch(
        f"{URL}/{created.json()['entry']['id']}",
        {**WITHOUT_LIKED, "review": "Edited"},
        content_type="application/json",
    )

    assert response.status_code == 200
    assert response.json()["entry"]["review"] == "Edited"
    assert response.json()["record"]["user_liked"] is liked
    assert UserMovieData.objects.get().user_liked is liked


def test_unchanged_draft_without_liked_keeps_a_like_changed_elsewhere(
    signed_in: tuple[Client, User],
) -> None:
    client, _ = signed_in
    draft = {**WITHOUT_LIKED, "draft_id": str(uuid4())}
    first = client.post(URL, draft, content_type="application/json")
    assert first.status_code == 201
    assert first.json()["record"]["user_liked"] is False
    assert (
        client.patch(
            URL.removesuffix("/entries"), {"user_liked": True}, content_type="application/json"
        ).status_code
        == 200
    )
    entry = UserMovieEntry.objects.get()
    record = UserMovieData.objects.get()
    changes = list(UserMovieChange.objects.order_by("pk").values())

    retry = client.post(URL, draft, content_type="application/json")

    assert retry.status_code == 201
    assert retry.json()["entry"] == first.json()["entry"]
    assert retry.json()["record"]["user_liked"] is True
    assert UserMovieEntry.objects.get().updated_at == entry.updated_at
    assert UserMovieData.objects.get().updated_at == record.updated_at
    assert list(UserMovieChange.objects.order_by("pk").values()) == changes


def test_editing_an_entry_with_a_null_like_is_422(signed_in: tuple[Client, User]) -> None:
    client, _ = signed_in
    entry_id = client.post(URL, BODY, content_type="application/json").json()["entry"]["id"]
    before = UserMovieData.objects.values().get()

    response = client.patch(
        f"{URL}/{entry_id}", {**BODY, "liked": None}, content_type="application/json"
    )

    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)
    assert UserMovieData.objects.values().get() == before


@pytest.mark.parametrize(
    "fields",
    [
        {"watched_on": None, "review": None},
        {"watched_on": None, "rewatch": True},
        {"watched_on": "2999-01-01"},
    ],
)
def test_create_invalid_semantics_precede_tmdb(
    signed_in: tuple[Client, User], tmdb: TMDBStub, fields: dict[str, object]
) -> None:
    client, _ = signed_in
    response = client.post(URL, {**BODY, **fields}, content_type="application/json")
    assert response.status_code == 400
    assert set(response.json()) == {"detail"}
    assert tmdb.requested_ids == []
    assert not Movie.objects.exists()
    assert not UserMovieData.objects.exists()
    assert not UserMovieEntry.objects.exists()


@pytest.mark.parametrize(
    "fields",
    [
        {"rating": 11},
        {"review": "bad\x00review"},
        {"time_zone": "Mars/Base"},
        {"liked": None},
        pytest.param({"draft_id": "not-a-uuid"}, id="malformed-draft"),
    ],
)
def test_create_invalid_shape_is_422(
    signed_in: tuple[Client, User], fields: dict[str, object]
) -> None:
    client, _ = signed_in
    response = client.post(URL, {**BODY, **fields}, content_type="application/json")
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)
    assert not UserMovieEntry.objects.exists()


@pytest.mark.parametrize(
    ("status", "timeout", "expected"),
    [(400, False, 400), (404, False, 404), (500, False, 502), (429, False, 503), (504, True, 504)],
)
def test_create_upstream_errors(
    signed_in: tuple[Client, User], tmdb: TMDBStub, status: int, timeout: bool, expected: int
) -> None:
    client, _ = signed_in
    tmdb.add_error(550, status, timeout=timeout)
    response = client.post(URL, BODY, content_type="application/json")
    assert response.status_code == expected
    assert set(response.json()) == {"detail"}
    assert not UserMovieEntry.objects.exists()
    assert not UserMovieData.objects.exists()
    assert not Movie.objects.exists()


def test_create_requires_authentication() -> None:
    response = Client().post(URL, BODY, content_type="application/json")
    assert response.status_code == 401
    assert response.json() == {"detail": "Unauthorized"}


@pytest.mark.parametrize("tmdb_id", ["0", "-1", "bad"])
def test_create_validates_movie_id(signed_in: tuple[Client, User], tmdb_id: str) -> None:
    client, _ = signed_in
    assert (
        client.post(
            f"/api/user-movie-data/{tmdb_id}/entries", BODY, content_type="application/json"
        ).status_code
        == 422
    )


def test_create_preserves_another_users_record(signed_in: tuple[Client, User]) -> None:
    client, user = signed_in
    other = create_user_movie_data(create_user(username="other"), user_watched=True, user_rating=9)
    response = client.post(URL, BODY, content_type="application/json")
    assert response.status_code == 201
    other.refresh_from_db()
    assert other.user_rating == 9
    assert UserMovieEntry.objects.get().record.user == user


def test_openapi_entry_create_contract() -> None:
    schema = json.loads(json.dumps(api.get_openapi_schema(), cls=DjangoJSONEncoder))
    path = next(
        value
        for key, value in schema["paths"].items()
        if key.endswith("/user-movie-data/{tmdb_id}/entries")
    )
    responses = path["post"]["responses"]
    assert {int(status) for status in responses} == {
        201,
        400,
        401,
        403,
        404,
        422,
        429,
        502,
        503,
        504,
    }
    for status, response in responses.items():
        if int(status) >= 400:
            assert (
                response["content"]["application/json"]["schema"]["$ref"]
                == "#/components/schemas/ErrorResponseSchema"
            )


def test_edit_and_delete_return_entry_and_updated_record(signed_in: tuple[Client, User]) -> None:
    client, _ = signed_in
    created = client.post(URL, {**BODY, "rewatch": True}, content_type="application/json").json()
    entry_id = created["entry"]["id"]
    response = client.patch(
        f"{URL}/{entry_id}",
        {
            "watched_on": None,
            "rating": None,
            "review": "Only review",
            "liked": False,
            "time_zone": "America/Chicago",
        },
        content_type="application/json",
    )
    assert response.status_code == 200
    edited = response.json()
    assert edited["entry"] == {
        "id": entry_id,
        "tmdb_id": 550,
        "watched_on": None,
        "rating": None,
        "review": "Only review",
        "rewatch": False,
    }
    assert edited["record"]["user_rating"] == 7
    assert edited["record"]["last_logged_on"] is None
    assert not edited["record"]["user_liked"]
    assert edited["record"]["user_next_up"] is False
    assert edited["record"]["user_favorite"] is False
    assert edited["record"]["has_entries"]
    deleted = client.delete(f"{URL}/{entry_id}")
    assert deleted.status_code == 200
    assert set(edited) == {"entry", "record", "before"}
    assert deleted.json() == {
        "entry": edited["entry"],
        "record": {**edited["record"], "has_entries": False},
    }
    assert client.delete(f"{URL}/{entry_id}").status_code == 404
    assert not UserMovieEntry.objects.exists()


def test_edit_returns_film_state_from_immediately_before_the_write(
    signed_in: tuple[Client, User],
) -> None:
    client, _ = signed_in
    created = client.post(URL, BODY, content_type="application/json")
    assert created.status_code == 201
    entry_id = created.json()["entry"]["id"]
    marked = client.patch(
        URL.removesuffix("/entries"),
        {"user_favorite": True},
        content_type="application/json",
    )
    assert marked.status_code == 200

    response = client.patch(
        f"{URL}/{entry_id}", {**BODY, "liked": False}, content_type="application/json"
    )

    assert response.status_code == 200
    edited = response.json()
    assert edited["before"] == {
        "user_watched": True,
        "user_on_watchlist": False,
        "user_liked": True,
        "user_rating": 7,
        "user_next_up": False,
        "user_favorite": True,
    }
    assert edited["record"]["user_liked"] is False
    assert edited["record"]["user_favorite"] is False


@pytest.mark.parametrize("method", ["patch", "delete"])
@pytest.mark.parametrize("target", ["other-user", "other-film", "missing"])
def test_entry_writes_hide_unowned_entries(
    signed_in: tuple[Client, User], method: str, target: str
) -> None:
    from datetime import date

    client, user = signed_in
    owner = create_user(username="other") if target == "other-user" else user
    record = create_user_movie_data(owner, user_watched=True)
    entry = UserMovieEntry.objects.create(
        record=record, review="Private", made_on=date(2020, 1, 1)
    )
    film_id = 551 if target == "other-film" else 550
    entry_id = entry.pk + 100 if target == "missing" else entry.pk
    response = getattr(client, method)(
        f"/api/user-movie-data/{film_id}/entries/{entry_id}", BODY, content_type="application/json"
    )
    assert response.status_code == 404
    assert set(response.json()) == {"detail"}
    entry.refresh_from_db()
    assert entry.review == "Private"


@pytest.mark.parametrize("method", ["patch", "delete"])
def test_entry_writes_require_authentication(method: str) -> None:
    response = getattr(Client(), method)(f"{URL}/1", BODY, content_type="application/json")
    assert response.status_code == 401
    assert response.json() == {"detail": "Unauthorized"}


@pytest.mark.parametrize("method", ["patch", "delete"])
@pytest.mark.parametrize("entry_id", ["0", "-1", "bad"])
def test_entry_writes_validate_id(
    signed_in: tuple[Client, User], method: str, entry_id: str
) -> None:
    client, _ = signed_in
    assert (
        getattr(client, method)(
            f"{URL}/{entry_id}", BODY, content_type="application/json"
        ).status_code
        == 422
    )


NO_CONTENT = "Provide a viewing date or a review"
UNDATED_REWATCH = "A rewatch requires a viewing date"


@pytest.mark.parametrize(
    ("stored", "changes", "message"),
    [
        ({}, {"watched_on": None, "review": None}, NO_CONTENT),
        ({"review": None}, {"watched_on": None}, NO_CONTENT),
        ({"watched_on": None}, {"review": " "}, NO_CONTENT),
        ({}, {"watched_on": None, "rewatch": True}, UNDATED_REWATCH),
        ({"watched_on": None}, {"rewatch": True}, UNDATED_REWATCH),
        ({}, {"watched_on": "2999-01-01"}, "A viewing date cannot be in the future"),
        ({}, {}, "Provide at least one entry field"),
    ],
)
def test_edit_invalid_semantics_change_nothing(
    signed_in: tuple[Client, User],
    stored: dict[str, object],
    changes: dict[str, object],
    message: str,
) -> None:
    client, _ = signed_in
    entry_id = create_entry(client, **stored)
    before = stored_rows()
    response = edit_entry(client, entry_id, **changes)
    assert response.status_code == 400
    assert response.json() == {"detail": message}
    assert stored_rows() == before


def create_entry(client: Client, **fields: object) -> int:
    created = client.post(URL, {**BODY, **fields}, content_type="application/json")
    assert created.status_code == 201
    return created.json()["entry"]["id"]


def edit_entry(client: Client, entry_id: int, **fields: object) -> HttpResponse:
    return client.patch(
        f"{URL}/{entry_id}", {"time_zone": "UTC", **fields}, content_type="application/json"
    )


def stored_rows() -> list[dict[str, object]]:
    return [
        *UserMovieEntry.objects.values(),
        *UserMovieData.objects.values(),
        *UserMovieChange.objects.values(),
    ]


@pytest.mark.parametrize(
    "change",
    [
        {"watched_on": "2020-03-03"},
        {"rating": 3},
        {"review": "Edited"},
        {"rewatch": False},
        {"watched_on": None, "rewatch": False},
        {"rating": None},
        {"review": None},
    ],
)
def test_an_edit_changes_only_the_fields_it_sends(
    signed_in: tuple[Client, User], change: dict[str, object]
) -> None:
    client, _ = signed_in
    entry_id = create_entry(client, rewatch=True)
    elsewhere = {"watched_on": "2020-02-02", "rating": 9, "review": "Elsewhere", "rewatch": True}
    assert edit_entry(client, entry_id, **elsewhere).status_code == 200

    response = edit_entry(client, entry_id, **change)

    assert response.status_code == 200
    assert response.json()["entry"] == {
        "id": entry_id,
        "tmdb_id": 550,
        **elsewhere,
        **change,
    }
    assert client.get(URL).json()["entries"] == [response.json()["entry"]]


def test_taking_the_date_off_clears_a_stored_rewatch(signed_in: tuple[Client, User]) -> None:
    client, _ = signed_in
    entry_id = create_entry(client, rewatch=True)

    response = edit_entry(client, entry_id, watched_on=None)

    assert response.status_code == 200
    assert response.json()["entry"]["watched_on"] is None
    assert response.json()["entry"]["rewatch"] is False


@pytest.mark.parametrize(
    "fields",
    [
        {"rewatch": None},
        {"rating": 11},
        {"review": "New", "review_was": "bad\x00review"},
        {"review": "New", "review_was": "x" * 10001},
        {"rating": 3, "review_was": "Review"},
        {"rating": 3, "time_zone": None},
    ],
)
def test_edit_invalid_shape_is_422(
    signed_in: tuple[Client, User], fields: dict[str, object]
) -> None:
    client, _ = signed_in
    entry_id = create_entry(client)
    before = stored_rows()
    response = edit_entry(client, entry_id, **fields)
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)
    assert stored_rows() == before


@pytest.mark.parametrize(
    ("stored", "review", "review_was"),
    [
        ("Elsewhere", "Mine", "Opened with"),
        ("Elsewhere", "Mine", None),
        ("Elsewhere", None, "Opened with"),
        (None, "Mine", "Opened with"),
    ],
)
def test_an_edit_of_a_review_changed_elsewhere_changes_nothing(
    signed_in: tuple[Client, User],
    stored: str | None,
    review: str | None,
    review_was: str | None,
) -> None:
    client, _ = signed_in
    entry_id = create_entry(client, review=stored)
    before = stored_rows()

    refused = edit_entry(
        client, entry_id, review=review, review_was=review_was, rating=2, liked=False
    )

    assert refused.status_code == 409
    assert refused.json() == {"detail": "This review was changed elsewhere."}
    assert stored_rows() == before
    replaced = edit_entry(client, entry_id, review=review, rating=2, liked=False)
    assert replaced.status_code == 200
    assert replaced.json()["entry"]["review"] == review


@pytest.mark.parametrize(
    ("stored", "review", "review_was"),
    [
        ("Opened with", "Mine", "Opened with"),
        ("Mine", "Mine", "Opened with"),
        (None, "Mine", None),
        (None, "Mine", " \n"),
        (None, " ", "Opened with"),
    ],
)
def test_an_edit_saves_over_the_review_it_started_from_or_its_own(
    signed_in: tuple[Client, User],
    stored: str | None,
    review: str,
    review_was: str | None,
) -> None:
    client, _ = signed_in
    entry_id = create_entry(client, review=stored)

    response = edit_entry(client, entry_id, review=review, review_was=review_was, rating=2)

    assert response.status_code == 200
    assert response.json()["entry"]["review"] == (review.strip() or None)
    assert response.json()["entry"]["rating"] == 2


def test_record_delete_removes_entries(signed_in: tuple[Client, User]) -> None:
    client, _ = signed_in
    assert client.post(URL, BODY, content_type="application/json").status_code == 201
    assert client.delete("/api/user-movie-data/550").status_code == 204
    assert not UserMovieEntry.objects.exists()
    assert not UserMovieData.objects.exists()
    assert Movie.objects.filter(pk=550).exists()


def test_openapi_entry_edit_and_delete_contract() -> None:
    schema = json.loads(json.dumps(api.get_openapi_schema(), cls=DjangoJSONEncoder))
    path = next(
        value
        for key, value in schema["paths"].items()
        if key.endswith("/user-movie-data/{tmdb_id}/entries/{entry_id}")
    )
    assert set(path) == {"patch", "delete"}
    body = schema["components"]["schemas"]["UserMovieEntryEditSchema"]
    assert body["required"] == ["time_zone"]
    for flag in ("rewatch", "liked"):
        assert body["properties"][flag] == {"title": flag.capitalize(), "type": "boolean"}
    for method, statuses in [
        ("patch", {200, 400, 401, 403, 404, 409, 422, 429}),
        ("delete", {200, 401, 403, 404, 422}),
    ]:
        responses = path[method]["responses"]
        assert {int(status) for status in responses} == statuses
        for status, response in responses.items():
            if int(status) >= 400:
                assert (
                    response["content"]["application/json"]["schema"]["$ref"]
                    == "#/components/schemas/ErrorResponseSchema"
                )


def test_film_entries_default_without_card_lookup(
    signed_in: tuple[Client, User], tmdb: TMDBStub
) -> None:
    client, _ = signed_in
    response = client.get(URL)
    assert response.status_code == 200
    assert response.json() == {
        "record": {
            "tmdb_id": 550,
            "user_watched": False,
            "user_on_watchlist": False,
            "user_liked": False,
            "user_next_up": False,
            "user_favorite": False,
            "user_rating": None,
            "has_entries": False,
            "last_logged_on": None,
        },
        "entries": [],
    }
    assert not Movie.objects.exists()
    assert tmdb.requested_ids == []


def test_film_entries_order_and_summary(signed_in: tuple[Client, User], tmdb: TMDBStub) -> None:
    from datetime import date

    from django.utils import timezone

    client, user = signed_in
    record = create_user_movie_data(user, user_next_up=True, user_favorite=True)
    dated = UserMovieEntry.objects.create(
        record=record, watched_on=date(2020, 1, 2), rating=7, made_on=date(2020, 1, 1)
    )
    old = UserMovieEntry.objects.create(
        record=record, watched_on=date(2020, 1, 1), made_on=date(2020, 1, 1)
    )
    undated = UserMovieEntry.objects.create(
        record=record, review="Undated", made_on=date(2020, 1, 3)
    )
    tie = UserMovieEntry.objects.create(
        record=record, watched_on=date(2020, 1, 3), rewatch=True, made_on=date(2020, 1, 1)
    )
    UserMovieEntry.objects.filter(pk__in=[undated.pk, tie.pk]).update(created_at=timezone.now())
    response = client.get(URL)
    assert response.status_code == 200
    payload = response.json()
    assert [entry["id"] for entry in payload["entries"]] == [tie.pk, undated.pk, dated.pk, old.pk]
    assert payload["entries"][1]["review"] == "Undated"
    assert payload["record"]["user_next_up"] is True
    assert payload["record"]["user_favorite"] is True
    assert payload["record"]["has_entries"] is True
    assert payload["record"]["last_logged_on"] == "2020-01-03"
    assert tmdb.requested_ids == []


def test_film_entries_are_private(signed_in: tuple[Client, User]) -> None:
    from datetime import date

    client, _ = signed_in
    other = create_user_movie_data(create_user(username="other"), user_watched=True, user_rating=9)
    UserMovieEntry.objects.create(record=other, review="Private", made_on=date(2020, 1, 1))
    response = client.get(URL)
    assert response.status_code == 200
    assert response.json()["entries"] == []
    assert response.json()["record"]["user_rating"] is None
    assert not response.json()["record"]["has_entries"]


def test_film_entry_read_authentication_and_validation(signed_in: tuple[Client, User]) -> None:
    client, _ = signed_in
    assert Client().get(URL).status_code == 401
    for movie_id in ["0", "-1", "bad"]:
        assert client.get(f"/api/user-movie-data/{movie_id}/entries").status_code == 422


def test_film_entry_read_query_count_is_fixed(signed_in: tuple[Client, User]) -> None:
    from datetime import date

    from django.db import connection
    from django.test.utils import CaptureQueriesContext

    client, user = signed_in
    record = create_user_movie_data(user, user_watched=True)
    UserMovieEntry.objects.create(record=record, review="First", made_on=date(2020, 1, 1))
    with CaptureQueriesContext(connection) as small:
        first = client.get(URL)
    for number in range(30):
        UserMovieEntry.objects.create(
            record=record, review=f"Review {number}", made_on=date(2020, 1, 1)
        )
    with CaptureQueriesContext(connection) as large:
        second = client.get(URL)
    assert len(first.json()["entries"]) == 1
    assert len(second.json()["entries"]) == 31
    assert len(small) == len(large)


def test_openapi_film_entries_read_contract() -> None:
    schema = json.loads(json.dumps(api.get_openapi_schema(), cls=DjangoJSONEncoder))
    path = next(
        value
        for key, value in schema["paths"].items()
        if key.endswith("/user-movie-data/{tmdb_id}/entries")
    )
    assert {int(status) for status in path["get"]["responses"]} == {200, 401, 422}


def test_tracking_journey_retains_each_viewing(
    signed_in: tuple[Client, User], tmdb: TMDBStub
) -> None:
    from django.utils import timezone

    client, _ = signed_in
    today = timezone.now().date().isoformat()
    record_url = "/api/user-movie-data/550"
    assert (
        client.patch(
            record_url, {"user_on_watchlist": True}, content_type="application/json"
        ).status_code
        == 201
    )
    first = client.post(
        URL,
        {**BODY, "watched_on": today, "review": "First viewing"},
        content_type="application/json",
    )
    assert first.status_code == 201
    first_data = first.json()
    expected = {
        "tmdb_id": 550,
        "user_watched": True,
        "user_on_watchlist": False,
        "user_liked": True,
        "user_next_up": False,
        "user_favorite": False,
        "user_rating": 7,
        "has_entries": True,
        "last_logged_on": today,
    }
    assert first_data["record"] == expected
    assert client.get(record_url).json() == expected
    for filters in [{"watched": True}, {"rated": True}, {}]:
        movies = client.get("/api/user-movie-data/movies", filters).json()["results"]
        assert [movie["tmdb_id"] for movie in movies] == [550]
        assert movies[0]["user_movie_data"] == expected
    assert client.get("/api/user-movie-data/movies", {"watchlist": True}).json()["results"] == []
    assert (
        client.get("/api/user-movie-data/entries").json()["results"][0]["id"]
        == first_data["entry"]["id"]
    )
    assert (
        client.patch(
            record_url, {"user_on_watchlist": True}, content_type="application/json"
        ).status_code
        == 200
    )
    second = client.post(
        URL,
        {**BODY, "watched_on": today, "rating": 9, "review": "Second viewing", "rewatch": True},
        content_type="application/json",
    )
    assert second.status_code == 201
    second_data = second.json()
    assert second_data["record"] == {**expected, "user_rating": 9}
    assert client.get("/api/user-movie-data/movies", {"watchlist": True}).json()["results"] == []
    for entries in [
        client.get(URL).json()["entries"],
        client.get("/api/user-movie-data/entries").json()["results"],
    ]:
        assert [entry["id"] for entry in entries] == [
            second_data["entry"]["id"],
            first_data["entry"]["id"],
        ]
        assert [entry["rating"] for entry in entries] == [9, 7]
        assert [entry["review"] for entry in entries] == ["Second viewing", "First viewing"]
    assert tmdb.requested_endpoints == ["movie/550"]
