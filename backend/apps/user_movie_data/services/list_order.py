"""Join a user's ordered movie lists within the record save transaction."""

from dataclasses import dataclass
from operator import attrgetter
from typing import cast

from django.contrib.auth.models import AbstractBaseUser
from django.db import transaction
from django.db.models import Case, Q, When

from apps.core.exceptions import ConflictError, InvalidInputError
from apps.core.models import Movie
from apps.user_movie_data.models import UserMovieData
from apps.users.models import User

LIST_CAPACITY = 100


@dataclass(frozen=True)
class _MovieList:
    name: str
    flag: str
    position: str
    rank: str
    companion: str
    companion_required: str


_LISTS = (
    _MovieList(
        "Next Up",
        "user_next_up",
        "next_up_position",
        "next_up_rank",
        "user_on_watchlist",
        "Next Up requires a film on the watchlist.",
    ),
    _MovieList(
        "Favorites",
        "user_favorite",
        "favorite_position",
        "favorite_rank",
        "user_liked",
        "Favorites requires a liked film.",
    ),
)


@dataclass(frozen=True)
class ListJoin:
    movie_list: _MovieList
    position: int | None


def prepare_list_joins(changes: dict[str, object]) -> list[ListJoin]:
    """Extract the requested joins and supply their companion fields before card lookup."""
    joins: list[ListJoin] = []
    for movie_list in _LISTS:
        joining = changes.pop(movie_list.flag, None) is True
        if not joining and movie_list.position in changes:
            raise InvalidInputError(f"A {movie_list.name} position requires its list flag.")
        position = cast(int | None, changes.pop(movie_list.position, None))
        if joining:
            if changes.get(movie_list.companion) is False:
                raise InvalidInputError(movie_list.companion_required)
            changes[movie_list.companion] = True
            joins.append(ListJoin(movie_list, position))
    return joins


def lock_join_records(
    user: AbstractBaseUser, movie: Movie, joins: list[ListJoin]
) -> tuple[UserMovieData, bool, list[UserMovieData]]:
    """Serialize list joins and lock their members together with the target record."""
    User.objects.select_for_update(no_key=True).get(pk=user.pk)
    records = UserMovieData.objects.get_queryset().for_user(user)
    membership = Q()
    for join in joins:
        membership |= Q(**{join.movie_list.flag: True})
    while True:
        record, created = UserMovieData.objects.get_or_create(user=user, movie=movie)
        with transaction.atomic():
            locked = list(
                records.filter(membership | Q(pk=record.pk))
                .order_by("pk")
                .select_for_update(of=("self",))
            )
            for candidate in locked:
                if candidate.pk == record.pk:
                    return candidate, created, locked
            # A deletion won before the lock. Release this batch before looking up the
            # record again so any replacement can join the next batch in ID order.
            transaction.set_rollback(True)


def apply_list_joins(
    record: UserMovieData,
    previous: dict[str, object],
    joins: list[ListJoin],
    locked: list[UserMovieData],
) -> None:
    """Insert new memberships in the locked order and write only ranks on other films."""
    for join in joins:
        movie_list = join.movie_list
        if previous[movie_list.flag]:
            continue

        members = sorted(
            (member for member in locked if getattr(member, movie_list.flag)),
            key=attrgetter(movie_list.rank, "movie_id"),
        )
        if len(members) >= LIST_CAPACITY:
            raise ConflictError(f"{movie_list.name} holds up to {LIST_CAPACITY} films.")

        index = len(members) if join.position is None else min(join.position - 1, len(members))
        members.insert(index, record)
        updates = {
            member.pk: rank
            for rank, member in enumerate(members, start=1)
            if member.pk != record.pk and getattr(member, movie_list.rank) != rank
        }
        if updates:
            UserMovieData.objects.filter(pk__in=updates).update(
                **{
                    movie_list.rank: Case(
                        *(When(pk=pk, then=rank) for pk, rank in updates.items())
                    )
                }
            )
        setattr(record, movie_list.flag, True)
        setattr(record, movie_list.rank, index + 1)
