"""change a user's ordered movie lists within the record write transaction"""

from collections.abc import Collection, Mapping
from dataclasses import dataclass
from operator import attrgetter
from typing import cast

from django.contrib.auth.models import AbstractBaseUser
from django.db import transaction
from django.db.models import Case, Count, Q, When

from apps.core.exceptions import ConflictError, InvalidInputError
from apps.core.models import Movie
from apps.user_movie_data.models import UserMovieData
from apps.user_movie_data.schemas import OrderedMovieListName, UserMovieStateSchema
from apps.users.models import User

LIST_CAPACITY = 10


@dataclass(frozen=True)
class _MovieList:
    name: str
    key: OrderedMovieListName
    flag: str
    position: str
    rank: str
    companion: str
    companion_required: str
    refuses_when_full: bool


_LISTS = (
    _MovieList(
        "Next Up",
        "next_up",
        "user_next_up",
        "next_up_position",
        "next_up_rank",
        "user_on_watchlist",
        "Next Up requires a film on the watchlist.",
        refuses_when_full=False,
    ),
    _MovieList(
        "Favorites",
        "favorites",
        "user_favorite",
        "favorite_position",
        "favorite_rank",
        "user_liked",
        "Favorites requires a liked film.",
        refuses_when_full=True,
    ),
)


@dataclass(frozen=True)
class ListJoin:
    movie_list: _MovieList
    position: int | None


def prepare_list_changes(changes: dict[str, object]) -> tuple[list[ListJoin], set[str]]:
    """extract joins and explicit leaves and supply companions for joins before card lookup"""
    joins: list[ListJoin] = []
    leaves: set[str] = set()
    for movie_list in _LISTS:
        flag = changes.pop(movie_list.flag, None)
        if flag is not True and movie_list.position in changes:
            raise InvalidInputError(f"A {movie_list.name} position requires its list flag.")
        position = cast(int | None, changes.pop(movie_list.position, None))
        if flag is False:
            leaves.add(movie_list.flag)
        elif flag is True:
            if changes.get(movie_list.companion) is False:
                raise InvalidInputError(movie_list.companion_required)
            changes[movie_list.companion] = True
            joins.append(ListJoin(movie_list, position))
    return joins, leaves


def lock_join_records(
    user: AbstractBaseUser, movie: Movie, joins: list[ListJoin], *, all_lists: bool = False
) -> tuple[UserMovieData, bool, list[UserMovieData]]:
    """serialize list joins and lock their members together with the target record"""
    User.objects.select_for_update(no_key=True).get(pk=user.pk)
    records = UserMovieData.objects.get_queryset().for_user(user)
    membership = Q()
    lists = _LISTS if all_lists else tuple(join.movie_list for join in joins)
    for movie_list in lists:
        membership |= Q(**{movie_list.flag: True})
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
            # a deletion won before the lock. release this batch before looking up the
            # record again so any replacement can join the next batch in ID order.
            transaction.set_rollback(True)


def move_list_member(
    user: AbstractBaseUser, tmdb_id: int, list_name: OrderedMovieListName, position: int
) -> None:
    """move a still-listed film under the caller's write transaction"""
    movie_list = next(movie_list for movie_list in _LISTS if movie_list.key == list_name)
    User.objects.select_for_update(no_key=True).get(pk=user.pk)
    locked = (
        UserMovieData.objects.get_queryset()
        .for_user(user)
        .filter(**{movie_list.flag: True})
        .order_by("pk")
        .select_for_update(of=("self",))
    )
    members = sorted(locked, key=attrgetter(movie_list.rank, "movie_id"))
    record = next((member for member in members if member.movie_id == tmdb_id), None)
    if record is None:
        raise ConflictError(f"This film is not in {movie_list.name}.")

    members.remove(record)
    members.insert(min(position - 1, len(members)), record)
    _write_ranks(
        movie_list,
        {
            member.pk: rank
            for rank, member in enumerate(members, start=1)
            if getattr(member, movie_list.rank) != rank
        },
    )


def _write_ranks(movie_list: _MovieList, updates: dict[int, int]) -> None:
    if updates:
        UserMovieData.objects.filter(pk__in=updates).update(
            **{movie_list.rank: Case(*(When(pk=pk, then=rank) for pk, rank in updates.items()))}
        )


def apply_list_joins(
    record: UserMovieData,
    joins: list[ListJoin],
    locked: list[UserMovieData],
    *,
    undo: bool,
) -> list[OrderedMovieListName]:
    """insert memberships in locked order, returning the full lists that left the film out

    the rest of the save goes on, so a film a full Next Up leaves out still joins the watchlist.
    a full Favorites refuses the save instead, unless it is an Undo, which restores the rest.
    """
    full_lists: list[OrderedMovieListName] = []
    for join in joins:
        movie_list = join.movie_list
        if getattr(record, movie_list.flag):
            continue

        members = sorted(
            (member for member in locked if getattr(member, movie_list.flag)),
            key=attrgetter(movie_list.rank, "movie_id"),
        )
        if len(members) >= LIST_CAPACITY:
            if movie_list.refuses_when_full and not undo:
                raise ConflictError(f"{movie_list.name} is full.")
            full_lists.append(movie_list.key)
            continue

        position = join.position
        if position is None and undo:
            position = getattr(record, movie_list.rank)
        index = len(members) if position is None else min(position - 1, len(members))
        members.insert(index, record)
        updates = {
            member.pk: rank
            for rank, member in enumerate(members, start=1)
            if member.pk != record.pk and getattr(member, movie_list.rank) != rank
        }
        _write_ranks(movie_list, updates)
        setattr(record, movie_list.flag, True)
        setattr(record, movie_list.rank, index + 1)
    return full_lists


def apply_list_leaves(record: UserMovieData, requested: Collection[str] = ()) -> None:
    """keep the departure index on the record already locked by the caller"""
    earlier_by_list: dict[_MovieList, Q] = {}
    for movie_list in _LISTS:
        if not getattr(record, movie_list.flag):
            continue
        if movie_list.flag not in requested and getattr(record, movie_list.companion):
            continue

        rank: int = getattr(record, movie_list.rank)
        earlier = Q(**{f"{movie_list.rank}__lt": rank}) | Q(
            **{movie_list.rank: rank, "movie_id__lt": record.movie_id}
        )
        earlier_by_list[movie_list] = Q(**{movie_list.flag: True}) & earlier

    if not earlier_by_list:
        return

    records = UserMovieData.objects.filter(user_id=record.user_id)
    counts: dict[str, int]
    if len(earlier_by_list) == 1:
        [(movie_list, earlier)] = earlier_by_list.items()
        counts = {movie_list.key: records.filter(earlier).count()}
    else:
        # one statement gives both counts the same snapshot under READ COMMITTED
        counts = records.aggregate(
            **{
                movie_list.key: Count("pk", filter=earlier)
                for movie_list, earlier in earlier_by_list.items()
            }
        )

    for movie_list in earlier_by_list:
        setattr(record, movie_list.flag, False)
        setattr(record, movie_list.rank, counts[movie_list.key] + 1)


def restore_list_memberships(
    record: UserMovieData,
    state: UserMovieStateSchema,
    previous_ranks: Mapping[str, int | None],
    locked: list[UserMovieData],
) -> list[OrderedMovieListName]:
    """restore changed memberships using the current lists and kept departure ranks"""
    joins: list[ListJoin] = []
    for movie_list in _LISTS:
        before = getattr(state, movie_list.flag)
        current = getattr(record, movie_list.flag)
        if before and not current:
            joins.append(ListJoin(movie_list, None))
        elif current and not before:
            setattr(record, movie_list.flag, False)
            setattr(record, movie_list.rank, previous_ranks[movie_list.rank])
    return apply_list_joins(record, joins, locked, undo=True)
