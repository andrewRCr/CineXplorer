"""store the cards every new demo draws on, so that no visitor waits for TMDB"""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.core.exceptions import DomainError
from apps.core.models import Movie
from apps.core.services.tmdb_api_client import TMDBApiClient
from apps.demo.sample import NEXT_UP, SAMPLE_FILMS, SampleFilm
from apps.movie.services.still_aim_service import StillAimService
from apps.movie.services.tmdb_api_boundary.response_factories import (
    handle_tmdb_api_error,
    movie_card_fields,
)


class Command(BaseCommand):
    help = (
        "Store the cards of the demo's films that have none or were never filled, and find where "
        "the subject is in the stills that can lead a demo's Home. Films that fail are named, and "
        "the command still succeeds, so that TMDB can't stop a deploy."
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
        filled = set(
            Movie.objects.filter(
                pk__in=[film.tmdb_id for film in SAMPLE_FILMS], refreshed_at__isnull=False
            ).values_list("pk", flat=True)
        )
        missing = [film for film in SAMPLE_FILMS if film.tmdb_id not in filled]
        failed = [film for film in missing if not self._store_card(film)]
        unaimed = [film for film in NEXT_UP if film not in failed and not self._has_aim(film)]

        self.stdout.write(f"Demo films stored: {len(missing) - len(failed)}")
        if failed:
            self.stderr.write(f"Demo films not stored: {_names(failed)}")
        if unaimed:
            self.stderr.write(f"Demo stills with no record: {_names(unaimed)}")

    def _store_card(self, film: SampleFilm) -> bool:
        """fetch and store a film's card, and say whether it worked"""
        try:
            response = self._tmdb_client.get_movie_details(film.tmdb_id)
            if not response.is_success():
                handle_tmdb_api_error(
                    response, "store_demo_film", lookup=True, tmdb_id=film.tmdb_id
                )
            card = movie_card_fields(response.get_json_data() or {})
        except DomainError:
            return False
        Movie.objects.update_or_create(
            tmdb_id=film.tmdb_id, defaults={**card, "refreshed_at": timezone.now()}
        )
        return True

    def _has_aim(self, film: SampleFilm) -> bool:
        """whether a stored film's still has a record, or TMDB has none, detecting a missing one"""
        backdrop_path = Movie.objects.get(pk=film.tmdb_id).backdrop_path
        return (
            not backdrop_path
            or self._still_aim_service.aim_for(backdrop_path, film.tmdb_id) is not None
        )


def _names(films: list[SampleFilm]) -> str:
    return ", ".join(f"{film.title} ({film.tmdb_id})" for film in films)
