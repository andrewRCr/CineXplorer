"""data quality filters for TMDB API responses.

this module provides the filter implementations that apply policies defined in
policy.py. these are "second pass" filters applied to TMDB responses, distinct
from TMDB query parameters (first pass) in tmdb_api_boundary/query_params.py.

architecture:
    policy.py - defines "what" and "why" (rules, thresholds, rationale)
    filters.py - implements "how" (list filtering operations)

TMDB API quirks addressed:
    - year filtering: TMDB sometimes returns movies from wrong decades
    - rating filtering: TMDB returns movies with 0.0 ratings despite filters
    - language mislabeling: TMDB has films with wrong original_language tags
    - runtime filtering: NOT SUPPORTED (requires individual movie detail fetches)

filter pipeline (applied in apply_data_quality_filters):
    1. language script filter (on TMDBMovieBase, before conversion)
    2. blacklist filtering (content policy - exclude specific TMDB IDs)
    3. completeness filter (always enabled - basic quality requirement)
    4. year filtering (always enabled for historical validation)
    5. rating filtering with vote threshold.
"""

from __future__ import annotations

import logging
import re

from django.core.cache import cache
from pydantic import ValidationError

from apps.core.tmdb_models.tmdb_responses import TMDBMovieBase
from apps.movie.schemas import MovieListItemSchema

from .policy import (
    EARLIEST_VALID_RELEASE_YEAR,
    VOTE_COUNT_THRESHOLD,
    CompletenessPolicy,
)

logger = logging.getLogger("cinexplorer.tmdb")

__all__ = [
    "LATIN_SCRIPT_LANGUAGES",
    "apply_data_quality_filters",
    "contains_non_latin_script",
    "filter_movies_by_blacklist",
    "filter_movies_by_completeness",
    "filter_movies_by_language_script",
    "filter_movies_by_rating",
    "filter_movies_by_year",
    "filter_non_visual_content",
    "get_blacklisted_ids",
    "to_movie_list_item",
]

# ============================================================================
# constants
# ============================================================================

# cache settings for blacklisted movie IDs
BLACKLIST_CACHE_KEY = "movie_blacklist_ids"
BLACKLIST_CACHE_TIMEOUT = 300  # 5 minutes

# languages that use Latin script. when filtering for these languages, we expect
# original_title to be in Latin characters. CJK characters indicate mislabeling.
# matches frontend sortOptionFiltering.ts LATIN_SCRIPT_LANGUAGES.
LATIN_SCRIPT_LANGUAGES: frozenset[str] = frozenset(
    [
        "en",  # English
        "es",  # Spanish
        "fr",  # French
        "de",  # German
        "it",  # Italian
        "pt",  # Portuguese
        "nl",  # Dutch
        "sv",  # Swedish
        "da",  # Danish
        "no",  # Norwegian
        "fi",  # Finnish
        "pl",  # Polish
        "tr",  # Turkish
        "id",  # Indonesian
        "ms",  # Malay
        "vi",  # Vietnamese (uses Latin with diacritics)
        "tl",  # Tagalog/Filipino
    ]
)

# regex pattern for non-Latin scripts that indicate language mislabeling
# when a film is tagged as a Latin-script language (English, Spanish, etc.)
# but has these characters in original_title, it's likely mislabeled
_NON_LATIN_SCRIPT_PATTERN = re.compile(
    r"["
    # Chinese, Japanese and Korean scripts
    r"\u3000-\u303f"  # CJK symbols and punctuation
    r"\u3040-\u309f"  # Hiragana
    r"\u30a0-\u30ff"  # Katakana
    r"\u4e00-\u9fff"  # CJK unified ideographs
    r"\uac00-\ud7af"  # Hangul syllables
    r"\uff00-\uffef"  # halfwidth and fullwidth forms
    # South Asian scripts (Indic)
    r"\u0900-\u097f"  # Devanagari (Hindi, Marathi, Sanskrit)
    r"\u0980-\u09ff"  # Bengali
    r"\u0a80-\u0aff"  # Gujarati
    r"\u0b00-\u0b7f"  # Oriya
    r"\u0b80-\u0bff"  # Tamil
    r"\u0c00-\u0c7f"  # Telugu
    r"\u0c80-\u0cff"  # Kannada
    r"\u0d00-\u0d7f"  # Malayalam
    r"\u0d80-\u0dff"  # Sinhalese
    # Southeast Asian scripts
    r"\u0e00-\u0e7f"  # Thai
    r"\u0e80-\u0eff"  # Lao
    r"\u1000-\u109f"  # Myanmar (Burmese)
    # Middle Eastern scripts
    r"\u0600-\u06ff"  # Arabic
    r"\u0590-\u05ff"  # Hebrew
    # European non-Latin scripts
    r"\u0370-\u03ff"  # Greek
    r"\u0400-\u04ff"  # Cyrillic (Russian, Ukrainian, etc.)
    r"\u0530-\u058f"  # Armenian
    r"\u10a0-\u10ff"  # Georgian
    r"]"
)


# ============================================================================
# utility functions
# ============================================================================


def contains_non_latin_script(text: str | None) -> bool:
    """check if text contains non-Latin script characters.

    used to detect language mislabeling - if a film is tagged as a Latin-script
    language but has non-Latin characters in its original_title, it's likely
    mislabeled (e.g., Thai film tagged as English).

    detects scripts from major film industries:
    - CJK: Chinese, Japanese, Korean
    - South Asian: Devanagari, Bengali, Gujarati, Oriya, Tamil, Telugu, Kannada,
      Malayalam, Sinhalese
    - Southeast Asian: Thai, Lao, Myanmar
    - Middle Eastern: Arabic, Hebrew
    - European non-Latin: Greek, Cyrillic, Armenian, Georgian

    Args:
        text: string to check, or None

    Returns:
        True if text contains any non-Latin script characters, False otherwise
    """
    if not text:
        return False
    return bool(_NON_LATIN_SCRIPT_PATTERN.search(text))


# ============================================================================
# orchestration function (main entry point)
# ============================================================================


def to_movie_list_item(movie: TMDBMovieBase) -> MovieListItemSchema:
    """treat a malformed release date as missing so the year filter can exclude the film"""
    movie_dict = movie.model_dump()
    movie_dict["tmdb_id"] = movie_dict.pop("id")
    movie_dict["release_date"] = movie.release_date or None
    try:
        return MovieListItemSchema.model_validate(movie_dict)
    except ValidationError as error:
        if any(issue["loc"] != ("release_date",) for issue in error.errors(include_input=False)):
            raise
        logger.warning("Invalid TMDB list release date", extra={"tmdb_id": movie.id})
        movie_dict["release_date"] = None
        return MovieListItemSchema.model_validate(movie_dict)


def apply_data_quality_filters(
    movies: list[TMDBMovieBase],
    year_min: int | None = None,
    year_max: int | None = None,
    rating_min: float | None = None,
    rating_max: float | None = None,
    min_vote_count: int | None = VOTE_COUNT_THRESHOLD,
    language_filter: str | None = None,
) -> list[MovieListItemSchema]:
    """apply all data quality filters to TMDB movie list.

    this is the main orchestration function for second-pass filtering. it converts
    TMDB response models to application schemas and applies the full filter pipeline.

    Args:
        movies: list of TMDBMovieBase objects from API response
        year_min: minimum release year (inclusive), None for no lower bound
        year_max: maximum release year (inclusive), None for no upper bound
        rating_min: minimum rating (inclusive), None for no lower bound
        rating_max: maximum rating (inclusive), None for no upper bound
        min_vote_count: minimum vote count threshold. None to skip vote filtering.
            default: VOTE_COUNT_THRESHOLD (3 - moderate tier).
        language_filter: language code user filtered by (e.g., "en"). used to detect
            mislabeled content where original_title script doesn't match language.

    Returns:
        filtered list of MovieListItemSchema objects matching all criteria

    pipeline order:
        1. language script filter - detect mislabeled content (runs on TMDBMovieBase)
        2. blacklist filter - exclude problematic TMDB IDs
        3. completeness filter - require poster, title, genres, overview
        4. year filter - validate release year (includes 1888 historical check)
        5. rating filter - apply rating range and vote count threshold.
    """
    # apply language script filter BEFORE conversion (needs original_title field)
    movies = filter_movies_by_language_script(movies, language_filter)

    movie_schemas = [to_movie_list_item(movie) for movie in movies]

    # apply filter pipeline
    movie_schemas = filter_movies_by_blacklist(movie_schemas)
    movie_schemas = filter_movies_by_completeness(movie_schemas)
    movie_schemas = filter_movies_by_year(movie_schemas, year_min, year_max)
    return filter_movies_by_rating(
        movie_schemas, rating_min, rating_max, min_vote_count=min_vote_count
    )


def filter_non_visual_content(movies: list[TMDBMovieBase]) -> list[TMDBMovieBase]:
    """filter out non-visual content from movie search results.

    this filters out recordings, such as soundtrack albums and scores, that
    sometimes appear in TMDB search results despite being irrelevant to
    visual movie discovery.

    Args:
        movies: list of TMDB movie objects to filter

    Returns:
        filtered list with non-visual content removed

    Note:
        matches phrases that name a recording, never a bare word: many films
        have "score", "soundtrack" or "music from" in their titles
    """
    # phrases that mark a recording's title
    skip_terms = [
        "original soundtrack",
        "original score",
        "motion picture soundtrack",
        "motion picture score",
        "music from the motion picture",
    ]

    filtered: list[TMDBMovieBase] = []
    for movie in movies:
        title = movie.title or ""
        title_lower = title.lower()

        # skip if title contains non-visual indicators
        if any(skip_term in title_lower for skip_term in skip_terms):
            logger.debug(
                "Filtering out non-visual content",
                extra={
                    "operation": "filter_non_visual",
                    "title": title,
                    "reason": "non_visual_content",
                },
            )
            continue

        filtered.append(movie)

    return filtered


# ============================================================================
# language script filtering
# ============================================================================


def filter_movies_by_language_script(
    movies: list[TMDBMovieBase],
    language_filter: str | None,
) -> list[TMDBMovieBase]:
    """filter out movies with mismatched language/script.

    TMDB has data quality issues where films are tagged with incorrect
    original_language values. this filter detects the common case: films
    tagged as Latin-script languages (English, Spanish, etc.) but with
    CJK characters in their original_title.

    this filter runs on TMDBMovieBase (before schema conversion) because
    original_title is not included in MovieListItemSchema.

    Args:
        movies: list of TMDBMovieBase objects from API response
        language_filter: language code user filtered by (e.g., "en"), or None

    Returns:
        filtered list excluding mislabeled content. if no language filter
        is active or the language is non-Latin, returns movies unchanged.

    Examples:
        - language_filter="en", original_title="호모 비디오쿠스" → FILTERED
        - language_filter="en", original_title="The Matrix" → KEPT
        - language_filter="ko", original_title="기생충" → KEPT (CJK expected)
        - language_filter=None → all movies KEPT (no filter active)
    """
    # no filter if language not specified or not a Latin-script language
    if not language_filter or language_filter not in LATIN_SCRIPT_LANGUAGES:
        return movies

    filtered: list[TMDBMovieBase] = []
    filtered_count = 0

    for movie in movies:
        # if original_title has non-Latin script but language filter is Latin, it's mislabeled
        if contains_non_latin_script(movie.original_title):
            filtered_count += 1
            logger.debug(
                f"Filtered mislabeled movie: {movie.id} '{movie.original_title}' "
                f"(tagged as '{movie.original_language}', filter='{language_filter}')"
            )
            continue
        filtered.append(movie)

    if filtered_count > 0:
        logger.info(
            f"Language script filter removed {filtered_count} mislabeled movies "
            f"(filter='{language_filter}')"
        )

    return filtered


# ============================================================================
# blacklist filtering
# ============================================================================


def get_blacklisted_ids() -> set[int]:
    """get set of blacklisted TMDB movie IDs from cache or database.

    results are cached for 5 minutes to avoid repeated database queries.
    gracefully degrades if cache is unavailable (queries database directly).
    """
    try:
        cached = cache.get(BLACKLIST_CACHE_KEY)
        if cached is not None:
            return cached
    except Exception as exc:
        # a cache failure must not prevent the authoritative database lookup
        logger.error(
            "Cache unavailable for blacklist lookup, querying database | error_type=%s",
            type(exc).__name__,
            extra={"error_type": type(exc).__name__},
        )

    from apps.movie.models import BlacklistedMovie

    blacklist_ids = set(BlacklistedMovie.objects.values_list("tmdb_id", flat=True))

    try:
        cache.set(BLACKLIST_CACHE_KEY, blacklist_ids, BLACKLIST_CACHE_TIMEOUT)
    except Exception as exc:
        # storing an optional cache entry is best effort
        logger.error(
            "Cache unavailable for blacklist storage | error_type=%s",
            type(exc).__name__,
            extra={"error_type": type(exc).__name__},
        )

    logger.debug(f"Loaded {len(blacklist_ids)} blacklisted movie IDs from database")

    return blacklist_ids


def filter_movies_by_blacklist(
    movies: list[MovieListItemSchema],
) -> list[MovieListItemSchema]:
    """filter out movies on the blacklist.

    excludes movies whose TMDB IDs are in the BlacklistedMovie table.
    this is a content policy filter for problematic TMDB content.
    """
    blacklist_ids = get_blacklisted_ids()

    if not blacklist_ids:
        return movies

    return [m for m in movies if m.tmdb_id not in blacklist_ids]


# ============================================================================
# completeness filtering
# ============================================================================


def filter_movies_by_completeness(
    movies: list[MovieListItemSchema],
) -> list[MovieListItemSchema]:
    """filter to movies meeting completeness requirements.

    uses CompletenessPolicy to validate each movie has required display data.
    see policy.py CompletenessPolicy for validation rules and rationale.
    """
    return [m for m in movies if CompletenessPolicy.is_complete(m)]


# ============================================================================
# year filtering
# ============================================================================


def filter_movies_by_year(
    movies: list[MovieListItemSchema],
    year_min: int | None = None,
    year_max: int | None = None,
) -> list[MovieListItemSchema]:
    """filter movies by release year range with historical validation.

    always excludes movies before EARLIEST_VALID_RELEASE_YEAR (1888) regardless
    of user-specified filters. see policy.py for historical validation rationale.

    Args:
        movies: list of MovieListItemSchema objects to filter
        year_min: minimum year (inclusive). None means no lower bound.
        year_max: maximum year (inclusive). None means no upper bound.

    Returns:
        filtered list. movies without release_date are excluded.
    """
    filtered: list[MovieListItemSchema] = []

    for movie in movies:
        if movie.release_date is None:
            continue

        movie_year = movie.release_date.year

        # historical validation (always applied)
        if movie_year < EARLIEST_VALID_RELEASE_YEAR:
            continue

        # user-specified year range
        if year_min is not None and movie_year < year_min:
            continue
        if year_max is not None and movie_year > year_max:
            continue

        filtered.append(movie)

    return filtered


# ============================================================================
# rating filtering
# ============================================================================


def filter_movies_by_rating(
    movies: list[MovieListItemSchema],
    rating_min: float | None = None,
    rating_max: float | None = None,
    min_vote_count: int | None = VOTE_COUNT_THRESHOLD,
) -> list[MovieListItemSchema]:
    """filter movies by rating range with vote count quality check.

    vote count filtering can be applied independently of rating filtering
    for general browsing quality. see policy.py VoteCountPolicy for threshold
    bypass rules.

    Args:
        movies: list of MovieListItemSchema objects to filter
        rating_min: minimum rating (inclusive, 0.0-10.0). None for no lower bound.
        rating_max: maximum rating (inclusive, 0.0-10.0). None for no upper bound.
        min_vote_count: minimum votes required. None to skip. default: VOTE_COUNT_THRESHOLD.

    Returns:
        filtered list matching all specified criteria
    """
    # fast path: no filters
    if rating_min is None and rating_max is None and min_vote_count is None:
        return movies

    filtered: list[MovieListItemSchema] = []

    for movie in movies:
        # vote count check (independent of rating filters)
        if min_vote_count is not None and (
            movie.vote_count is None or movie.vote_count < min_vote_count
        ):
            continue

        # rating range checks (only if filters specified)
        if rating_min is not None or rating_max is not None:
            if movie.vote_average is None:
                continue

            if rating_min is not None and movie.vote_average < rating_min:
                continue
            if rating_max is not None and movie.vote_average > rating_max:
                continue

        filtered.append(movie)

    return filtered


# ============================================================================
# runtime filtering (NOT IMPLEMENTED)
# ============================================================================
# runtime filtering is NOT implemented because TMDB discover/search endpoints
# do not return runtime data. would require N separate API calls to movie
# details endpoint, which is impractical given rate limits (40 req/10 sec).
# see module docstring for more details.
# ============================================================================
