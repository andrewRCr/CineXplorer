"""when a demo account ends"""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from apps.users.models import User

# when the nightly job that deletes demos runs. its timer is cinexplorer-maintenance.timer, in
# infrastructure/deploy/bootstrap.sh. change both together: if only the timer moved, demos
# would outlast the time their visitors were told.
NIGHTLY_JOB_TIME = time(10, 30, tzinfo=UTC)
SHORTEST_DEMO = timedelta(days=1)


def demo_ends_at(account: User) -> datetime | None:
    """when a demo is due to be deleted, or None for an account that isn't a demo.

    that is the nightly job's first run at least a day after the demo started.
    """
    if not account.is_demo:
        return None
    return first_nightly_run(account.date_joined + SHORTEST_DEMO)


def first_nightly_run(earliest: datetime) -> datetime:
    """the nightly job's first run at this moment or after it"""
    earliest = earliest.astimezone(UTC)
    run = datetime.combine(earliest.date(), NIGHTLY_JOB_TIME)
    return run if run >= earliest else run + timedelta(days=1)
