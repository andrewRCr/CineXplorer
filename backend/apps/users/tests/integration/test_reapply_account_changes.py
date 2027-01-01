"""after a restore, accounts deleted since the backup go again and verified ones count again"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from io import StringIO

import pytest
from allauth.account.models import EmailAddress
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import Client
from django.urls import reverse

from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.tests.test_helpers import create_movie, create_user_movie_data
from apps.users.models import User

pytestmark = pytest.mark.django_db

JOINED = datetime(2027, 3, 1, 9, 30, 15, 120_000, tzinfo=UTC)
BACKUP_MADE = "2027-03-10 10:00:03 UTC"
COPY_MADE = "2027-03-10 16:20:41 UTC"
COMPLETE = "--\n-- PostgreSQL database dump complete\n--\n\n\\unrestrict k2\n\n"


def listing(made: str) -> str:
    """what `pg_restore --list` prints for an archive, down to its first entry"""
    return (
        f";\n; Archive created at {made}\n;     dbname: cinexplorer\n;     Format: CUSTOM\n;\n"
        "; Selected TOC Entries:\n;\n220; 1259 16394 TABLE public users_user cinexplorer\n"
    )


def rows(table: str, columns: str, lines: list[str]) -> str:
    return "".join(
        f"{line}\n" for line in [f"COPY public.{table} ({columns}) FROM stdin;", *lines, "\\."]
    )


def account_rows(*accounts: User | tuple[int, str]) -> str:
    """the copy's accounts, each given as a saved one or as an ID and a join time"""
    lines: list[str] = []
    for account in accounts:
        pk, joined = (
            account
            if isinstance(account, tuple)
            else (account.pk, account.date_joined.isoformat(sep=" ").replace("+00:00", "+00"))
        )
        lines.append(f"{pk}\tpbkdf2$secret\t\\N\tname{pk}\t{joined}\tf")
    return rows("users_user", "id, password, last_login, username, date_joined, is_demo", lines)


def address_rows(*addresses: tuple[int, str, bool]) -> str:
    """the copy's addresses, each given as an account's ID, the address and if it's verified"""
    return rows(
        "account_emailaddress",
        'id, email, verified, "primary", user_id',
        [
            f"{number}\t{address}\t{'t' if verified else 'f'}\tt\t{user_id}"
            for number, (user_id, address, verified) in enumerate(addresses, start=1)
        ],
    )


def newer_copy(accounts: str, addresses: str | None = None) -> str:
    """everything the command is sent, for a copy made later the same day as the backup"""
    return (
        listing(BACKUP_MADE)
        + listing(COPY_MADE)
        + "--\n-- PostgreSQL database dump\n--\n\n\\restrict k2\n\nSET lock_timeout = 0;\n\n"
        + (address_rows() if addresses is None else addresses)
        + "\n\n"
        + accounts
        + "\n\n"
        + COMPLETE
    )


def reapply(sent: str, *options: str) -> str:
    """run the command with this piped to it, and return what it prints"""
    output = StringIO()
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr("sys.stdin", StringIO(sent))
        call_command("reapply_account_changes", *options, stdout=output, stderr=output)
    return output.getvalue()


def add_account(name: str, *, verified: bool = True, joined: datetime = JOINED) -> User:
    account = User(username=name, email=f"{name}@example.com", date_joined=joined)
    account.save()
    EmailAddress.objects.create(user=account, email=account.email, primary=True, verified=verified)
    return account


def add_demo(joined: datetime = JOINED) -> User:
    demo = User(username="demo_1", is_demo=True, date_joined=joined)
    demo.save()
    return demo


def names() -> set[str]:
    return set(User.objects.values_list("username", flat=True))


def is_verified(account: User) -> bool:
    return EmailAddress.objects.get(user=account).verified


def test_accounts_deleted_since_the_backup_are_listed_then_deleted_with_their_films() -> None:
    kept, asked, demo = add_account("kept"), add_account("asked"), add_demo()
    never = add_account("never", verified=False)
    film = create_movie(550)
    for owner in (kept, asked, demo):
        create_user_movie_data(owner, film, user_on_watchlist=True)
    create_user_movie_data(asked, create_movie(551), user_on_watchlist=True)
    sent = newer_copy(account_rows(kept))

    listed = reapply(sent)

    assert "Accounts to delete: 3" in listed
    assert f"ID {asked.pk}, joined 2027-03-01 09:30:15 UTC, films saved: 2" in listed
    assert f"ID {demo.pk}, a demo, joined 2027-03-01 09:30:15 UTC, films saved: 1" in listed
    assert f"ID {never.pk}, joined 2027-03-01 09:30:15 UTC, films saved: 0" in listed
    assert "Nothing has been changed" in listed
    assert names() == {"kept", "asked", "demo_1", "never"}

    applied = reapply(sent, "--apply")

    assert "Accounts deleted: 3" in applied
    assert names() == {"kept"}
    assert list(UserMovieData.objects.values_list("user_id", flat=True)) == [kept.pk]
    assert list(EmailAddress.objects.values_list("user_id", flat=True)) == [kept.pk]
    assert "Accounts to delete: 0" in reapply(sent)


def test_an_account_whose_id_another_has_taken_since_is_deleted() -> None:
    account, staying = add_account("gone"), add_account("staying")
    later = (account.pk, "2027-03-10 12:00:00+00")

    reapply(newer_copy(account_rows(later, staying)), "--apply")

    assert names() == {"staying"}


def test_an_account_edited_in_the_admin_since_is_the_same_one(admin_client: Client) -> None:
    account = add_account("edited", verified=False)
    page = reverse("admin:users_user_change", args=[account.pk])
    joined = admin_client.get(page).context["adminform"].form["date_joined"].value()
    edit = {"username": "renamed", "is_active": "on", "date_joined_0": joined.date()}
    admin_client.post(page, {**edit, "date_joined_1": joined.time()})
    account.refresh_from_db()
    # saving the page drops the fraction of a second that the page doesn't show
    assert (account.username, account.date_joined) == ("renamed", JOINED.replace(microsecond=0))
    sent = newer_copy(
        account_rows(account), address_rows((account.pk, "edited@example.com", True))
    )
    User.objects.filter(pk=account.pk).update(username="edited", date_joined=JOINED)
    User.objects.filter(is_superuser=True).delete()

    applied = reapply(sent, "--apply")

    assert "Accounts deleted: 0" in applied
    assert names() == {"edited"}
    assert is_verified(account)


def test_an_account_made_after_the_copy_is_left_alone() -> None:
    gone, staying = add_account("gone"), add_account("staying")
    new = add_account("new", joined=datetime(2027, 3, 10, 17, tzinfo=UTC))

    listed = reapply(newer_copy(account_rows(staying)), "--apply")

    assert names() == {"new", "staying"}
    assert f"ID {gone.pk}," in listed
    assert f"ID {new.pk}," not in listed


def test_an_account_can_be_kept() -> None:
    lost, gone, staying = add_account("lost"), add_account("gone"), add_account("staying")

    applied = reapply(newer_copy(account_rows(staying)), "--keep", str(lost.pk), "--apply")

    assert names() == {"lost", "staying"}
    assert "Accounts deleted: 1" in applied
    assert f"ID {gone.pk}," in applied


def test_a_kept_id_that_would_not_be_deleted_is_refused() -> None:
    gone, staying = add_account("gone"), add_account("staying")

    with pytest.raises(CommandError, match=f"--keep {staying.pk}"):
        reapply(newer_copy(account_rows(staying)), "--keep", str(staying.pk), "--apply")

    assert names() == {gone.username, staying.username}


def test_an_address_verified_since_the_backup_is_verified_again() -> None:
    since, still_not, before = (
        add_account("since", verified=False),
        add_account("still_not", verified=False),
        add_account("before"),
    )
    sent = newer_copy(
        account_rows(since, still_not, before),
        address_rows(
            (since.pk, "Since@Example.com", True),
            (still_not.pk, still_not.email, False),
            (before.pk, before.email, True),
        ),
    )

    listed = reapply(sent)

    assert "Addresses to mark verified: 1" in listed
    assert f"the address of ID {since.pk}" in listed
    assert not is_verified(since)

    assert "Addresses marked verified: 1" in reapply(sent, "--apply")
    assert is_verified(since)
    assert not is_verified(still_not)


def test_an_address_is_not_verified_for_an_earlier_account_that_gave_it() -> None:
    # the later account has the earlier one's ID and address, as after an earlier restore
    earlier, staying = add_account("earlier", verified=False), add_account("staying")
    sent = newer_copy(
        account_rows((earlier.pk, "2027-03-10 12:00:00+00"), staying),
        address_rows((earlier.pk, earlier.email, True)),
    )

    applied = reapply(sent, "--keep", str(earlier.pk), "--apply")

    assert "Addresses marked verified: 0" in applied
    assert not is_verified(earlier)


def test_an_address_with_escaped_characters_is_matched() -> None:
    account = add_account("quoted", verified=False)
    EmailAddress.objects.filter(user=account).update(email='"a\\b"@example.com')

    reapply(
        newer_copy(
            account_rows(account), address_rows((account.pk, '"a\\\\b"@example.com', True))
        ),
        "--apply",
    )

    assert is_verified(account)


@pytest.mark.parametrize(
    "joined",
    [
        "2027-03-01 09:30:15.12+00",
        "2027-03-01 09:30:15.120000+00",
        "2027-03-01 03:30:15.12-06",
        "2027-03-01 15:00:15.12+05:30",
    ],
)
def test_join_times_are_compared_as_moments(joined: str) -> None:
    account = add_account("same")

    assert "Accounts to delete: 0" in reapply(newer_copy(account_rows((account.pk, joined))))


def test_columns_and_tables_are_found_by_name_in_any_order() -> None:
    account = add_account("since", verified=False)
    accounts = rows("users_user", "date_joined, id", [f"2027-03-01 09:30:15.12+00\t{account.pk}"])
    addresses = rows(
        "account_emailaddress", "user_id, verified, email", [f"{account.pk}\tt\t{account.email}"]
    )
    sent = listing(BACKUP_MADE) + listing(COPY_MADE) + accounts + addresses + COMPLETE

    applied = reapply(sent, "--apply")

    assert "Accounts deleted: 0" in applied
    assert is_verified(account)


# joined at another time than the tests' own accounts, one of which can get the same ID
STAYS = "7\tpbkdf2$secret\t\\N\tname7\t2027-02-20 11:05:40+00\tf\n"
WHOLE = newer_copy(account_rows((7, "2027-02-20 11:05:40+00")))


@pytest.mark.parametrize(
    ("sent", "reason"),
    [
        pytest.param("", "two archives", id="nothing sent"),
        pytest.param(WHOLE.replace(listing(BACKUP_MADE), ""), "two archives", id="one listing"),
        pytest.param(listing(COPY_MADE) + WHOLE, "two archives", id="three listings"),
        pytest.param(
            WHOLE.replace(COPY_MADE, "2027-03-10 09:59:59 UTC"), "isn't newer", id="an older copy"
        ),
        pytest.param(WHOLE.replace(COPY_MADE, BACKUP_MADE), "isn't newer", id="the same archive"),
        pytest.param(
            WHOLE.replace(COPY_MADE, "2027-03-10 16:20:41 CST"), "Line", id="another time zone"
        ),
        pytest.param(WHOLE[: WHOLE.index(STAYS)], "cut short", id="cut before a row"),
        pytest.param(WHOLE[: WHOLE.index(STAYS) + len(STAYS)], "cut short", id="cut after a row"),
        pytest.param(WHOLE[: WHOLE.index(STAYS) + 20], "Line", id="cut inside a row"),
        pytest.param(
            WHOLE[: WHOLE.index("COPY public.users_user")],
            "cut short",
            id="cut before the accounts",
        ),
        pytest.param(WHOLE.replace(COMPLETE, ""), "cut short", id="no closing line"),
        pytest.param(
            WHOLE.replace("public.account_emailaddress", "public.account_emailconfirmation"),
            "cut short",
            id="no list of addresses",
        ),
        pytest.param(WHOLE.replace(STAYS, ""), "none of the restored", id="no accounts"),
        pytest.param(WHOLE, "none of the restored", id="a copy of another database"),
        pytest.param(WHOLE.replace("\t2027-02-20 11:05:40+00", ""), "Line", id="a short row"),
        pytest.param(
            WHOLE.replace("2027-02-20 11:05:40+00", "name7@example.com"),
            "Line",
            id="a join time that isn't one",
        ),
        pytest.param(
            WHOLE.replace("2027-02-20 11:05:40+00", "2027-02-20 11:05:40"),
            "Line",
            id="a join time with no offset",
        ),
        pytest.param(WHOLE.replace("date_joined", "joined"), "Line", id="a missing column"),
    ],
)
def test_a_copy_that_cannot_be_trusted_is_refused(sent: str, reason: str) -> None:
    add_account("gone")

    with pytest.raises(CommandError, match=reason) as refusal:
        reapply(sent, "--apply")

    assert names() == {"gone"}
    assert "Nothing was changed" in str(refusal.value)
    assert "name7" not in str(refusal.value)


def test_a_failure_changes_nothing_and_names_nobody() -> None:
    gone, since = add_account("gone"), add_account("since", verified=False)
    # two accounts can't both have an address verified, and the kept one has this one already
    kept = add_account("kept")
    EmailAddress.objects.filter(user=kept).update(email=since.email)
    sent = newer_copy(account_rows(since), address_rows((since.pk, since.email, True)))

    with pytest.raises(CommandError) as failure:
        reapply(sent, "--keep", str(kept.pk), "--apply")

    assert names() == {gone.username, since.username, kept.username}
    assert "IntegrityError" in str(failure.value)
    assert "Nothing was changed" in str(failure.value)
    assert "example.com" not in str(failure.value)
    assert failure.value.__cause__ is None


def test_the_output_names_nobody() -> None:
    add_account("marguerite")
    stays = add_account("bartholomew", verified=False)
    sent = newer_copy(account_rows(stays), address_rows((stays.pk, stays.email, True)))

    shown = reapply(sent) + reapply(sent, "--apply")

    for private in ("marguerite", "bartholomew", "example.com", "secret"):
        assert private not in shown


def test_a_day_of_changes_is_found_among_many_accounts() -> None:
    accounts = [add_account(f"user{n}", joined=JOINED + timedelta(hours=n)) for n in range(40)]
    sent = newer_copy(account_rows(*(account for n, account in enumerate(accounts) if n % 10)))

    reapply(sent, "--apply")

    assert names() == {f"user{n}" for n in range(40) if n % 10}
