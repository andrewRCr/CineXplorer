"""shared steps for the demo's tests"""

from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager
from datetime import date

from django.db import connection
from django.db.models import Model
from django.http import HttpResponse
from django.test import Client

from apps.core.models import Movie
from apps.core.tests.test_helpers import get_csrf_token, json_post
from apps.demo.tests.expected_sample import EVERY_FILM

DEMO_URL = "/api/demo/"


def store_cards(*missing: int) -> None:
    """store a card for each of the sample's films but those given"""
    assert len(set(EVERY_FILM)) == 36
    Movie.objects.bulk_create(
        Movie(tmdb_id=film, title=f"Film {film}", release_date=date(2000, 1, 1))
        for film in EVERY_FILM
        if film not in missing
    )


def start_demo(client: Client, **extra: str) -> HttpResponse:
    return json_post(
        client,
        DEMO_URL,
        {"time_zone": "America/Chicago"},
        HTTP_X_CSRFTOKEN=get_csrf_token(client),
        **extra,
    )


@contextmanager
def refusing_rows(model: type[Model], condition: str = "FALSE") -> Generator[None]:
    """make the real database refuse a model's new rows, or those that fail a condition"""
    table = connection.ops.quote_name(model._meta.db_table)
    with connection.cursor() as cursor:
        # a table with deferred checks waiting can't be altered
        cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")
        cursor.execute("SET CONSTRAINTS ALL DEFERRED")
        cursor.execute(
            f"ALTER TABLE {table} ADD CONSTRAINT refuse_rows CHECK ({condition}) NOT VALID"
        )
    yield
    with connection.cursor() as cursor:
        cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")
        cursor.execute("SET CONSTRAINTS ALL DEFERRED")
        cursor.execute(f"ALTER TABLE {table} DROP CONSTRAINT refuse_rows")
