"""delete the demo accounts whose time has passed"""

from __future__ import annotations

from argparse import ArgumentParser
from datetime import datetime
from typing import TYPE_CHECKING, cast

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.users.account_deletion import delete_each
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
        delete_each("Demos", chosen, self.stdout)


def _has_ended(demo: User, now: datetime) -> bool:
    ends_at = demo_ends_at(demo)
    return ends_at is not None and ends_at <= now
