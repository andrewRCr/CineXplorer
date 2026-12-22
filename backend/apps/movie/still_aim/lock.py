"""let one detection run at a time in the container, across its processes and their threads"""

from __future__ import annotations

import fcntl
import tempfile
import time
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

WAIT_SECONDS = 1
RETRY_SECONDS = 0.01


class DetectionLockTimeoutError(Exception):
    """another detection held the lock for as long as this one could wait"""


@contextmanager
def detection_lock() -> Generator[None]:
    """hold the lock, waiting at most a second for it

    each caller opens the file itself, since the lock belongs to the open file: two threads that
    shared one would both hold it. closing the file, or the process ending, lets it go.

    Raises:
        DetectionLockTimeoutError: the lock was still held after a second
    """
    deadline = time.monotonic() + WAIT_SECONDS
    with (Path(tempfile.gettempdir()) / "cinexplorer-still-aim.lock").open("w") as file:
        while True:
            try:
                fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if time.monotonic() >= deadline:
                    raise DetectionLockTimeoutError from None
                time.sleep(RETRY_SECONDS)
        yield
