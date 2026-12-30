"""tests for the project's user model: its email rules and its demo flag"""

from __future__ import annotations

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError, connection

from apps.users.models import User


def test_user_model_is_the_projects() -> None:
    assert get_user_model() is User


@pytest.mark.django_db
def test_email_in_another_case_is_refused() -> None:
    User.objects.create_user(username="first", email="Person@Example.com")

    with pytest.raises(IntegrityError):
        User.objects.create_user(username="second", email="person@example.com")


@pytest.mark.django_db
def test_accounts_without_email_may_coexist() -> None:
    User.objects.create_user(username="first", email="")
    User.objects.create_user(username="second", email="")

    assert User.objects.filter(email="").count() == 2


@pytest.mark.django_db
def test_an_account_with_an_address_cannot_be_marked_a_demo() -> None:
    """a marked account is deleted for good without anyone being asked"""
    person = User.objects.create_user(username="person", email="person@example.com")

    with pytest.raises(IntegrityError, match="users_user_demo_has_no_email"):
        User.objects.filter(pk=person.pk).update(is_demo=True)


@pytest.mark.django_db
def test_an_account_is_no_demo_unless_marked() -> None:
    User.objects.create_user(username="demo-by-name")
    assert User.objects.values_list("is_demo", flat=True).get() is False


@pytest.mark.django_db
def test_an_insert_that_leaves_the_demo_flag_out_makes_an_ordinary_account() -> None:
    """a version of the site from before the flag can still make accounts"""
    with connection.cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO users_user (
                password, is_superuser, username, first_name, last_name, email,
                is_staff, is_active, date_joined, updated_at
            ) VALUES ('', false, 'earlier', '', '', '', false, true, now(), now())
            """
        )
    assert User.objects.values_list("is_demo", flat=True).get() is False
