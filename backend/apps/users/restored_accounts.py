"""what was done to accounts after a backup was made, found by comparing it with a newer copy"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING, cast

from allauth.account.models import EmailAddress
from django.db import transaction

from apps.users.account_deletion import delete_account
from apps.users.models import User

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Iterator

# what pg_restore prints for an archive's listing, and for the rows of its tables
_ARCHIVE_MADE = re.compile(r"; Archive created at (.+)")
_ROWS_BEGIN = re.compile(r"COPY public\.(\w+) \((.+)\) FROM stdin;")
_ROWS_END = "\\."
_LISTS_END = "-- PostgreSQL database dump complete"
_ESCAPED = re.compile(r"\\(.)")
_ESCAPES = {"b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t", "v": "\v"}


class UntrustedCopyError(Exception):
    """a copy that can't show what was done. the message quotes nothing from it"""


@dataclass(frozen=True)
class NewerCopy:
    """the accounts in a copy of the database that was made after the restored backup"""

    made: datetime
    joined: dict[int, datetime]
    verified: frozenset[tuple[int, str]]

    def has(self, account: User) -> bool:
        """whether the copy has this account, and not a later one with the same ID.

        after a restore, a new account can get the ID of one that was deleted. the join times are
        compared to the second, since saving an account in the admin drops the rest.
        """
        return self.joined.get(account.pk) == account.date_joined.replace(microsecond=0)


@dataclass(frozen=True)
class AccountChanges:
    """what has to be done again to the accounts a restore brought back"""

    to_delete: list[User]
    to_verify: list[EmailAddress]

    def apply(self) -> None:
        """do all of it, or none when something fails"""
        with transaction.atomic():
            # first, since an account that goes can hold an address that another has verified
            for account in self.to_delete:
                delete_account(account.pk)
            for address in self.to_verify:
                address.verified = True
                address.save(update_fields=["verified"])


def read_newer_copy(sent: Iterable[str]) -> NewerCopy:
    """read the listings of the restored backup and the newer copy, then the copy's two lists.

    Raises:
        UntrustedCopyError: the copy isn't newer than the backup, or some of it is missing
    """
    made: list[datetime] = []
    accounts: list[tuple[int, datetime]] = []
    addresses: list[tuple[int, str, bool]] = []
    read: set[str] = set()
    lines = enumerate((line.rstrip("\n") for line in sent), start=1)
    for number, line in lines:
        if stamp := _ARCHIVE_MADE.fullmatch(line):
            made.append(_read(_archive_time, stamp[1], number))
        elif begin := _ROWS_BEGIN.fullmatch(line):
            table, columns = begin[1], begin[2].replace('"', "").split(", ")
            if table == "users_user":
                accounts = _rows(lines, columns, _account)
            elif table == "account_emailaddress":
                addresses = _rows(lines, columns, _address)
            read.add(table)
        elif line == _LISTS_END:
            read.add(_LISTS_END)

    _require(len(made) == 2, "It needs the listings of two archives, the backup's first")
    _require(made[0] < made[-1], "The copy isn't newer than the restored backup")
    _require(
        read >= {"users_user", "account_emailaddress", _LISTS_END},
        "The copy's lists are cut short",
    )
    return NewerCopy(
        made=made[1],
        joined=dict(accounts),
        verified=frozenset((pk, address) for pk, address, verified in addresses if verified),
    )


def changes_since_backup(copy: NewerCopy) -> AccountChanges:
    """compare the restored accounts with the copy's.

    an account made after the copy is left alone: the site was already back when it was made.

    Raises:
        UntrustedCopyError: the copy is of another database, such as a rebuilt server's new one
    """
    accounts = cast("list[User]", list(User.objects.order_by("pk")))
    _require(
        any(copy.has(account) for account in accounts),
        "The copy has none of the restored accounts",
    )
    unverified = EmailAddress.objects.filter(verified=False).select_related("user").order_by("pk")
    return AccountChanges(
        to_delete=[
            account
            for account in accounts
            if account.date_joined <= copy.made and not copy.has(account)
        ],
        to_verify=[
            address
            for address in unverified
            if copy.has(cast("User", address.user))
            and (address.user_id, address.email.lower()) in copy.verified
        ],
    )


def _require(met: bool, otherwise: str) -> None:
    if not met:
        raise UntrustedCopyError(otherwise)


def _rows[Row](
    lines: Iterator[tuple[int, str]], columns: list[str], read: Callable[[dict[str, str]], Row]
) -> list[Row]:
    """read a table's rows up to the mark that closes them"""
    rows: list[Row] = []
    for number, line in lines:
        if line == _ROWS_END:
            return rows
        rows.append(_read(lambda text: read(_fields(columns, text)), line, number))
    raise UntrustedCopyError("The copy's lists are cut short")


def _read[Value](read: Callable[[str], Value], text: str, number: int) -> Value:
    try:
        return read(text)
    except (KeyError, ValueError):
        # without the cause, which quotes the line
        raise UntrustedCopyError(f"Line {number} of the lists can't be read") from None


def _fields(columns: list[str], line: str) -> dict[str, str]:
    values = (
        _ESCAPED.sub(lambda escape: _ESCAPES.get(escape[1], escape[1]), value)
        for value in line.split("\t")
    )
    return dict(zip(columns, values, strict=True))


def _archive_time(text: str) -> datetime:
    return datetime.strptime(text, "%Y-%m-%d %H:%M:%S UTC").replace(tzinfo=UTC)


def _account(row: dict[str, str]) -> tuple[int, datetime]:
    joined = datetime.fromisoformat(row["date_joined"])
    if joined.tzinfo is None:
        raise ValueError("no offset")
    return int(row["id"]), joined.replace(microsecond=0)


def _address(row: dict[str, str]) -> tuple[int, str, bool]:
    return int(row["user_id"]), row["email"].lower(), row["verified"] == "t"
