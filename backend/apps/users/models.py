"""the project's user model, set as `AUTH_USER_MODEL`"""

from __future__ import annotations

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models.functions import Lower


class User(AbstractUser):
    """a CineXplorer account: Django's standard user, owned by this project.

    `date_joined` records when the account was created.
    """

    updated_at = models.DateTimeField(auto_now=True)
    # the database's own default lets a version of the site from before this field add accounts
    is_demo = models.BooleanField(default=False, db_default=False)

    class Meta:
        constraints = [
            # allauth matches addresses ignoring case, so two accounts can't share one in
            # any case. accounts without an address are exempt.
            models.UniqueConstraint(
                Lower("email"),
                condition=~models.Q(email=""),
                name="users_user_email_unique_ignoring_case",
            ),
            # demos are deleted for good without being asked, so an account that someone can
            # reach by its address must never be one
            models.CheckConstraint(
                condition=models.Q(is_demo=False) | models.Q(email=""),
                name="users_user_demo_has_no_email",
            ),
        ]
