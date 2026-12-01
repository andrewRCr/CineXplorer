"""TMDB API parameter building.

this module handles the conversion of BrowseServiceParams to TMDB API parameters,
including parameter name mapping and type preservation logic.

pipeline position:
    HTTP Request → [param_transformer] → BrowseServiceParams → [query_params] → TMDB API
                                                                ^^^^^^^^^^^^^^^^
                                                                this module (step 2 of 2)

for HTTP → BrowseServiceParams transformation, see api_boundary.param_transformer.

parameter flow reference (HTTP → BrowseServiceParams → TMDB API):
    ┌──────────────────────────────────────────────────────────────────────────────────┐
    │ HTTP Param           │ BrowseServiceParams Field │ TMDB API Param              │
    ├──────────────────────────────────────────────────────────────────────────────────┤
    │ sort_by              │ sort_by                   │ sort_by                     │
    │ genres / with_genres │ genres                    │ with_genres                 │
    │ release_date_gte     │ release_date_gte          │ primary_release_date.gte    │
    │ release_date_lte     │ release_date_lte          │ primary_release_date.lte    │
    │ vote_average_gte     │ vote_average_gte          │ vote_average.gte            │
    │ vote_average_lte     │ vote_average_lte          │ vote_average.lte            │
    │ vote_count_gte       │ vote_count_gte            │ vote_count.gte              │
    │ language             │ language                  │ with_original_language      │
    │ certification        │ certification             │ certification               │
    │ certification_country│ certification_country     │ certification_country       │
    │ year                 │ year                      │ year                        │
    └──────────────────────────────────────────────────────────────────────────────────┘

    derived parameters (computed in param_transformer):
    ┌──────────────────────────────────────────────────────────────────────────────────┐
    │ Source HTTP          │ Derived BrowseServiceParam │ Purpose                     │
    ├──────────────────────────────────────────────────────────────────────────────────┤
    │ release_date_gte     │ year_min                   │ Backend year filtering      │
    │ release_date_lte     │ year_max                   │ Backend year filtering      │
    │ vote_average_gte     │ rating_min                 │ Backend rating filtering    │
    │ vote_average_lte     │ rating_max                 │ Backend rating filtering    │
    │ (computed)           │ min_vote_count             │ VoteCountPolicy threshold   │
    └──────────────────────────────────────────────────────────────────────────────────┘
"""

from __future__ import annotations

from collections.abc import Mapping

from ..data_quality.policy import VOTE_COUNT_THRESHOLD

# note: BrowseServiceParams imported here for internal use only.
# external code should import from .api_boundary (canonical source).
__all__ = ["NUMERIC_PARAMS", "PARAM_MAPPING", "build_tmdb_params"]

# parameter mapping: service parameter names (dot notation) → TMDB API parameter names
# single source of truth for BrowseServiceParams → TMDB API param transformations
PARAM_MAPPING: dict[str, str] = {
    "sort_by": "sort_by",
    "genres": "with_genres",
    "year": "year",
    "vote_average.gte": "vote_average.gte",
    "vote_average.lte": "vote_average.lte",
    "vote_count.gte": "vote_count.gte",
    "vote_count.lte": "vote_count.lte",
    "keywords": "with_keywords",
    "people": "with_people",
    "release_date.gte": "primary_release_date.gte",
    "release_date.lte": "primary_release_date.lte",
    "certification": "certification",
    "certification_country": "certification_country",
    "with_release_type": "with_release_type",
    "region": "region",
    "tmdb_page_start": "tmdb_page_start",
    "language": "with_original_language",  # filter by movie's original language
}

# numeric parameters that should preserve type (not convert to string)
# used during filter mapping to TMDB API parameters
# only dot notation needed since service layer uses dot notation exclusively
NUMERIC_PARAMS: frozenset[str] = frozenset(
    [
        "year",
        "primary_release_year",
        "vote_average.gte",
        "vote_average.lte",
        "vote_count.gte",
        "vote_count.lte",
        "runtime.gte",
        "runtime.lte",
    ]
)


def _apply_mapped_filters(
    params: dict[str, str | int | float | bool | None],
    filters: Mapping[str, str | int | float | bool | None],
) -> None:
    """map provided filters while preserving numeric values"""
    # apply filters using module-level mapping constants
    for param_name, tmdb_param in PARAM_MAPPING.items():
        if param_name in filters and filters[param_name] is not None:
            # preserve data types for numeric parameters, convert others to string
            if param_name in NUMERIC_PARAMS:
                params[tmdb_param] = filters[param_name]
            else:
                params[tmdb_param] = str(filters[param_name])


def build_tmdb_params(
    page: int,
    rating_min: float | None = None,
    rating_max: float | None = None,
    min_vote_count: int | None = None,
    **filters: str | int | float | bool | None,
) -> dict[str, str | int | float | bool | None]:
    """build TMDB API parameters from service-layer filters.

    converts service parameter names to TMDB API parameter names, preserves
    numeric types for appropriate parameters, and adds default values.

    Args:
        page: page number for pagination
        rating_min: minimum rating (inclusive), added to TMDB params for first-pass filtering
        rating_max: maximum rating (inclusive), added to TMDB params for first-pass filtering
        min_vote_count: minimum vote count threshold for TMDB first-pass filtering.
            should match the backend filter threshold from VoteCountPolicy.
            if None, a fallback is used for rating sorts (VOTE_COUNT_THRESHOLD).
        **filters: discovery filters using service parameter names:
            - sort_by: sort order (popularity.desc, release_date.desc, etc.)
            - genres: comma-separated genre IDs
            - year: release year
            - vote_average_gte/lte: rating range
            - keywords: comma-separated keyword IDs
            - people: comma-separated person IDs
            - release_date_gte/lte: release date range (mapped to primary_release_date)
            - with_release_type: release type (2|3 for theatrical)
            - certification: certification rating

    Returns:
        dictionary of TMDB API parameters ready for API call

    Example:
        >>> params = build_tmdb_params(
        ...     page=1, rating_min=7.0, genres="28,12", sort_by="popularity.desc"
        ... )
        >>> params["with_genres"]
        '28,12'
        >>> params["vote_average.gte"]
        7.0

    Note:
        region parameter is NOT included - incompatible with primary_release_date filters
        per TMDB API research (see research-tmdb-api-date-filtering.md)
    """
    # build TMDB API parameters
    # start as mutable dict for construction, will be passed as TMDBParams (immutable Mapping)
    params: dict[str, str | int | float | bool | None] = {
        "include_adult": False,
        "include_video": False,
        "language": "en-US",
        # NOTE: 'region' parameter is NOT compatible with primary_release_date filters
        # when region is specified with primary_release_date, TMDB's behavior becomes
        # undefined - it may ignore date filters or check ALL release dates worldwide.
        # see: TMDB API research (external-research-analyst, 2025-10-27)
        # for year-based filtering, we use primary_release_date without region.
        "page": page,
    }

    _apply_mapped_filters(params, filters)

    # set default sort if not specified
    if "sort_by" not in params:
        params["sort_by"] = "popularity.desc"

    # fix TMDB API bug: release_date sort doesn't work correctly with date range filters.
    # TMDB sorts by earliest regional release date globally, not the displayed release_date.
    # using primary_release_date sort instead produces correct, consistent ordering.
    # see: https://www.themoviedb.org/talk/59d3f79ec3a3684561005cd5
    if params.get("sort_by") == "release_date.asc":
        params["sort_by"] = "primary_release_date.asc"
    elif params.get("sort_by") == "release_date.desc":
        params["sort_by"] = "primary_release_date.desc"

    # add rating filters to TMDB params for first-pass filtering.
    # this prevents excessive backend filtering and buffer page fetching.
    if rating_min is not None:
        params["vote_average.gte"] = rating_min
    if rating_max is not None:
        params["vote_average.lte"] = rating_max

    # set vote_count.gte to match backend filter threshold for consistency.
    # this ensures TMDB sends movies that will pass our backend vote count filter,
    # preventing excessive filtering that causes page underfill.
    # priority: explicit min_vote_count > fallback for rating sorts.
    if min_vote_count is not None and "vote_count.gte" not in params:
        params["vote_count.gte"] = min_vote_count
    elif (
        isinstance(params.get("sort_by", ""), str)
        and "vote_average" in str(params.get("sort_by", ""))
        and "vote_count.gte" not in params
    ):
        # fallback: rating sorts need some threshold even if min_vote_count not provided
        params["vote_count.gte"] = VOTE_COUNT_THRESHOLD

    return params
