"""service layer parameter model - the data contract between API and services.

BrowseServiceParams defines the structured parameters that browse-family service layer
methods accept (discover_movies, get_now_playing_movies, get_upcoming_movies).
this is the canonical representation of filter/query parameters after HTTP parsing
and before service logic execution.

naming convention:
- backend: *ServiceParams (e.g., BrowseServiceParams, SearchServiceParams)
- frontend: *Params (e.g., BrowseParams, SearchParams)
- "browse" = our domain term, "discover" = TMDB's term (used only at TMDB boundary)

this model is used by:
- param_transformer: produces BrowseServiceParams from HTTP schemas
- query_params (tmdb_api_boundary): consumes BrowseServiceParams to build TMDB API params
- data_quality filters: reads filtering parameters like min_vote_count
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict

from ..data_quality.policy import VOTE_COUNT_THRESHOLD


class BrowseServiceParams(BaseModel):
    """service layer parameters for browse-family endpoints (discover, now-playing, upcoming).

    this Pydantic model provides:
    - runtime validation
    - attribute access (params.year_min) with IDE type awareness
    - extra="forbid" to catch typos at runtime
    - consistent pattern with Django Ninja schemas

    TMDB API params use underscore notation (Pythonic), converted to dot notation
    in get_tmdb_params() for TMDB API compatibility.
    """

    # TMDB API params
    sort_by: str | None = None
    genres: str | None = None
    keywords: str | None = None
    people: str | None = None
    year: int | None = None
    language: str | None = None  # original language filter (maps to with_original_language)
    vote_average_gte: float | None = None
    vote_average_lte: float | None = None
    vote_count_gte: int | None = None
    vote_count_lte: int | None = None
    release_date_gte: str | None = None
    release_date_lte: str | None = None
    certification: str | None = None
    certification_country: str | None = None
    region: str | None = None
    with_release_type: str | None = None

    # backend pagination state (not sent to TMDB API)
    tmdb_page_start: int | None = None

    # backend filtering params (not sent to TMDB API)
    year_min: int | None = None
    year_max: int | None = None
    rating_min: float | None = None
    rating_max: float | None = None
    min_vote_count: int | None = VOTE_COUNT_THRESHOLD  # None = disabled, int = threshold

    model_config = ConfigDict(extra="forbid")

    def get_tmdb_params(self) -> dict[str, str | int | float | bool]:
        """get TMDB API params with dot notation, excluding backend-only fields.

        converts underscore notation (Pythonic) to dot notation (TMDB API format)
        and excludes backend-only filtering parameters.

        Returns:
            dictionary ready for build_tmdb_params() with dot notation keys
        """
        # backend-only fields that shouldn't go to TMDB API
        backend_only = {
            "year_min",
            "year_max",
            "rating_min",
            "rating_max",
            "min_vote_count",
            "tmdb_page_start",
        }

        # map underscore to dot notation for TMDB API
        underscore_to_dot = {
            "vote_average_gte": "vote_average.gte",
            "vote_average_lte": "vote_average.lte",
            "vote_count_gte": "vote_count.gte",
            "vote_count_lte": "vote_count.lte",
            "release_date_gte": "release_date.gte",
            "release_date_lte": "release_date.lte",
        }

        result: dict[str, str | int | float | bool] = {}
        for key, value in self.model_dump(exclude_none=True).items():
            if key in backend_only:
                continue
            # convert to dot notation if needed
            output_key = underscore_to_dot.get(key, key)
            result[output_key] = value

        return result


__all__ = ["BrowseServiceParams"]
