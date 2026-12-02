"""TMDB API boundary layer.

this package handles transformation between application domain and TMDB API:
- query_params: building parameters FOR TMDB API requests
- response_factories: creating application schemas FROM TMDB API responses

import from canonical sources:
    from apps.movie.services.api_boundary import BrowseServiceParams
    from apps.movie.services.tmdb_api_boundary.response_factories import (
        create_movie_base_from_tmdb
    )
"""
