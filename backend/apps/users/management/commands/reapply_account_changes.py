"""delete and verify again the accounts that a restored backup brought back as they were"""

from __future__ import annotations

import sys
from argparse import ArgumentParser
from datetime import UTC
from typing import cast

from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError

from apps.user_movie_data.models import UserMovieData
from apps.users.models import User
from apps.users.restored_accounts import (
    AccountChanges,
    UntrustedCopyError,
    changes_since_backup,
    read_newer_copy,
)


class Command(BaseCommand):
    help = (
        "After restoring a backup, delete the accounts that were deleted after it was made, and "
        "mark verified the addresses that were verified after it was made. It finds them in a "
        "newer copy of the database, whose lists are piped to it as the deploy guide shows. It "
        "only prints what it would do until it is run with --apply."
    )

    def add_arguments(self, parser: ArgumentParser) -> None:
        parser.add_argument("--apply", action="store_true", help="Make the changes.")
        parser.add_argument(
            "--keep",
            type=int,
            action="append",
            default=[],
            metavar="ID",
            help="Leave out an account that wasn't deleted on purpose. Can be repeated.",
        )

    def handle(self, *args: object, **options: object) -> None:
        try:
            changes = changes_since_backup(read_newer_copy(sys.stdin))
        except UntrustedCopyError as error:
            raise CommandError(f"{error}. Nothing was changed.") from None
        changes = _without(changes, cast("list[int]", options["keep"]))

        self.stdout.write(f"Accounts to delete: {len(changes.to_delete)}")
        for account in changes.to_delete:
            self.stdout.write(f"  {_described(account)}")
        self.stdout.write(f"Addresses to mark verified: {len(changes.to_verify)}")
        for address in changes.to_verify:
            self.stdout.write(f"  the address of ID {address.user_id}")

        if not options["apply"]:
            self.stdout.write("Nothing has been changed. To make these changes, add --apply.")
            return
        try:
            changes.apply()
        except DatabaseError as error:
            # the error's own text can quote an address
            raise CommandError(f"{type(error).__name__}. Nothing was changed.") from None
        self.stdout.write(f"Accounts deleted: {len(changes.to_delete)}")
        self.stdout.write(f"Addresses marked verified: {len(changes.to_verify)}")


def _without(changes: AccountChanges, kept: list[int]) -> AccountChanges:
    """leave these accounts out, each of which must be one that would be deleted"""
    for pk in kept:
        if all(account.pk != pk for account in changes.to_delete):
            raise CommandError(
                f"--keep {pk}: it isn't an account that would be deleted. Nothing was changed."
            )
    return AccountChanges(
        to_delete=[account for account in changes.to_delete if account.pk not in kept],
        to_verify=changes.to_verify,
    )


def _described(account: User) -> str:
    joined = account.date_joined.astimezone(UTC).strftime("%Y-%m-%d %H:%M:%S UTC")
    films = UserMovieData.objects.filter(user=account).count()
    demo = ", a demo" if account.is_demo else ""
    return f"ID {account.pk}{demo}, joined {joined}, films saved: {films}"
