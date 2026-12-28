"""delete the demo accounts whose time has passed"""

from __future__ import annotations

from argparse import ArgumentParser
from datetime import datetime
from typing import TYPE_CHECKING, cast

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.services.user_movie_data_service import UserMovieDataService
from apps.users.demo_end import demo_ends_at
from apps.users.models import User

if TYPE_CHECKING:
    from django.db.models import QuerySet


class Command(BaseCommand):
    help = (
        "Delete the demo accounts whose time has passed, with everything in them. One that can't "
        "be deleted doesn't stop the others: the command fails once it has tried them all."
    )

    def add_arguments(self, parser: ArgumentParser) -> None:
        parser.add_argument(
            "--all", action="store_true", help="Delete every demo, whether or not its time is up"
        )

    def handle(self, *args: object, **options: object) -> None:
        now = timezone.now()
        demos = cast("QuerySet[User]", User.objects.filter(is_demo=True).order_by("pk"))
        chosen = [demo.pk for demo in demos if options["all"] or _has_ended(demo, now)]
        deleted = 0
        errors: list[str] = []
        for pk in chosen:
            try:
                deleted += _delete_demo(pk)
            except Exception as error:  # noqa: BLE001 - the other demos must still go
                # the error's own text can name the user, and a failed job's output is sent on
                errors.append(type(error).__name__)

        self.stdout.write(f"Demos deleted: {deleted}")
        if errors:
            types = ", ".join(sorted(set(errors)))
            raise CommandError(f"Demos not deleted: {len(errors)} ({types})")


def _has_ended(demo: User, now: datetime) -> bool:
    ends_at = demo_ends_at(demo)
    return ends_at is not None and ends_at <= now


def _delete_demo(pk: int) -> bool:
    """delete a demo and everything in it, unless something else already has"""
    with transaction.atomic():
        # the full lock, so that no save can add a film to the demo from here on
        demo = User.objects.select_for_update().filter(pk=pk).first()
        if demo is None:
            return False
        UserMovieDataService.delete_records(UserMovieData.objects.filter(user=demo))
        demo.delete()
    return True
