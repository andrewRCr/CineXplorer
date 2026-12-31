"""which accounts are deleted because their email address was never verified, and when"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, cast

from allauth.account.models import EmailAddress
from allauth.socialaccount.models import SocialAccount
from django.db.models import Exists, OuterRef

from apps.user_movie_data.models import UserMovieData
from apps.users.demo_end import first_nightly_run
from apps.users.models import User

if TYPE_CHECKING:
    from django.db.models import QuerySet

# the sign-up form's message, Sign in's note, the privacy policy and the terms all say this
KEPT_FOR = timedelta(days=14)
# the day the privacy policy first said so. an account made before it is kept as long from here
FIRST_SAID = datetime(2027, 1, 3, tzinfo=UTC)


def never_verified() -> QuerySet[User]:
    """accounts with an email address and none verified, which nothing shows to be in use.

    a linked provider signs in without a verified address, and an account with no address on
    record was made by hand.
    """
    addresses = EmailAddress.objects.filter(user=OuterRef("pk"))
    accounts = User.objects.filter(
        Exists(addresses),
        ~Exists(addresses.filter(verified=True)),
        ~Exists(SocialAccount.objects.filter(user=OuterRef("pk"))),
        ~Exists(UserMovieData.objects.filter(user=OuterRef("pk"))),
        is_staff=False,
        is_superuser=False,
        is_demo=False,
    )
    return cast("QuerySet[User]", accounts)


def deleted_at(account: User) -> datetime:
    """when a never-verified account is due to be deleted.

    that is the nightly job's first run at least 14 days after it was made. a run by hand before
    then leaves it, since its owner was told that day.
    """
    return first_nightly_run(max(account.date_joined, FIRST_SAID) + KEPT_FOR)


def next_deletion(account: User, now: datetime) -> datetime | None:
    """when this account is due to be deleted if it stays unverified, or None if it never is.

    a late run, or one by hand, can still take one that is overdue today, so it is due now and
    never on a later day.
    """
    if not never_verified().filter(pk=account.pk).exists():
        return None
    return max(deleted_at(account), now)


def is_still_unverified(account: User) -> bool:
    """check an account again once it is locked, just before it is deleted"""
    # locking its addresses waits for one that is being verified now, and stops any after it
    list(EmailAddress.objects.select_for_update().filter(user=account))
    return never_verified().filter(pk=account.pk).exists()
