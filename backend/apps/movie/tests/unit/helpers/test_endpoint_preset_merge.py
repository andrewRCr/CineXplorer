"""unit tests for endpoint preset merge helper.

tests the merge_with_preset() function which combines user filters with
endpoint presets while respecting protected keys that preserve endpoint
semantic identity.
"""

from apps.movie.helpers import (
    BROWSE_PROTECTED_KEYS,
    NOW_PLAYING_PROTECTED_KEYS,
    UPCOMING_PROTECTED_KEYS,
    merge_with_preset,
)


class TestMergeWithPreset:
    """tests for merge_with_preset() helper function"""

    def test_protected_keys_override_user_values(self) -> None:
        """protected keys in preset should always override user values"""
        user_filters = {
            "with_genres": "28",
            "primary_release_date.gte": "2020-01-01",  # user tries to override
            "primary_release_date.lte": "2025-12-31",  # user tries to override
        }
        preset = {
            "primary_release_date.gte": "2025-10-01",
            "primary_release_date.lte": "2025-11-05",
            "with_release_type": "2|3",
        }
        protected_keys = [
            "primary_release_date.gte",
            "primary_release_date.lte",
            "with_release_type",
        ]

        result = merge_with_preset(user_filters, preset, protected_keys)

        # protected keys from preset should override user values
        assert result["primary_release_date.gte"] == "2025-10-01"
        assert result["primary_release_date.lte"] == "2025-11-05"
        assert result["with_release_type"] == "2|3"

        # non-protected user keys should be preserved
        assert result["with_genres"] == "28"

    def test_non_protected_keys_merge_correctly(self) -> None:
        """non-protected keys should allow user values to take precedence"""
        user_filters = {
            "with_genres": "28",
            "vote_average.gte": "7.0",
        }
        preset = {
            "sort_by": "popularity.desc",
            "vote_average.gte": "5.0",  # user's 7.0 should win (not protected)
        }
        protected_keys = ["sort_by"]

        result = merge_with_preset(user_filters, preset, protected_keys)

        # protected key from preset should be used
        assert result["sort_by"] == "popularity.desc"

        # non-protected key: user value should win
        assert result["vote_average.gte"] == "7.0"

        # user's genre filter should be preserved
        assert result["with_genres"] == "28"

    def test_user_only_keys_preserved(self) -> None:
        """user keys not present in preset should be preserved"""
        user_filters = {
            "with_genres": "28",
            "with_keywords": "9715",
            "vote_average.gte": "8.0",
        }
        preset = {
            "sort_by": "popularity.desc",
        }
        protected_keys = ["sort_by"]

        result = merge_with_preset(user_filters, preset, protected_keys)

        # all user keys should be present
        assert result["with_genres"] == "28"
        assert result["with_keywords"] == "9715"
        assert result["vote_average.gte"] == "8.0"

        # preset key should also be present
        assert result["sort_by"] == "popularity.desc"

    def test_empty_user_filters(self) -> None:
        """empty user filters should result in just the preset values"""
        user_filters: dict[str, str | int | float | bool | None] = {}
        preset = {
            "primary_release_date.gte": "2025-10-01",
            "primary_release_date.lte": "2025-11-05",
            "with_release_type": "2|3",
        }
        protected_keys = [
            "primary_release_date.gte",
            "primary_release_date.lte",
            "with_release_type",
        ]

        result = merge_with_preset(user_filters, preset, protected_keys)

        # should contain all preset values
        assert result == preset

    def test_empty_preset(self) -> None:
        """empty preset should result in just the user filters"""
        user_filters = {
            "with_genres": "28",
            "vote_average.gte": "7.0",
        }
        preset: dict[str, str | int | float | bool | None] = {}
        protected_keys: list[str] = []

        result = merge_with_preset(user_filters, preset, protected_keys)

        # should contain all user filters
        assert result == user_filters

    def test_no_protected_keys(self) -> None:
        """with no protected keys, user values should win for conflicts"""
        user_filters = {
            "sort_by": "release_date.desc",
            "with_genres": "28",
        }
        preset = {
            "sort_by": "popularity.desc",
            "vote_count.gte": "100",
        }
        protected_keys = None  # no protected keys

        result = merge_with_preset(user_filters, preset, protected_keys)

        # user's sort_by should win (not protected)
        assert result["sort_by"] == "release_date.desc"

        # user's genre should be preserved
        assert result["with_genres"] == "28"

        # preset's vote_count should be added (not in user filters)
        assert result["vote_count.gte"] == "100"

    def test_now_playing_protected_keys_constant(self) -> None:
        """verify NOW_PLAYING_PROTECTED_KEYS contains expected keys"""
        assert "with_release_type" in NOW_PLAYING_PROTECTED_KEYS
        assert "release_date_gte" in NOW_PLAYING_PROTECTED_KEYS
        assert "release_date_lte" in NOW_PLAYING_PROTECTED_KEYS
        assert "year" in NOW_PLAYING_PROTECTED_KEYS
        assert "primary_release_year" in NOW_PLAYING_PROTECTED_KEYS

    def test_upcoming_protected_keys_constant(self) -> None:
        """verify UPCOMING_PROTECTED_KEYS contains expected keys"""
        assert "with_release_type" in UPCOMING_PROTECTED_KEYS
        assert "release_date_gte" in UPCOMING_PROTECTED_KEYS
        assert "release_date_lte" in UPCOMING_PROTECTED_KEYS
        assert "year" in UPCOMING_PROTECTED_KEYS
        assert "primary_release_year" in UPCOMING_PROTECTED_KEYS

    def test_browse_protected_keys_constant(self) -> None:
        """verify BROWSE_PROTECTED_KEYS is empty (no restrictions)"""
        assert len(BROWSE_PROTECTED_KEYS) == 0

    def test_realistic_now_playing_scenario(self) -> None:
        """test realistic now-playing endpoint scenario with genre filter"""
        # user wants action movies from now-playing endpoint
        user_filters = {
            "with_genres": "28",  # action
            "vote_average.gte": "7.0",
        }

        # now-playing preset with date range and theatrical releases
        # uses schema parameter names (release_date.gte) not TMDB names
        preset = {
            "release_date.gte": "2025-10-01",
            "release_date.lte": "2025-11-05",
            "with_release_type": "2|3",
        }

        result = merge_with_preset(user_filters, preset, NOW_PLAYING_PROTECTED_KEYS)

        # user filters should be preserved
        assert result["with_genres"] == "28"
        assert result["vote_average.gte"] == "7.0"

        # preset date range should be enforced
        assert result["release_date.gte"] == "2025-10-01"
        assert result["release_date.lte"] == "2025-11-05"
        assert result["with_release_type"] == "2|3"

    def test_realistic_upcoming_scenario(self) -> None:
        """test realistic upcoming endpoint scenario with multiple filters"""
        # user wants sci-fi movies with high ratings from upcoming endpoint
        user_filters = {
            "with_genres": "878",  # sci-Fi
            "vote_average.gte": "8.0",
            "with_keywords": "9715",  # superhero
        }

        # upcoming preset with future date range
        # uses schema parameter names (release_date.gte) not TMDB names
        preset = {
            "release_date.gte": "2025-11-06",
            "release_date.lte": "2025-12-31",
            "with_release_type": "2|3",
        }

        result = merge_with_preset(user_filters, preset, UPCOMING_PROTECTED_KEYS)

        # all user filters should be preserved
        assert result["with_genres"] == "878"
        assert result["vote_average.gte"] == "8.0"
        assert result["with_keywords"] == "9715"

        # preset date range should be enforced
        assert result["release_date.gte"] == "2025-11-06"
        assert result["release_date.lte"] == "2025-12-31"
        assert result["with_release_type"] == "2|3"

    def test_year_filters_blocked_for_now_playing(self) -> None:
        """test that year filters are blocked by now-playing protected keys"""
        # user tries to filter by year (should be ignored due to protected keys)
        user_filters = {
            "with_genres": "28",  # action
            "year": "2020",  # user tries to filter for 2020
        }

        # now-playing preset defines date range (which implicitly sets year to 2025)
        preset = {
            "release_date.gte": "2025-10-01",
            "release_date.lte": "2025-11-05",
            "with_release_type": "2|3",
        }

        result = merge_with_preset(user_filters, preset, NOW_PLAYING_PROTECTED_KEYS)

        # user's genre filter should be preserved
        assert result["with_genres"] == "28"

        # user's year filter should NOT be in result (blocked by protected keys)
        # the preset doesn't set 'year', so it should be completely absent
        assert "year" not in result
        assert "primary_release_year" not in result

        # preset date range should be present
        assert result["release_date.gte"] == "2025-10-01"
        assert result["release_date.lte"] == "2025-11-05"

    def test_realistic_browse_scenario(self) -> None:
        """test realistic browse endpoint scenario with no protected keys"""
        # user has full control on browse endpoint
        user_filters = {
            "with_genres": "28",
            "primary_release_year": "2023",
            "sort_by": "vote_average.desc",
            "vote_count.gte": "1000",
        }

        # browse has no preset (or minimal preset)
        preset = {
            "sort_by": "popularity.desc",  # default sort
        }

        result = merge_with_preset(user_filters, preset, BROWSE_PROTECTED_KEYS)

        # user values should win for everything (no protected keys)
        assert result["with_genres"] == "28"
        assert result["primary_release_year"] == "2023"
        assert result["sort_by"] == "vote_average.desc"  # user's sort wins
        assert result["vote_count.gte"] == "1000"
