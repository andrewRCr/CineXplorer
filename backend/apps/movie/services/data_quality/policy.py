"""data quality policy definitions - single source of truth.

this module centralizes all data quality policy decisions for TMDB movie filtering.
each policy class defines the "what" and "why" of filtering rules; the filters module
implements the "how" by applying these policies to movie lists.

policy classes:
    VoteCountPolicy: tiered vote count thresholds based on user intent
    CompletenessPolicy: what constitutes "complete" movie data for display

constants:
    STRICT_VOTE_THRESHOLD: high threshold for rating-dependent contexts (200 votes)
    MODERATE_VOTE_THRESHOLD: light spam filter for general browsing (3 votes)
    VOTE_COUNT_THRESHOLD: default threshold (alias for MODERATE for compatibility)
    EARLIEST_VALID_RELEASE_YEAR: historical validation cutoff (1888)
    OVERVIEW_PLACEHOLDER_PATTERNS: known TMDB placeholder text to exclude.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Literal, Protocol


# protocol to avoid circular import with movie.schemas.MovieListItemSchema
# this defines the minimal interface needed for completeness validation
class MovieDataProtocol(Protocol):
    """protocol for movie data with fields needed for completeness validation"""

    poster_path: str | None
    title: str
    genre_ids: list[int]
    overview: str | None


# ============================================================================
# vote count policy
# ============================================================================

# endpoint identifiers for policy decisions
EndpointType = Literal["browse", "search", "now_playing", "upcoming"]

# tiered vote count thresholds
#
# the vote count filter serves two purposes:
#   1. data quality - movies with 0-2 votes often have bad metadata, spam, test entries
#   2. content curation - filtering out obscure/niche content
#
# purpose 1 is almost always helpful. purpose 2 depends on user intent.
# we use tiered thresholds to balance these concerns:
#
# STRICT (200 votes): for contexts where statistical validity matters
#   - vote_average.* sorts WITHOUT rating filters need enough votes for meaningful ratings
#   - 200 votes matches TMDB's own "Top Rated" list minimum requirement
#   - without this, obscure films with 15 devoted fans rating 9.5 outrank universally loved films
#   - "Highest Rated" has a connotation - users expect famous films, not niche content
#
# MODERATE (3 votes): light spam filter that doesn't block legitimate content
#   - filters test entries, metadata garbage, and spam
#   - allows niche/obscure content that real users have watched
#   - 3 votes = "at least a few people have seen this"
#   - also used for vote_average sorts WITH rating filters (user browsing within a band)
#
# BYPASS (None): for contexts where users expect comprehensive results
#   - search: user explicitly asked for something, show it if it exists
#   - alphabetical sorts: systematic browsing, users want full catalog
#   - upcoming/Now Playing: movies literally can't have votes yet
#
# CRITICAL UX PRINCIPLE: less than 20 results per page looks like a broken app.
# filtering must never be so aggressive that pages appear sparse. when in doubt,
# use the blacklist for spot-cleaning specific problematic content rather than
# broad vote-based filtering.

STRICT_VOTE_THRESHOLD = 200
MODERATE_VOTE_THRESHOLD = 3

# default threshold - moderate for general use
# (kept for backward compatibility with existing code)
VOTE_COUNT_THRESHOLD = MODERATE_VOTE_THRESHOLD


class VoteCountPolicy:
    """tiered vote count threshold policy based on user intent.

    determines the appropriate vote count threshold based on context:
    endpoint type, sort parameters, rating filters, and whether it's a search query.

    guiding principles:
        1. we are NOT content police - use blacklist for specific bad content
        2. less than 20 results per page = broken UX, never acceptable
        3. minimal filtering - only filter what's truly necessary
        4. match user intent - curation vs completeness expectations

    threshold tiers:
        STRICT (200): rating sorts without filters where statistical validity matters
        MODERATE (3): general browsing - light spam filter, allows niche content
        BYPASS (None): user expects comprehensive results (search, alphabetical)

    threshold matrix by context:
        +----------------------------------+-------------+----------------------------------+
        | context                          | threshold   | rationale                        |
        +----------------------------------+-------------+----------------------------------+
        | vote_average.* (no rating filter)| STRICT(200) | "Top rated" = expect famous films|
        | vote_average.* (with rating fltr)| MODERATE(3) | browsing within a band, not top  |
        | popularity.desc                  | MODERATE(3) | curation helps, don't over-filter|
        | popularity.asc                   | BYPASS      | user wants obscure content       |
        | release_date.desc new            | BYPASS      | new releases can't have votes    |
        | release_date.* other             | MODERATE(3) | light filter for historical      |
        | original_title.*                 | MODERATE(3) | light filter, 0-vote = garbage   |
        | search                           | BYPASS      | user searched for it, show it    |
        | now playing                      | BYPASS      | new theatrical releases          |
        | upcoming                         | BYPASS      | unreleased = 0 votes by def      |
        +----------------------------------+-------------+----------------------------------+

    usage:
        # Browse with rating sort (no filters) - needs strict threshold
        threshold = VoteCountPolicy.get_threshold(
            endpoint="browse",
            sort_by="vote_average.desc"
        )  # Returns 200

        # Browse with rating sort AND rating filter - moderate (browsing within band)
        threshold = VoteCountPolicy.get_threshold(
            endpoint="browse",
            sort_by="vote_average.desc",
            rating_min=7.0
        )  # Returns 3

        # Alphabetical browsing - moderate filter (spam protection)
        threshold = VoteCountPolicy.get_threshold(
            endpoint="browse",
            sort_by="original_title.desc"
        )  # Returns 3

        # Search - always bypass, user wants what they searched for
        threshold = VoteCountPolicy.get_threshold(endpoint="search")  # Returns None
    """

    STRICT_THRESHOLD = STRICT_VOTE_THRESHOLD
    MODERATE_THRESHOLD = MODERATE_VOTE_THRESHOLD

    # year boundary for "recent" vs "historical" content
    # movies from current year or last year are considered "recent"
    # (haven't had time to accumulate votes)
    RECENT_YEAR_BUFFER = 1

    @classmethod
    def _is_recent_content(cls, year_max: int | None) -> bool:
        """check if the date filter indicates recent content

        Args:
            year_max: upper bound of year filter, or None if no filter

        Returns:
            True if content is recent (no filter or recent years),
            False if filtering to historical content
        """
        if year_max is None:
            # no date filter = could include recent content
            return True

        current_year = datetime.now(UTC).year
        # recent = this year or last year
        return year_max >= current_year - cls.RECENT_YEAR_BUFFER

    @classmethod
    def _get_sort_threshold(
        cls,
        sort_by: str,
        year_max: int | None = None,
        rating_min: float | None = None,
        rating_max: float | None = None,
    ) -> int | None:
        """get threshold based on sort type and filter context

        Args:
            sort_by: TMDB sort parameter (e.g., "popularity.desc", "original_title.asc")
            year_max: upper bound of year filter for context-aware decisions
            rating_min: lower bound of rating filter (if user specified rating range)
            rating_max: upper bound of rating filter (if user specified rating range)

        Returns:
            STRICT_THRESHOLD, MODERATE_THRESHOLD, or None (bypass)
        """
        # vote_average sorts: context-aware based on rating filter presence
        if "vote_average" in sort_by:
            # if user specified a rating range, they're browsing within a band
            # sort just orders within their criteria - use MODERATE
            if rating_min is not None or rating_max is not None:
                return cls.MODERATE_THRESHOLD
            # no rating filter = "top rated" expectation → need statistical validity
            # users expect famous, universally loved films - not obscure niche content
            return cls.STRICT_THRESHOLD

        # original_title sorts: MODERATE - light spam filter for alphabetical browsing
        # previously bypassed with rationale "systematic browsing should show all",
        # but 0-vote entries are garbage, not legitimate obscure films. 3-vote
        # threshold still allows niche content while filtering data quality issues.
        if "original_title" in sort_by:
            return cls.MODERATE_THRESHOLD

        # popularity.asc: BYPASS - user explicitly wants obscure content
        if sort_by == "popularity.asc":
            return None

        # release_date sorts: context-aware based on direction and date filter
        if "release_date" in sort_by:
            if sort_by.endswith(".desc") and cls._is_recent_content(year_max):
                # newest first with recent content - bypass (new releases lack votes)
                return None
            # historical content or oldest-first: moderate filter
            return cls.MODERATE_THRESHOLD

        # popularity.desc and any other sorts: MODERATE
        return cls.MODERATE_THRESHOLD

    @classmethod
    def get_threshold(
        cls,
        endpoint: EndpointType = "browse",
        sort_by: str | None = None,
        year_max: int | None = None,
        rating_min: float | None = None,
        rating_max: float | None = None,
    ) -> int | None:
        """get the appropriate vote count threshold for given context

        Args:
            endpoint: the API endpoint type (default: "browse")
            sort_by: optional TMDB sort parameter
            year_max: optional upper bound of year filter (for context-aware decisions)
            rating_min: optional lower bound of rating filter (for vote_average context)
            rating_max: optional upper bound of rating filter (for vote_average context)

        Returns:
            vote count threshold (int) or None if filtering should be bypassed
        """
        # endpoint-based bypass takes precedence (fundamental constraints)
        # search: user explicitly asked for something - show it if it exists
        # now playing: new theatrical releases may have low initial votes
        # upcoming: unreleased movies have zero votes by definition
        if endpoint in ("search", "now_playing", "upcoming"):
            return None

        # sort-based threshold with date and rating context
        if sort_by:
            return cls._get_sort_threshold(sort_by, year_max, rating_min, rating_max)

        # default: moderate threshold for general browsing
        return cls.MODERATE_THRESHOLD


# ============================================================================
# historical validation policy
# ============================================================================

# the first film ever made was Roundhay Garden Scene (1888).
# any movie with release_date before this year is a TMDB data quality issue
# (data entry errors, placeholder dates, etc.) and cannot represent an actual film.
# this validation is ALWAYS applied regardless of user-specified year filters.
EARLIEST_VALID_RELEASE_YEAR = 1888


# ============================================================================
# completeness policy
# ============================================================================

# known TMDB placeholder text patterns for overview field (case-insensitive).
# based on analysis of TMDB data, "Details Here" is the only text placeholder used.
# empty/whitespace overviews are handled separately in validation.
OVERVIEW_PLACEHOLDER_PATTERNS: frozenset[str] = frozenset(["details here"])


class CompletenessPolicy:
    """policy defining what constitutes 'complete' movie data for display.

    movies missing critical display fields create poor UX (broken images, blank cards,
    missing descriptions). this policy defines the minimum data requirements for a
    movie to be shown in browse/search results.

    all checks are ALWAYS applied - completeness is a basic quality requirement,
    not a user-configurable filter.

    usage:
        if CompletenessPolicy.is_complete(movie):
            # Movie has all required display data
    """

    @staticmethod
    def has_valid_poster(movie: MovieDataProtocol) -> bool:
        """check if movie has a valid poster for display.

        rationale: movies without posters create broken image placeholders
        in the browse grid, degrading visual quality of the interface.
        """
        return bool(movie.poster_path and movie.poster_path.strip())

    @staticmethod
    def has_valid_title(movie: MovieDataProtocol) -> bool:
        """check if movie has a valid title for display.

        rationale: movies without titles (empty or whitespace-only) create
        confusing blank cards that users cannot identify or interact with.
        """
        return bool(movie.title and movie.title.strip())

    @staticmethod
    def has_valid_genres(movie: MovieDataProtocol) -> bool:
        """check if movie has genre classification.

        rationale: empty genre lists are a strong TMDB data quality signal,
        often correlating with inappropriate content, data entry errors,
        or unreleased/placeholder entries. this serves as a proxy quality filter.
        """
        return bool(movie.genre_ids and len(movie.genre_ids) > 0)

    @staticmethod
    def has_valid_overview(movie: MovieDataProtocol) -> bool:
        """check if movie has a meaningful overview/description.

        rationale: movies without descriptions provide no context to users.
        TMDB sometimes returns empty overviews or placeholder text like
        "Details Here" for incomplete entries.

        based on analysis of 100 upcoming movies:
        - 11% had placeholder overviews (9 empty, 2 with "Details Here")
        - empty strings are the majority of placeholder patterns (82%).
        """
        if not movie.overview or not movie.overview.strip():
            return False

        # check for known TMDB placeholder text
        overview_normalized = movie.overview.strip().lower()
        return overview_normalized not in OVERVIEW_PLACEHOLDER_PATTERNS

    @classmethod
    def is_complete(cls, movie: MovieDataProtocol) -> bool:
        """check if movie meets all completeness requirements for display

        Returns:
            True if movie has all required display data, False otherwise
        """
        return (
            cls.has_valid_poster(movie)
            and cls.has_valid_title(movie)
            and cls.has_valid_genres(movie)
            and cls.has_valid_overview(movie)
        )
