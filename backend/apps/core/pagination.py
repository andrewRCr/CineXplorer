"""pagination helper functions for Django QuerySets.

this module provides reusable pagination utilities for standardizing
pagination across all API endpoints in the application.

**design principles:**
- pure functions: no side effects, returns new data structures
- type safety: full type annotations, no `Any` usage
- TMDB-style pagination: consistent with TMDB API response format
- bounds validation: defensive input handling with sensible defaults

**usage example:**
    from apps.core.pagination import paginate_queryset
    from apps.core.models import Movie

    # get paginated results
    queryset = Movie.objects.all().order_by('-release_date')
    paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=20)

    # use results
    movies = list(paginated_qs)
    print(f"Page {metadata['page']} of {metadata['total_pages']}")
    print(f"Total results: {metadata['total_results']}")

**pagination metadata format:**
    {
        'page': int,           # current page number (1-indexed)
        'total_pages': int,    # total number of pages
        'total_results': int,  # total number of items across all pages
    }
"""

from __future__ import annotations

import math
from typing import TYPE_CHECKING, TypedDict

if TYPE_CHECKING:
    from django.db.models import Model, QuerySet


class PaginationMetadata(TypedDict):
    """type definition for pagination metadata dictionary

    Attributes:
        page: current page number (1-indexed)
        total_pages: total number of pages available
        total_results: total number of items across all pages
    """

    page: int
    total_pages: int
    total_results: int


# pagination constants
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100
MIN_PAGE_SIZE = 1


def paginate_queryset[ModelT: "Model"](
    queryset: QuerySet[ModelT], page: int, page_size: int | None = None
) -> tuple[QuerySet[ModelT], PaginationMetadata]:
    """paginate a Django QuerySet and return results with metadata.

    this function provides TMDB-style pagination for any Django QuerySet,
    handling bounds validation, page size limits, and metadata calculation.

    **input validation:**
    - page < 1: defaults to page 1
    - page_size < 1: defaults to DEFAULT_PAGE_SIZE (20)
    - page_size > MAX_PAGE_SIZE: clamped to MAX_PAGE_SIZE (100)
    - page > total_pages: returns empty QuerySet with valid metadata

    **pagination behavior:**
    - pages are 1-indexed (first page is page=1)
    - empty QuerySets return valid metadata (total_pages=0, total_results=0)
    - QuerySet ordering is preserved
    - QuerySet optimizations (select_related, prefetch_related) are preserved

    Args:
        queryset: Django QuerySet to paginate (any model)
        page: page number to retrieve (1-indexed, < 1 defaults to 1)
        page_size: number of items per page (optional, defaults to 20,
                   clamped to 1-100 range)

    Returns:
        tuple of:
        - QuerySet slice for the requested page (may be empty)
        - PaginationMetadata dict with page info

    Examples:
        >>> # basic pagination
        >>> qs = Movie.objects.all()
        >>> movies, meta = paginate_queryset(qs, page=1)
        >>> print(meta)
        {'page': 1, 'total_pages': 5, 'total_results': 100}

        >>> # custom page size
        >>> movies, meta = paginate_queryset(qs, page=2, page_size=10)
        >>> print(meta)
        {'page': 2, 'total_pages': 10, 'total_results': 100}

        >>> # page beyond available results
        >>> movies, meta = paginate_queryset(qs, page=999)
        >>> print(movies.count())  # 0
        >>> print(meta["total_pages"])  # 5

        >>> # empty QuerySet
        >>> empty_qs = Movie.objects.filter(tmdb_id=999999)
        >>> movies, meta = paginate_queryset(empty_qs, page=1)
        >>> print(meta)
        {'page': 1, 'total_pages': 0, 'total_results': 0}

    Notes:
        - this function does NOT execute the QuerySet - it returns a sliced
          QuerySet that will be executed when evaluated
        - preserves all QuerySet optimizations (select_related, etc.)
        - safe for use with filtered, ordered, or annotated QuerySets
    """
    # validate and normalize page_size
    if page_size is None or page_size < MIN_PAGE_SIZE:
        page_size = DEFAULT_PAGE_SIZE
    elif page_size > MAX_PAGE_SIZE:
        page_size = MAX_PAGE_SIZE

    # validate and normalize page number
    if page < 1:
        page = 1

    # get total count (this executes a COUNT query)
    total_results = queryset.count()

    # calculate total pages (ceiling division)
    total_pages = math.ceil(total_results / page_size) if total_results > 0 else 0

    # calculate slice boundaries
    start_index = (page - 1) * page_size
    end_index = start_index + page_size

    # slice the QuerySet.
    # note: if page > total_pages, this returns an empty QuerySet (valid behavior).
    paginated_qs = queryset[start_index:end_index]

    # build metadata
    metadata: PaginationMetadata = {
        "page": page,
        "total_pages": total_pages,
        "total_results": total_results,
    }

    return paginated_qs, metadata
