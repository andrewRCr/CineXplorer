"""data quality filtering for TMDB API responses.

this package provides second-pass filtering applied to TMDB responses.

architecture:
    policy.py - defines "what" and "why" (rules, thresholds, rationale)
    filters.py - implements "how" (list filtering operations)

policy classes:
    VoteCountPolicy - when to apply/bypass vote count thresholds
    CompletenessPolicy - what constitutes complete movie data for display

constants:
    VOTE_COUNT_THRESHOLD - default minimum votes (10)
    EARLIEST_VALID_RELEASE_YEAR - historical validation cutoff (1888)
    OVERVIEW_PLACEHOLDER_PATTERNS - known TMDB placeholder text

import directly from submodules:
    from apps.movie.services.data_quality.filters import apply_data_quality_filters
    from apps.movie.services.data_quality.policy import VoteCountPolicy, CompletenessPolicy
"""
