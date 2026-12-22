"""refresh stored movie cards and still aims within a bounded nightly run"""

from __future__ import annotations

import logging
import time
from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db.models import Exists, F, Min, Q
from django.utils import timezone

from apps.core.exceptions import DomainError
from apps.core.models import Movie
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.movie.models import StillAim
from apps.movie.services.still_aim_service import StillAimService, stored_stills
from apps.movie.services.tmdb_api_boundary.response_factories import (
    handle_tmdb_api_error,
    movie_card_fields,
)

logger = logging.getLogger(__name__)

RUN_SECONDS = 20 * 60
# the most a detection takes: 3 seconds to download, 1 for the lock and 1 to load and run
DETECTION_SECONDS = 5
# TMDB lets nothing obtained from it be kept for over six months; this leaves time for failed runs
AIM_LIFE = timedelta(days=120)


class Command(BaseCommand):
    help = (
        "Delete still aims older than four months, refresh stored movie cards for up to 20 "
        "minutes, find the missing aims of listed films in the time left, and report cards older "
        "than seven days."
    )

    def __init__(
        self,
        tmdb_client: TMDBApiClient | None = None,
        still_aim_service: StillAimService | None = None,
    ) -> None:
        super().__init__()
        self._tmdb_client = tmdb_client if tmdb_client is not None else TMDBApiClient()
        self._still_aim_service = (
            still_aim_service if still_aim_service is not None else StillAimService()
        )

    def handle(self, *args: object, **options: object) -> None:
        started = time.monotonic()
        # first, so that neither a failing card nor the stale report can keep an old record
        StillAim.objects.filter(created_at__lt=timezone.now() - AIM_LIFE).delete()
        cards = self._refresh_cards(started)
        unaimed = self._find_aims(started)
        # after the stills' log lines, since maintenance keeps only the end of a failed run
        self.stdout.write(cards)
        self.stdout.write(f"Listed stills without a record: {unaimed}")
        self._report_stale_cards()

    def _refresh_cards(self, started: float) -> str:
        """refresh the oldest cards while time remains, and return the totals to print"""
        refreshed = failed = 0
        movie_ids = Movie.objects.order_by(
            F("refreshed_at").asc(nulls_first=True), "tmdb_id"
        ).values_list("tmdb_id", flat=True)
        for tmdb_id in movie_ids.iterator(chunk_size=200):
            if time.monotonic() - started >= RUN_SECONDS:
                break
            try:
                response = self._tmdb_client.get_movie_details(tmdb_id)
                if not response.is_success():
                    handle_tmdb_api_error(
                        response, "refresh_movie_card", lookup=True, tmdb_id=tmdb_id
                    )
                card = movie_card_fields(response.get_json_data() or {})
                now = timezone.now()
                refreshed += Movie.objects.filter(tmdb_id=tmdb_id).update(
                    **card, refreshed_at=now, updated_at=now
                )
            except DomainError:
                failed += 1
                logger.exception("Movie card refresh failed for TMDB ID %d", tmdb_id)
        return f"Refreshed: {refreshed}; failed: {failed}"

    def _find_aims(self, started: float) -> int | str:
        """detect listed films' stills that have no record, and count those left without one"""
        # each still once, by the first of its films, however many users list them
        missing = (
            Movie.objects.filter(
                ~Exists(stored_stills("backdrop_path")),
                user_movie_data__user_on_watchlist=True,
                backdrop_path__gt="",
            )
            .values("backdrop_path")
            .annotate(first_film=Min("tmdb_id"))
            .order_by("first_film")
        )
        try:
            for backdrop_path, tmdb_id in list(missing.values_list("backdrop_path", "first_film")):
                if time.monotonic() - started > RUN_SECONDS - DETECTION_SECONDS:
                    break
                self._still_aim_service.aim_for(backdrop_path, tmdb_id)
            return missing.count()
        except Exception as error:  # noqa: BLE001 - the stale report must still run
            # only the type: the message can quote a still's address
            logger.error("Finding still aims failed: %s", type(error).__name__)  # noqa: TRY400
            return "unavailable"

    def _report_stale_cards(self) -> None:
        stale_ids = list(
            Movie.objects.filter(
                Q(refreshed_at__isnull=True)
                | Q(refreshed_at__lt=timezone.now() - timedelta(days=7))
            )
            .order_by("tmdb_id")
            .values_list("tmdb_id", flat=True)
        )
        if stale_ids:
            raise CommandError(
                "Stale TMDB IDs: " + ", ".join(str(tmdb_id) for tmdb_id in stale_ids)
            )
