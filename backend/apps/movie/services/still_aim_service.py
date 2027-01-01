"""find and remember where each film still's subject is"""

from __future__ import annotations

import logging
import os
import time
from contextlib import suppress

from django.core.cache import cache
from django.db.models import OuterRef, QuerySet, Subquery
from django.db.models.functions import JSONObject
from redis.exceptions import RedisError

from apps.movie.models import StillAim
from apps.movie.still_aim.detector import find_subject
from apps.movie.still_aim.lock import detection_lock

from .tmdb_image_client import StillConnectionError, StillDeadlineExceededError, TMDBImageClient

logger = logging.getLogger("cinexplorer.movie")

PATH_MAX = 255
_STILL_HOST_PAUSED_KEY = "movie:still-host-paused"
_STILL_HOST_PAUSE_SECONDS = 60


def _still_host_paused() -> bool:
    """use the shared pause when Redis can answer"""
    try:
        return cache.get(_STILL_HOST_PAUSED_KEY) is True
    except RedisError:
        return False


def stored_stills(path_field: str) -> QuerySet[StillAim]:
    """match an outer query's rows to their stills' records, by the path in the named field"""
    return StillAim.objects.filter(backdrop_path=OuterRef(path_field))


def stored_aim(path_field: str) -> Subquery:
    """annotate an outer query's rows with their stills' aims, as the API sends them

    the value is null for a row with no still, no record or a record with no aim. nothing is
    downloaded or detected.
    """
    aim = JSONObject(x="aim_x", y="aim_y", aspect="aspect_ratio")
    return Subquery(stored_stills(path_field).filter(aim_x__isnull=False).values(value=aim))


class StillAimService:
    """returns a still's record, detecting its subject when there is none.

    the aim is an extra: whatever goes wrong in finding it is logged and leaves the still without a
    record. a connection failure or timeout pauses new downloads across workers for a minute.

    Args:
        image_client: downloads the stills; tests replace it
    """

    def __init__(self, image_client: TMDBImageClient | None = None) -> None:
        self._image_client = image_client if image_client is not None else TMDBImageClient()

    def aim_for(self, backdrop_path: str | None, tmdb_id: int) -> StillAim | None:
        """return the still's record, or nothing when it has no still or none could be made

        a miss takes at most 3 seconds to download the still and 1 to wait for the lock, then the
        detection.

        Args:
            backdrop_path: the still's TMDB path, if the film has one
            tmdb_id: the film's TMDB ID, which the log names in place of the path
        """
        if not backdrop_path or len(backdrop_path) > PATH_MAX:
            return None
        try:
            record = _stored(backdrop_path)
            if record is not None or _still_host_paused():
                return record
            return self._detect(backdrop_path, tmdb_id)
        except Exception as error:
            # only the type: the message can quote the still's address
            logger.error(
                "Still aim failed | tmdb_id=%d error_type=%s", tmdb_id, type(error).__name__
            )
            return None

    def _detect(self, backdrop_path: str, tmdb_id: int) -> StillAim:
        started = time.monotonic()
        try:
            image = self._image_client.get_still(backdrop_path)
        except (StillConnectionError, StillDeadlineExceededError):
            # failures from concurrent downloads keep the first pause's expiry
            with suppress(RedisError):
                cache.add(_STILL_HOST_PAUSED_KEY, True, timeout=_STILL_HOST_PAUSE_SECONDS)
            raise
        downloaded = time.monotonic()
        with detection_lock():
            locked = time.monotonic()
            # another caller may have stored it during the wait
            record = _stored(backdrop_path)
            if record is not None:
                return record
            subject = find_subject(image)
            record, _ = StillAim.objects.get_or_create(
                backdrop_path=backdrop_path,
                defaults={
                    "aim_x": subject.aim.x if subject.aim else None,
                    "aim_y": subject.aim.y if subject.aim else None,
                    "aspect_ratio": subject.aspect_ratio,
                },
            )
            detected = time.monotonic()
        logger.info(
            "Still aim detected | tmdb_id=%d pid=%d download_ms=%d wait_ms=%d detect_ms=%d",
            tmdb_id,
            os.getpid(),
            (downloaded - started) * 1000,
            (locked - downloaded) * 1000,
            (detected - locked) * 1000,
        )
        return record


def _stored(backdrop_path: str) -> StillAim | None:
    return StillAim.objects.filter(backdrop_path=backdrop_path).first()
