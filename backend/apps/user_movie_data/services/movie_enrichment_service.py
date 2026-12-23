"""attach a user's stored movie state through one bulk query"""

from __future__ import annotations

from django.contrib.auth.models import AbstractBaseUser

from apps.movie.schemas import MovieListItemSchema, UserMovieDataSchema
from apps.user_movie_data.models import UserMovieData


class MovieEnrichmentService:
    """return new movie schemas enriched from the requesting user's rows"""

    def enrich_movies_with_user_movie_data[MovieItem: MovieListItemSchema = MovieListItemSchema](
        self, movies: list[MovieItem], user: AbstractBaseUser | None
    ) -> list[MovieItem]:
        """enrich movie schemas with user movie data.

        for authenticated users, this method bulk-queries UserMovieData records
        and copies the input schemas with the user_movie_data field
        populated. for unauthenticated users, returns movies unchanged
        (user_movie_data field remains None).

        this method follows functional programming principles by NOT mutating
        input data. it returns new instances, leaving the original list and
        movie objects unchanged.

        the method uses efficient bulk querying to avoid N+1 query problems:
        - single database query fetches all UserMovieData for the user and movie set
        - O(n) mapping builds lookup dictionary by tmdb_id
        - O(n) copy operation creates new enriched instances

        Args:
            movies: list of movie schemas to enrich (typically from TMDB API)
            user: authenticated user or None for unauthenticated requests

        Returns:
            list of movie schemas with user_movie_data field populated.
            for unauthenticated users, returns input list unchanged.
            for authenticated users, returns NEW list with NEW enriched instances.

        type safety:
            uses AbstractBaseUser (not Any) for maximum type safety. Django ORM
            field access benefits from django-types stub inference. Pydantic
            schemas (MovieListItemSchema, UserMovieDataSchema) provide runtime
            validation at API boundaries via Django Ninja.

        performance:
            - unauthenticated: O(1) - immediate return
            - authenticated with N movies: O(N) - single query + linear copy
            - no N+1 queries regardless of movie count
        """
        # early return for unauthenticated users - no enrichment needed
        if user is None:
            return movies

        # early return for empty movie list - nothing to enrich
        if not movies:
            return movies

        # extract all tmdb_ids from the movie list
        tmdb_ids = [movie.tmdb_id for movie in movies]

        records = (
            UserMovieData.objects.get_queryset()
            .for_user(user)
            .for_movies(tmdb_ids)
            .with_log_summary()
        )
        user_data_map = {
            record.movie.tmdb_id: record for record in records.select_related("movie")
        }

        # create new enriched movie instances (non-mutating approach)
        enriched_movies: list[MovieItem] = []
        for movie in movies:
            user_movie_data = user_data_map.get(movie.tmdb_id)

            if user_movie_data is not None:
                # create new instance with user data populated.
                # use model_copy() to preserve all fields from original.
                enriched_movie = movie.model_copy(
                    update={"user_movie_data": UserMovieDataSchema.from_record(user_movie_data)}
                )
                enriched_movies.append(enriched_movie)
            else:
                # no user data: create copy without enrichment.
                # this ensures we return new instances even when no enrichment occurs.
                enriched_movies.append(movie.model_copy())

        return enriched_movies


__all__ = ["MovieEnrichmentService"]
