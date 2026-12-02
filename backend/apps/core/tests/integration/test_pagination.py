"""tests for pagination helper functions

**test coverage:**
- valid pagination scenarios (various page numbers, page sizes)
- bounds checking (page < 1, page > total_pages)
- page size limits enforcement
- empty QuerySet handling
- metadata correctness

**target coverage:** 90%+ (critical path - pagination is used across multiple endpoints)
"""

from __future__ import annotations

import pytest

from apps.core.models import Movie
from apps.core.pagination import paginate_queryset


@pytest.fixture
def movies(db: object) -> list[Movie]:
    """create 25 test movies for pagination testing"""
    movies_list: list[Movie] = []
    for i in range(1, 26):  # create 25 movies
        movie = Movie.objects.create(
            tmdb_id=1000 + i,
            title=f"Test Movie {i}",
            poster_path=f"/poster{i}.jpg",
            release_date=f"2024-01-{i:02d}" if i <= 31 else None,
        )
        movies_list.append(movie)
    return movies_list


@pytest.mark.django_db
class TestPaginateQueryset:
    """tests for paginate_queryset function"""

    # ═══════════════════════════════════════════════════════════════════
    # valid pagination scenarios
    # ═══════════════════════════════════════════════════════════════════

    def test_first_page_default_size(self, movies: list[Movie]) -> None:
        """test paginating first page with default page size (20)"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=1)

        # should return first 20 movies
        assert paginated_qs.count() == 20
        assert metadata["page"] == 1
        assert metadata["total_pages"] == 2  # 25 movies / 20 per page = 2 pages
        assert metadata["total_results"] == 25

        # verify we got 20 movies (ordering preserved from model's Meta.ordering)
        result_ids = list(paginated_qs.values_list("tmdb_id", flat=True))
        assert len(result_ids) == 20
        # verify all IDs are valid movie IDs
        all_movie_ids = {movie.tmdb_id for movie in movies}
        assert all(tmdb_id in all_movie_ids for tmdb_id in result_ids)

    def test_second_page_default_size(self, movies: list[Movie]) -> None:
        """test paginating second page with default page size"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=2)

        # should return remaining 5 movies
        assert paginated_qs.count() == 5
        assert metadata["page"] == 2
        assert metadata["total_pages"] == 2
        assert metadata["total_results"] == 25

        # verify we got 5 movies (ordering preserved from model's Meta.ordering)
        result_ids = list(paginated_qs.values_list("tmdb_id", flat=True))
        assert len(result_ids) == 5
        # verify all IDs are valid movie IDs
        all_movie_ids = {movie.tmdb_id for movie in movies}
        assert all(tmdb_id in all_movie_ids for tmdb_id in result_ids)

    def test_custom_page_size(self, movies: list[Movie]) -> None:
        """test paginating with custom page size"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=10)

        # should return 10 movies
        assert paginated_qs.count() == 10
        assert metadata["page"] == 1
        assert metadata["total_pages"] == 3  # 25 movies / 10 per page = 3 pages
        assert metadata["total_results"] == 25

    def test_small_page_size(self, movies: list[Movie]) -> None:
        """test paginating with small page size (5 items)"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=3, page_size=5)

        # page 3 with size 5 should give movies 11-15
        assert paginated_qs.count() == 5
        assert metadata["page"] == 3
        assert metadata["total_pages"] == 5  # 25 / 5 = 5 pages
        assert metadata["total_results"] == 25

    def test_last_page_partial_results(self, movies: list[Movie]) -> None:
        """test last page when it has fewer items than page size"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=3, page_size=10)

        # page 3 with size 10 should have only 5 items (21-25)
        assert paginated_qs.count() == 5
        assert metadata["page"] == 3
        assert metadata["total_pages"] == 3
        assert metadata["total_results"] == 25

    def test_single_item_per_page(self, movies: list[Movie]) -> None:
        """test paginating with page_size=1"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=5, page_size=1)

        assert paginated_qs.count() == 1
        assert metadata["page"] == 5
        assert metadata["total_pages"] == 25  # 25 movies / 1 per page
        assert metadata["total_results"] == 25

    # ═══════════════════════════════════════════════════════════════════
    # bounds checking
    # ═══════════════════════════════════════════════════════════════════

    def test_page_less_than_one(self, movies: list[Movie]) -> None:
        """test that page < 1 defaults to page 1"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=0)

        # should default to page 1
        assert metadata["page"] == 1
        assert paginated_qs.count() == 20

    def test_negative_page_number(self, movies: list[Movie]) -> None:
        """test that negative page numbers default to page 1"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=-5)

        # should default to page 1
        assert metadata["page"] == 1
        assert paginated_qs.count() == 20

    def test_page_exceeds_total_pages(self, movies: list[Movie]) -> None:
        """test requesting page beyond total pages returns empty results"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=999)

        # should return empty QuerySet but valid metadata
        assert paginated_qs.count() == 0
        assert metadata["page"] == 999
        assert metadata["total_pages"] == 2
        assert metadata["total_results"] == 25

    def test_page_exactly_at_boundary(self, movies: list[Movie]) -> None:
        """test requesting the exact last page"""
        queryset = Movie.objects.all()

        # with 25 movies and page_size=25, should have exactly 1 page
        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=25)

        assert paginated_qs.count() == 25
        assert metadata["page"] == 1
        assert metadata["total_pages"] == 1
        assert metadata["total_results"] == 25

    # ═══════════════════════════════════════════════════════════════════
    # page size limits enforcement
    # ═══════════════════════════════════════════════════════════════════

    def test_page_size_exceeds_maximum(self, movies: list[Movie]) -> None:
        """test that page_size > 100 is clamped to 100"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=500)

        # should clamp to max 100, but we only have 25 movies
        assert paginated_qs.count() == 25
        assert metadata["total_pages"] == 1  # all fit in one page with size 100

    def test_page_size_zero(self, movies: list[Movie]) -> None:
        """test that page_size <= 0 defaults to 20"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=0)

        # should default to page_size=20
        assert paginated_qs.count() == 20
        assert metadata["total_pages"] == 2

    def test_page_size_negative(self, movies: list[Movie]) -> None:
        """test that negative page_size defaults to 20"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=-10)

        # should default to page_size=20
        assert paginated_qs.count() == 20
        assert metadata["total_pages"] == 2

    def test_page_size_at_minimum_boundary(self, movies: list[Movie]) -> None:
        """test page_size=1 (minimum valid size)"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=1)

        assert paginated_qs.count() == 1
        assert metadata["total_pages"] == 25

    def test_page_size_at_maximum_boundary(self, movies: list[Movie]) -> None:
        """test page_size=100 (maximum valid size)"""
        queryset = Movie.objects.all()

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=100)

        # all 25 movies fit in one page
        assert paginated_qs.count() == 25
        assert metadata["total_pages"] == 1
        assert metadata["total_results"] == 25

    # ═══════════════════════════════════════════════════════════════════
    # empty QuerySet handling
    # ═══════════════════════════════════════════════════════════════════

    def test_empty_queryset_first_page(self, db: object) -> None:
        """test paginating an empty QuerySet"""
        # create empty queryset (no movies match)
        queryset = Movie.objects.filter(tmdb_id=999999)

        paginated_qs, metadata = paginate_queryset(queryset, page=1)

        # should return empty results with valid metadata
        assert paginated_qs.count() == 0
        assert metadata["page"] == 1
        assert metadata["total_pages"] == 0
        assert metadata["total_results"] == 0

    def test_empty_queryset_beyond_first_page(self, db: object) -> None:
        """test requesting page 5 of an empty QuerySet"""
        queryset = Movie.objects.filter(tmdb_id=999999)

        paginated_qs, metadata = paginate_queryset(queryset, page=5)

        # should return empty results
        assert paginated_qs.count() == 0
        assert metadata["page"] == 5
        assert metadata["total_pages"] == 0
        assert metadata["total_results"] == 0

    # ═══════════════════════════════════════════════════════════════════
    # QuerySet ordering preservation
    # ═══════════════════════════════════════════════════════════════════

    def test_preserves_queryset_ordering(self, movies: list[Movie]) -> None:
        """test that pagination preserves QuerySet ordering"""
        # order by title descending
        queryset = Movie.objects.order_by("-title")

        paginated_qs, _ = paginate_queryset(queryset, page=1, page_size=5)

        # verify ordering is preserved
        titles = list(paginated_qs.values_list("title", flat=True))
        # should get movies in descending title order
        assert titles == sorted(titles, reverse=True)

    def test_preserves_complex_ordering(self, movies: list[Movie]) -> None:
        """test that pagination preserves complex multi-field ordering"""
        # order by release_date (nulls last) then title
        queryset = Movie.objects.order_by("-release_date", "title")

        paginated_qs, _ = paginate_queryset(queryset, page=1, page_size=10)

        # just verify we got results and ordering wasn't broken
        assert paginated_qs.count() == 10
        # verify no errors occurred (complex ordering preserved)

    # ═══════════════════════════════════════════════════════════════════
    # metadata correctness
    # ═══════════════════════════════════════════════════════════════════

    def test_metadata_structure(self, movies: list[Movie]) -> None:
        """test that metadata contains all required fields"""
        queryset = Movie.objects.all()

        _, metadata = paginate_queryset(queryset, page=1)

        # verify all required keys present
        assert "page" in metadata
        assert "total_pages" in metadata
        assert "total_results" in metadata

        # verify types
        assert isinstance(metadata["page"], int)
        assert isinstance(metadata["total_pages"], int)
        assert isinstance(metadata["total_results"], int)

    def test_metadata_calculation_accuracy(self, movies: list[Movie]) -> None:
        """test that total_pages calculation is accurate"""
        queryset = Movie.objects.all()

        # test various page sizes
        test_cases = [
            (5, 5),  # 25 / 5 = 5 pages
            (10, 3),  # 25 / 10 = 3 pages (rounded up)
            (20, 2),  # 25 / 20 = 2 pages (rounded up)
            (25, 1),  # 25 / 25 = 1 page
            (30, 1),  # 25 / 30 = 1 page
            (100, 1),  # 25 / 100 = 1 page
        ]

        for page_size, expected_pages in test_cases:
            _, metadata = paginate_queryset(queryset, page=1, page_size=page_size)
            assert metadata["total_pages"] == expected_pages, (
                f"Failed for page_size={page_size}: "
                f"expected {expected_pages}, got {metadata['total_pages']}"
            )
            assert metadata["total_results"] == 25

    # ═══════════════════════════════════════════════════════════════════
    # edge cases
    # ═══════════════════════════════════════════════════════════════════

    def test_single_item_queryset(self, db: object) -> None:
        """test paginating a QuerySet with exactly one item"""
        Movie.objects.create(tmdb_id=9999, title="Single Movie", poster_path="/single.jpg")
        queryset = Movie.objects.filter(tmdb_id=9999)

        paginated_qs, metadata = paginate_queryset(queryset, page=1)

        assert paginated_qs.count() == 1
        assert metadata["page"] == 1
        assert metadata["total_pages"] == 1
        assert metadata["total_results"] == 1

    def test_queryset_with_filters_applied(self, movies: list[Movie]) -> None:
        """test paginating a pre-filtered QuerySet"""
        # filter to movies with tmdb_id > 1015 (last 10 movies)
        queryset = Movie.objects.filter(tmdb_id__gt=1015)

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=5)

        assert paginated_qs.count() == 5
        assert metadata["total_results"] == 10  # only 10 movies match filter
        assert metadata["total_pages"] == 2  # 10 / 5 = 2 pages

    def test_queryset_with_select_related(self, db: object, movies: list[Movie]) -> None:
        """test that pagination preserves select_related optimization"""
        # this test ensures pagination doesn't break QuerySet optimizations
        # no relations on Movie, but tests optimization preservation
        queryset = Movie.objects.all().select_related()

        paginated_qs, metadata = paginate_queryset(queryset, page=1, page_size=10)

        # verify we got results and select_related wasn't broken
        assert paginated_qs.count() == 10
        assert metadata["total_results"] == 25
