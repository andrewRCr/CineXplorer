"""core type definitions for the CineXplorer application.

this package provides type aliases, utilities, and infrastructure
for maintaining type safety across the application layers.
"""

from .api_types import TMDBParams, TMDBResponseData

__all__ = (
    "TMDBParams",
    "TMDBResponseData",
)
