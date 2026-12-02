"""service layer parameter model for search endpoint.

SearchServiceParams defines the structured parameters that the search_movies()
service method accepts. this is the canonical representation of search filter
parameters after HTTP parsing and before service logic execution.

naming convention:
- backend: *ServiceParams (e.g., BrowseServiceParams, SearchServiceParams)
- frontend: *Params (e.g., BrowseParams, SearchParams)
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class SearchServiceParams(BaseModel):
    """service layer parameters for search endpoint.

    this Pydantic model provides:
    - runtime validation
    - attribute access (params.query) with IDE type awareness
    - extra="forbid" to catch typos at runtime
    - satisfies HashableParams Protocol for DeduplicationTracker

    unlike BrowseServiceParams, search doesn't use TMDB filter params -
    TMDB search only accepts query string. all filtering is backend-only.
    """

    # required: search query
    query: str

    # pagination cursor (used by buffer mechanism, not sent to TMDB API)
    tmdb_page_start: int | None = None

    # backend filtering params (not sent to TMDB API - search only accepts query)
    year_min: int | None = None
    year_max: int | None = None
    rating_min: float | None = None
    rating_max: float | None = None

    model_config = ConfigDict(extra="forbid")


__all__ = ["SearchServiceParams"]
