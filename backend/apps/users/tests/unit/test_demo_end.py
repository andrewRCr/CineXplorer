"""a demo ends at the nightly job's first run at least a day after it started"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta, timezone

import pytest

from apps.users.demo_end import demo_ends_at
from apps.users.models import User


@pytest.mark.parametrize(
    ("started", "ends"),
    [
        (datetime(2026, 12, 28, 10, 30, tzinfo=UTC), datetime(2026, 12, 29, 10, 30, tzinfo=UTC)),
        (
            datetime(2026, 12, 28, 10, 30, 1, tzinfo=UTC),
            datetime(2026, 12, 30, 10, 30, tzinfo=UTC),
        ),
        (
            datetime(2026, 12, 28, 10, 29, 59, tzinfo=UTC),
            datetime(2026, 12, 29, 10, 30, tzinfo=UTC),
        ),
        # 23:00 on the 28th in UTC, already the 29th where it was written
        (
            datetime(2026, 12, 29, 13, 0, tzinfo=timezone(timedelta(hours=14))),
            datetime(2026, 12, 30, 10, 30, tzinfo=UTC),
        ),
    ],
    ids=["at the job's time", "a second after", "a second before", "written in another zone"],
)
def test_a_demo_lasts_until_the_first_run_a_day_later(started: datetime, ends: datetime) -> None:
    assert demo_ends_at(User(is_demo=True, date_joined=started)) == ends


def test_an_account_that_is_no_demo_has_no_end() -> None:
    account = User(username="demo-1", date_joined=datetime(2026, 12, 28, 9, tzinfo=UTC))
    assert demo_ends_at(account) is None
