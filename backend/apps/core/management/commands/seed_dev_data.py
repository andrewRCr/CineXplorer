"""create the development sign-in and the films it needs, and sync the tracked blacklist"""

from datetime import date

from allauth.account.models import EmailAddress
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.models import Movie
from apps.demo.sample import SAMPLE_FILMS

FIXTURE_FILMS = (
    (2000000001, "Library fixture one", date(2020, 1, 1)),
    (2000000002, "Library fixture two", date(2020, 1, 1)),
)


class Command(BaseCommand):
    """seed a fresh development database without changing an existing dev account"""

    help = "Create the development account and film cards, and sync the tracked blacklist"

    def handle(self, *args: object, **options: object) -> None:
        if settings.ENVIRONMENT != "development":
            raise CommandError("seed_dev_data runs only in development.")

        user_model = get_user_model()
        if (
            user_model.objects.filter(email__iexact="dev@example.com")
            .exclude(username="dev")
            .exists()
        ):
            raise CommandError("Cannot seed dev: dev@example.com is already used by another user.")

        with transaction.atomic():
            user, created = user_model.objects.get_or_create(
                username="dev", defaults={"email": "dev@example.com"}
            )
            if created:
                # this fixed credential is documented for development databases only
                user.set_password("cinexplorer-dev")
                user.save(update_fields=["password"])
                EmailAddress.objects.create(
                    user=user, email="dev@example.com", verified=True, primary=True
                )

        # a demo needs its films' cards. store_demo_films fills these in from TMDB.
        demo_films = ((film.tmdb_id, film.title, film.release_date) for film in SAMPLE_FILMS)
        for tmdb_id, title, release_date in (*FIXTURE_FILMS, *demo_films):
            Movie.objects.get_or_create(
                tmdb_id=tmdb_id, defaults={"title": title, "release_date": release_date}
            )

        self.stdout.write(
            "Created dev account." if created else "Dev account already exists; unchanged."
        )
        call_command("sync_blacklist", stdout=self.stdout)
