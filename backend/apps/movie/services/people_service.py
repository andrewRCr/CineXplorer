"""PeopleService - TMDB people integration service.

this service provides people-related operations with dependency injection pattern,
encapsulating TMDB API interactions for discovering popular people, searching for
actors, directors, and other film industry professionals, and reading one person
with their films.

architecture:
- constructor injection of TMDBApiClient for testability
- methods return Pydantic schemas for type safety
- failures raise the domain exceptions that the API layer maps to responses.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import cast

from apps.core.exceptions import UpstreamError
from apps.core.tmdb_models.tmdb_responses import TMDBPersonDetail
from apps.core.types.api_types import TMDBParams
from apps.movie.schemas import (
    PersonDetailSchema,
    PersonFilmSchema,
    PersonListResponseSchema,
    WikipediaCreditSchema,
)
from apps.movie.services.base_service import BaseTMDBService
from apps.movie.services.tmdb_api_boundary.response_factories import (
    create_paginated_person_response_from_tmdb,
    handle_tmdb_api_error,
)

from .person_films import build_person_films, header_roles, known_for_ids
from .wikipedia_credit import split_wikipedia_credit


class PeopleService(BaseTMDBService):
    """service for TMDB people operations with dependency injection.

    this service handles people-related TMDB API interactions, providing
    methods for discovering popular people, searching for actors, directors,
    and other film industry professionals by name, and reading a person's page.

    inherits from BaseTMDBService for common DI pattern and logging.

    Example:
        # Production usage with factory
        from apps.movie.services.service_factory import get_people_service
        service = get_people_service()
        people = service.search_people("Tom Hanks")

        # Testing with mock client
        mock_client = MockTMDBApiClient()
        service = PeopleService(tmdb_client=mock_client)
        people = service.search_people("Tom Hanks")
    """

    def get_popular_people(self, page: int = 1) -> PersonListResponseSchema:
        """retrieve popular people (actors, directors, etc.) from TMDB

        Args:
            page: page number for pagination (default: 1)

        Returns:
            PersonListResponseSchema with popular people

        Raises:
            InvalidInputError or UpstreamError: if the request is refused or fails, or brings no data
            ValidationError: if the data has the wrong shape

        Example:
            service = PeopleService()
            result = service.get_popular_people(page=1)
            for person in result.results:
                print(f"{person.id}: {person.name} ({person.known_for_department})")
        """
        params: TMDBParams = {"page": page}
        response = self._tmdb_client.get("person/popular", cast(dict[str, object], params))
        result = self._get_validated_response(response, operation="get_popular_people", page=page)
        return create_paginated_person_response_from_tmdb(result)

    def search_people(self, query: str) -> PersonListResponseSchema:
        """search for people by name.

        for queries that are empty or less than 2 characters, returns an empty
        response without making an API call (TMDB API requirement).

        Args:
            query: search query string (minimum 2 characters for API call)

        Returns:
            PersonListResponseSchema with person search results

        Raises:
            InvalidInputError or UpstreamError: if the request is refused or fails, or brings no data
            ValidationError: if the data has the wrong shape

        Example:
            service = PeopleService()

            # Valid query
            result = service.search_people("Tom Hanks")
            print(f"Found {result.total_results} people")

            # Empty/short query returns empty response
            result = service.search_people("")
            assert result.total_results == 0
        """
        # return empty response for invalid queries (TMDB API requirement)
        if not query or len(query.strip()) < 2:
            return PersonListResponseSchema(page=1, total_pages=0, total_results=0, results=[])

        response = self._tmdb_client.get("search/person", {"query": query})
        result = self._get_validated_response(response, operation="search_people")

        # ensure we have results key for proper processing
        if "results" not in result:
            result["results"] = []

        return create_paginated_person_response_from_tmdb(result)

    def get_person(self, person_id: int) -> PersonDetailSchema:
        """read a person with their film credits in one TMDB request"""
        response = self._tmdb_client.get(
            f"person/{person_id}", {"append_to_response": "movie_credits"}
        )
        if not response.is_success():
            handle_tmdb_api_error(
                response, operation="get_person", lookup=True, person_id=person_id
            )

        try:
            person = TMDBPersonDetail.model_validate(response.get_json_data())
            if not person.name.strip():
                raise UpstreamError("Invalid person data from external API")
            films = build_person_films(person, today=datetime.now(UTC).date())
        except ValueError as error:
            raise UpstreamError("Invalid person data from external API") from error

        biography, wikipedia_credit = split_wikipedia_credit(person.biography or "")
        wikipedia = (
            WikipediaCreditSchema(
                article=wikipedia_credit.article, license_version=wikipedia_credit.license_version
            )
            if wikipedia_credit is not None
            else None
        )
        return PersonDetailSchema(
            id=person.id if person.id is not None else person_id,
            name=person.name,
            profile_path=person.profile_path,
            birthday=person.birthday,
            place_of_birth=person.place_of_birth,
            deathday=person.deathday,
            biography=biography,
            wikipedia=wikipedia,
            roles=header_roles(films),
            known_for=known_for_ids(films),
            films=[
                PersonFilmSchema.model_validate(
                    {
                        **film.movie.model_dump(),
                        "roles": film.roles,
                        "characters": film.characters,
                        "released": film.released,
                    }
                )
                for film in films
            ],
        )
