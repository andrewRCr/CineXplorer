"""centralized mock target paths for movie app tests.

this module provides constants for commonly-mocked module paths,
eliminating string duplication across test files and ensuring
path updates only need to happen in one place.

usage:
    from apps.movie.tests.mock_paths import TMDB_CLIENT_GET

    @patch(TMDB_CLIENT_GET)
    def test_something(mock_get):
        ...
"""

# =============================================================================
# TMDB API client paths
# =============================================================================

# core TMDB client methods (used by movie service layer)
TMDB_CLIENT_GET = "apps.core.services.tmdb_api_client.TMDBApiClient.get"
TMDB_CLIENT_GET_MOVIE_DETAILS = (
    "apps.core.services.tmdb_api_client.TMDBApiClient.get_movie_details"
)

# =============================================================================
# data quality / filtering paths
# =============================================================================

# blacklist filtering
BLACKLIST_CACHE = "apps.movie.services.data_quality.filters.cache"

# deduplication tracker
DEDUP_GET_CLIENT = "apps.movie.services.deduplication_tracker.get_atomic_set_client"
