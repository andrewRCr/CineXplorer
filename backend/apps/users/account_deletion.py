"""delete accounts for good, as the nightly job does"""

from __future__ import annotations

from typing import TYPE_CHECKING, cast

from django.core.management.base import CommandError
from django.db import transaction

from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.services.user_movie_data_service import UserMovieDataService
from apps.users.models import User

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from django.core.management.base import OutputWrapper


def delete_account(pk: int, still_due: Callable[[User], bool] | None = None) -> bool:
    """delete an account and everything in it, unless something else already has.

    `still_due` is asked once the account is locked, and keeps it by answering no.
    """
    with transaction.atomic():
        # the full lock, so that no save can add a film to the account from here on
        account = cast("User | None", User.objects.select_for_update().filter(pk=pk).first())
        if account is None or (still_due is not None and not still_due(account)):
            return False
        UserMovieDataService.delete_records(UserMovieData.objects.filter(user=account))
        account.delete()
    return True


def delete_each(
    kind: str,
    chosen: Iterable[int],
    stdout: OutputWrapper,
    still_due: Callable[[User], bool] | None = None,
) -> None:
    """delete these accounts and print how many, for a command that the nightly job runs.

    Raises:
        CommandError: some couldn't be deleted. every other one has been tried by then, and the
            message has only their number and the errors' types.
    """
    deleted = 0
    errors: list[str] = []
    for pk in chosen:
        try:
            deleted += delete_account(pk, still_due)
        except Exception as error:  # noqa: BLE001 - the other accounts must still go
            # the error's own text can name the user, and a failed job's output is sent on
            errors.append(type(error).__name__)

    stdout.write(f"{kind} deleted: {deleted}")
    if errors:
        types = ", ".join(sorted(set(errors)))
        raise CommandError(f"{kind} not deleted: {len(errors)} ({types})")
