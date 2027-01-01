"""Main Django Ninja API configuration for CineXplorer.

This module creates the central NinjaAPI instance with:
- Bearer JWT and provider-session authentication integration
- OpenAPI security schema documentation
- JSON error responses for domain, validation and unhandled errors
- Type-safe endpoint registration
"""

from __future__ import annotations

from django.conf import settings
from ninja import NinjaAPI

# import our native JWT authentication scheme
from apps.authentication.api import auth_router
from apps.authentication.auth_ninja import jwt_session_auth
from apps.core.api import core_router
from apps.core.api_errors import register_error_handlers
from apps.demo.api import demo_router
from apps.movie.api import genres_router, keywords_router, movies_router, people_router
from apps.user_movie_data.api import user_movie_data_router

# create the main NinjaAPI instance with native authentication
#
# CsrfProtectionMiddleware applies Django's token and Origin/Referer checks to
# unsafe requests, including public authentication and session-only API calls.
# cookie authentication leaves validation to that middleware.
api = NinjaAPI(
    title="CineXplorer API",
    version="1.0.0",
    description=(
        "A modern, type-safe API for the CineXplorer movie discovery application. "
        "Authentication uses Bearer access tokens in the Authorization header, "
        "with refresh tokens stored only in HTTP-only cookies, and falls back "
        "to Django sessions for Google and GitHub sign-in."
    ),
    # the docs page runs scripts from a CDN, and any script on the site's origin can read the
    # access token in Web storage, so deployed sites don't serve the page
    docs_url="/docs" if settings.ENVIRONMENT == "development" else None,
    openapi_url="/openapi.json",
    auth=jwt_session_auth,  # global authentication scheme
)

# every error reaches the client as JSON: {"detail": ..., "code": ...}
register_error_handlers(api)

# add app routers
# register authentication router (no auth prefix)
# endpoints: /api/register/, /api/token/, etc
api.add_router("", auth_router)

# register core endpoints (logging, health checks)
# endpoints: /api/logs/, /api/logs/health/
api.add_router("", core_router)

# register movie-related routers with clean URL structure
api.add_router("/movies", movies_router)
api.add_router("/genres", genres_router)
api.add_router("/keywords", keywords_router)
api.add_router("/people", people_router)
api.add_router("/user-movie-data", user_movie_data_router)

# the public start of a demo account: /api/demo/
api.add_router("/demo", demo_router)
