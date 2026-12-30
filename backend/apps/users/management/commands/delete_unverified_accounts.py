"""delete the accounts whose email address was never verified in time"""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.users.account_deletion import delete_each
from apps.users.unverified_accounts import deleted_at, is_still_unverified, never_verified


class Command(BaseCommand):
    help = (
        "Delete the accounts whose email address was never verified in the time they had. One "
        "that can't be deleted doesn't stop the others: the command fails once it has tried them "
        "all."
    )

    def handle(self, *args: object, **options: object) -> None:
        now = timezone.now()
        chosen = [
            account.pk for account in never_verified().order_by("pk") if deleted_at(account) <= now
        ]
        delete_each("Never-verified accounts", chosen, self.stdout, is_still_unverified)
