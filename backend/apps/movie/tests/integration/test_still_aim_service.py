"""a still with no record is detected once, one at a time, and no failure reaches the caller"""

from __future__ import annotations

import logging
import os
import socket
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from io import BytesIO
from pathlib import Path
from threading import Event

import ncnn
import pytest
from django.db import OperationalError, close_old_connections, connection
from django.test import override_settings
from freezegun import freeze_time
from PIL import Image

from apps.movie.models import StillAim
from apps.movie.services.still_aim_service import StillAimService
from apps.movie.services.tmdb_image_client import StillConnectionError, TMDBImageClient
from apps.movie.tests.image_server import ImageResponse, serve_images
from apps.movie.tests.still_stub import PHOTOGRAPH, StillStub, is_photographs_aim

FILM = 550
STILL = "/still.jpg"
OTHER_STILL = "/other-still.jpg"
IMAGE = PHOTOGRAPH.read_bytes()
CUT_OFF = IMAGE[: len(IMAGE) // 2]


def png(size: tuple[int, int]) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, (128, 128, 128)).save(buffer, "PNG")
    return buffer.getvalue()


@pytest.fixture
def aim_log() -> Iterator[list[logging.LogRecord]]:
    """collect the service's log records, which do not propagate to the root logger"""
    records: list[logging.LogRecord] = []

    class Collect(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            records.append(record)

    handler = Collect()
    logger = logging.getLogger("cinexplorer.movie")
    logger.addHandler(handler)
    try:
        yield records
    finally:
        logger.removeHandler(handler)


def failures(records: list[logging.LogRecord]) -> list[str]:
    """list the error types logged, checking that each names the film and quotes nothing else"""
    types: list[str] = []
    for record in records:
        if record.levelno < logging.WARNING:
            continue
        fields, error_type = record.getMessage().split(" error_type=")
        assert fields == f"Still aim failed | tmdb_id={FILM}"
        assert error_type.isidentifier()
        assert record.exc_info is None
        types.append(error_type)
    return types


def assert_photograph_stored(record: StillAim | None, path: str = STILL) -> None:
    assert record is not None
    stored = StillAim.objects.get(backdrop_path=path)
    assert stored == record
    assert is_photographs_aim(stored.aim_x, stored.aim_y)
    assert stored.aspect_ratio == pytest.approx(16 / 9)


@pytest.mark.django_db
def test_a_miss_is_detected_and_the_next_call_reads_its_record() -> None:
    client = StillStub({STILL: IMAGE})
    service = StillAimService(client)

    first = service.aim_for(STILL, FILM)
    second = service.aim_for(STILL, FILM)

    assert_photograph_stored(first)
    assert second == first
    assert client.requested == [STILL]


@pytest.mark.django_db
def test_nothing_found_is_stored_and_not_searched_again() -> None:
    client = StillStub({STILL: png((640, 360))})
    service = StillAimService(client)

    record = service.aim_for(STILL, FILM)

    assert record is not None
    assert (record.aim_x, record.aim_y) == (None, None)
    assert record.aspect_ratio == pytest.approx(16 / 9)
    assert service.aim_for(STILL, FILM) == record
    assert client.requested == [STILL]


@pytest.mark.django_db
@pytest.mark.parametrize("path", [None, "", "/" + "a" * 255])
def test_a_film_with_no_still_or_too_long_a_path_downloads_nothing(path: str | None) -> None:
    client = StillStub()

    assert StillAimService(client).aim_for(path, FILM) is None

    assert client.requested == []


@pytest.mark.django_db
def test_the_longest_path_a_record_holds_is_detected() -> None:
    path = "/" + "a" * 254

    record = StillAimService(StillStub({path: IMAGE})).aim_for(path, FILM)

    assert_photograph_stored(record, path)


def failing_download(patch: pytest.MonkeyPatch, client: StillStub) -> None:
    def refuse(backdrop_path: str) -> bytes:
        raise StillConnectionError(f"could not download {backdrop_path}")

    patch.setattr(client, "get_still", refuse)


def failing_decode(patch: pytest.MonkeyPatch, client: StillStub) -> None:
    patch.setattr(client, "images", {STILL: CUT_OFF})


def failing_detection(patch: pytest.MonkeyPatch, client: StillStub) -> None:
    extract = ncnn.Extractor.extract

    # the output is whole, so only its status tells that the network failed
    def fail(extractor: ncnn.Extractor, name: str) -> tuple[int, ncnn.Mat]:
        return -100, extract(extractor, name)[1]

    patch.setattr(ncnn.Extractor, "extract", fail)


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("fail", "error"),
    [
        (failing_decode, "OSError"),
        (failing_detection, "RuntimeError"),
    ],
)
def test_a_failure_stores_nothing_and_the_next_call_succeeds(
    fail: Callable[[pytest.MonkeyPatch, StillStub], None],
    error: str,
    monkeypatch: pytest.MonkeyPatch,
    aim_log: list[logging.LogRecord],
) -> None:
    client = StillStub({STILL: IMAGE})
    service = StillAimService(client)

    with monkeypatch.context() as patch:
        fail(patch, client)
        assert service.aim_for(STILL, FILM) is None
    assert not StillAim.objects.exists()
    assert failures(aim_log) == [error]

    assert_photograph_stored(service.aim_for(STILL, FILM))


@pytest.mark.django_db
def test_a_connection_failure_pauses_new_downloads_for_one_minute(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    stored_path = "/stored.jpg"
    client = StillStub({stored_path: IMAGE, OTHER_STILL: IMAGE})
    cache_settings = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    with override_settings(CACHES=cache_settings), freeze_time("2026-12-01") as clock:
        stored = StillAimService(client).aim_for(stored_path, FILM)
        assert_photograph_stored(stored, stored_path)

        with monkeypatch.context() as patch:
            failing_download(patch, client)
            assert StillAimService(client).aim_for(STILL, FILM) is None

        assert StillAimService(client).aim_for(stored_path, FILM) == stored
        clock.tick(59)
        assert StillAimService(client).aim_for(OTHER_STILL, FILM + 1) is None
        clock.tick(1)
        assert_photograph_stored(
            StillAimService(client).aim_for(OTHER_STILL, FILM + 1), OTHER_STILL
        )


@pytest.mark.django_db
def test_an_unavailable_cache_leaves_each_download_available(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # reserve a port without listening to get a Redis refusal while leaving the test cache alone
    with socket.socket() as unavailable:
        unavailable.bind(("127.0.0.1", 0))
        port = unavailable.getsockname()[1]
        cache_settings = {
            "default": {
                "BACKEND": "django.core.cache.backends.redis.RedisCache",
                "LOCATION": f"redis://127.0.0.1:{port}/0",
                "OPTIONS": {"socket_connect_timeout": 0.2, "socket_timeout": 0.2},
            }
        }
        with override_settings(CACHES=cache_settings):
            client = StillStub({OTHER_STILL: IMAGE})
            service = StillAimService(client)
            with monkeypatch.context() as patch:
                failing_download(patch, client)
                assert service.aim_for(STILL, FILM) is None
            assert_photograph_stored(service.aim_for(OTHER_STILL, FILM + 1), OTHER_STILL)


@pytest.mark.django_db
@pytest.mark.parametrize("statement", ["SELECT", "INSERT"])
def test_a_database_error_stores_nothing_and_the_next_call_succeeds(
    statement: str, aim_log: list[logging.LogRecord]
) -> None:
    service = StillAimService(StillStub({STILL: IMAGE}))

    def refuse(
        execute: Callable[..., object], sql: str, params: object, many: bool, context: object
    ) -> object:
        if sql.startswith(statement) and "movie_stillaim" in sql:
            raise OperationalError(f"could not run {sql}")
        return execute(sql, params, many, context)

    with connection.execute_wrapper(refuse):
        assert service.aim_for(STILL, FILM) is None
    assert not StillAim.objects.exists()
    assert failures(aim_log) == ["OperationalError"]

    assert_photograph_stored(service.aim_for(STILL, FILM))


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("response", "error"),
    [
        (
            ImageResponse(302, (("Location", "/elsewhere.jpg"),)),
            "StillRedirectError",
        ),
        (ImageResponse(404, body=IMAGE), "StillHTTPStatusError"),
        (ImageResponse(headers=(("Content-Length", "2097153"),)), "StillBodyTooLargeError"),
        (ImageResponse(body=b"\0" * 2097153), "StillBodyTooLargeError"),
        (
            ImageResponse(headers=(("Content-Length", str(len(IMAGE))),), body=CUT_OFF),
            "StillIncompleteBodyError",
        ),
        (ImageResponse(body=png((1281, 720))), "StillDimensionsTooLargeError"),
        (ImageResponse(body=b"<html></html>"), "StillInvalidImageError"),
        (ImageResponse(body=IMAGE, header_delay=3.25), "StillDeadlineExceededError"),
    ],
)
def test_each_refused_download_stores_nothing(
    response: ImageResponse, error: str, aim_log: list[logging.LogRecord]
) -> None:
    client = TMDBImageClient()
    with serve_images(response) as server:
        client.base_url = server.base_url
        assert StillAimService(client).aim_for(STILL, FILM) is None

    assert not StillAim.objects.exists()
    assert failures(aim_log) == [error]


@pytest.mark.django_db
@pytest.mark.parametrize("unusable", [ImageResponse(404), ImageResponse(body=b"not an image")])
def test_one_unusable_still_does_not_pause_other_films(unusable: ImageResponse) -> None:
    with serve_images(unusable, ImageResponse(body=IMAGE)) as images:
        client = TMDBImageClient()
        client.base_url = images.base_url
        service = StillAimService(client)

        assert service.aim_for(STILL, FILM) is None
        assert_photograph_stored(service.aim_for(OTHER_STILL, FILM + 1), OTHER_STILL)


@pytest.mark.django_db
def test_a_detection_is_logged_with_its_process_and_times(
    aim_log: list[logging.LogRecord],
) -> None:
    StillAimService(StillStub({STILL: IMAGE})).aim_for(STILL, FILM)

    [record] = aim_log
    message = record.getMessage()
    assert record.levelno == logging.INFO
    fields = dict(part.split("=") for part in message.partition("| ")[2].split())
    assert fields.pop("tmdb_id") == str(FILM)
    assert fields.pop("pid") == str(os.getpid())
    assert set(fields) == {"download_ms", "wait_ms", "detect_ms"}
    assert all(int(value) >= 0 for value in fields.values())
    assert int(fields["detect_ms"]) > 0
    assert STILL not in message


class PausedStore:
    """detects a still on a thread of its own, stopping as it stores the record"""

    def __init__(self, pool: ThreadPoolExecutor) -> None:
        self._storing = Event()
        self._released = Event()
        self._result = pool.submit(self._detect)
        assert self._storing.wait(timeout=10), "The first detection did not reach its record"

    def _detect(self) -> StillAim | None:
        close_old_connections()
        try:
            with connection.execute_wrapper(self._pause):
                return StillAimService(StillStub({STILL: IMAGE})).aim_for(STILL, FILM)
        finally:
            connection.close()

    def _pause(
        self, execute: Callable[..., object], sql: str, params: object, many: bool, context: object
    ) -> object:
        if sql.startswith("INSERT") and "movie_stillaim" in sql:
            self._storing.set()
            assert self._released.wait(timeout=15), "The first detection was not released"
        return execute(sql, params, many, context)

    def release(self) -> None:
        self._released.set()

    def finish(self) -> StillAim | None:
        self.release()
        return self._result.result(timeout=10)


@pytest.fixture
def paused() -> Iterator[PausedStore]:
    with ExitStack() as stack:
        store = PausedStore(stack.enter_context(ThreadPoolExecutor(max_workers=1)))
        # released before the pool waits for its thread
        stack.callback(store.release)
        yield store


@pytest.mark.django_db(transaction=True)
def test_another_still_waits_a_second_for_the_lock_and_is_detected_next_time(
    paused: PausedStore, aim_log: list[logging.LogRecord]
) -> None:
    # a cut-off image would log a failed decode if it were decoded without the lock
    client = StillStub({OTHER_STILL: CUT_OFF})
    service = StillAimService(client)

    started = time.monotonic()
    assert service.aim_for(OTHER_STILL, FILM) is None
    waited = time.monotonic() - started

    assert 1 <= waited < 1.5
    assert client.requested == [OTHER_STILL]
    assert failures(aim_log) == ["DetectionLockTimeoutError"]
    assert not StillAim.objects.filter(backdrop_path=OTHER_STILL).exists()

    assert_photograph_stored(paused.finish())
    client.images[OTHER_STILL] = IMAGE
    assert_photograph_stored(service.aim_for(OTHER_STILL, FILM), OTHER_STILL)


@pytest.mark.django_db(transaction=True)
def test_a_second_miss_of_a_still_finds_the_firsts_record_under_the_lock(
    paused: PausedStore, aim_log: list[logging.LogRecord]
) -> None:
    downloaded = Event()

    class Announce(StillStub):
        def get_still(self, backdrop_path: str) -> bytes:
            image = super().get_still(backdrop_path)
            downloaded.set()
            return image

    def second() -> StillAim | None:
        close_old_connections()
        try:
            return StillAimService(Announce({STILL: CUT_OFF})).aim_for(STILL, FILM)
        finally:
            connection.close()

    with ThreadPoolExecutor(max_workers=1) as pool:
        waiting = pool.submit(second)
        assert downloaded.wait(timeout=10), "The second call did not miss the record"
        # long enough to decode the image, had it not waited
        time.sleep(0.2)
        assert not waiting.done()
        first = paused.finish()

        assert_photograph_stored(first)
        assert waiting.result(timeout=10) == first
    assert failures(aim_log) == []


HOLD_LOCK = """
import sys

from apps.movie.still_aim.lock import detection_lock

with detection_lock():
    print("held", flush=True)
    sys.stdin.read()
"""


@pytest.mark.django_db
def test_another_process_holding_the_lock_has_the_same_effect(
    aim_log: list[logging.LogRecord],
) -> None:
    client = StillStub({STILL: CUT_OFF})
    service = StillAimService(client)
    with subprocess.Popen(  # noqa: S603 - a fixed program
        [sys.executable, "-c", HOLD_LOCK],
        cwd=Path(__file__).resolve().parents[4],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    ) as holder:
        assert holder.stdin is not None
        assert holder.stdout is not None
        assert holder.stdout.readline() == "held\n"

        assert service.aim_for(STILL, FILM) is None
        assert failures(aim_log) == ["DetectionLockTimeoutError"]

        holder.stdin.close()
        assert holder.wait(timeout=10) == 0

    client.images[STILL] = IMAGE
    assert_photograph_stored(service.aim_for(STILL, FILM))


def test_each_test_worker_has_its_own_temporary_folder() -> None:
    assert tempfile.gettempdir() == os.environ["TMPDIR"]
    assert Path(tempfile.gettempdir()).name.startswith("temporary")
