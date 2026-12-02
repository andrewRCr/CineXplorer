/**
 * tests for useMovieFetchRouter hook
 *
 * this hook wraps movie fetchers with browse parameter mapping and pagination
 * metadata support. it always uses the provided base fetcher (discover, top-rated, etc.)
 *
 * note: search endpoint routing was removed - browse always uses base fetcher.
 * query field in BrowseParams is reserved for potential future use.
 *
 * test coverage:
 * - accepts tmdb_page_start parameter in routed fetcher
 * - passes tmdb_page_start to base fetcher (discover/top-rated/etc)
 * - backward compatibility when parameter omitted
 * - always uses base fetcher (even when query is present).
 */

import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMovieFetchRouter } from "../useMovieFetchRouter";
import type { MovieListResponse } from "@/types/movie";
import type { BrowseParams } from "@/types/browseTypes";
import { createMockBrowseParams } from "@tests/mocks/browseParams";

/**
 * helper to create mock paginated response
 */
function createMockPaginatedResponse(
    overrides?: Partial<MovieListResponse>,
): MovieListResponse {
    return {
        page: 1,
        total_pages: 10,
        total_results: 200,
        results: [
            {
                tmdb_id: 123,
                title: "Test Movie 1",
                poster_path: "/test1.jpg",
                release_date: "2024-01-01",
                vote_average: 8.5,
                user_movie_data: null,
            },
        ],
        ...overrides,
    };
}

/**
 * helper to create mock base fetcher function
 * tracks calls for verification
 */
function createMockBaseFetcher() {
    const mockFn = vi.fn(
        (
            _page: number,
            _filters?: Record<string, string | number | number[]>,
            _tmdb_page_start?: number,
        ) => ({
            request: Promise.resolve({ data: createMockPaginatedResponse() }),
            cancel: vi.fn(),
        }),
    );
    return mockFn;
}

// use shared createMockBrowseParams fixture from @tests/mocks/browseParams

describe("useMovieFetchRouter - pagination metadata passing", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    /**
     * test: routed fetcher accepts tmdb_page_start parameter
     *
     * scenario: parent component calls routed fetcher with tmdb_page_start
     * expected: parameter is accepted without errors
     */
    describe("parameter acceptance", () => {
        it("should accept tmdb_page_start as optional third parameter", () => {
            // arrange
            const mockBaseFetcher = createMockBaseFetcher();
            const mockBrowseParams = createMockBrowseParams();

            const { result } = renderHook(() =>
                useMovieFetchRouter({
                    fetcher: mockBaseFetcher,
                    browseParams: mockBrowseParams,
                }),
            );

            // act: call routed fetcher with tmdb_page_start
            result.current(1, 5);

            // assert: should not throw, function accepts parameter
            // note: createEmptyFilters includes sortBy which gets passed through
            expect(mockBaseFetcher).toHaveBeenCalledWith(
                1,
                { sort_by: "popularity.desc" },
                5,
            );
        });

        it("should work without tmdb_page_start for backward compatibility", () => {
            // arrange
            const mockBaseFetcher = createMockBaseFetcher();
            const mockBrowseParams = createMockBrowseParams();

            const { result } = renderHook(() =>
                useMovieFetchRouter({
                    fetcher: mockBaseFetcher,
                    browseParams: mockBrowseParams,
                }),
            );

            // act: call routed fetcher without tmdb_page_start
            result.current(1);

            // assert: should work with undefined parameter
            // note: createEmptyFilters includes sortBy which gets passed through
            expect(mockBaseFetcher).toHaveBeenCalledWith(
                1,
                { sort_by: "popularity.desc" },
                undefined,
            );
        });
    });

    /**
     * test: tmdb_page_start passes through to base fetcher
     *
     * scenario: using discover/top-rated/etc endpoints (no search query)
     * expected: parameter flows through to base fetcher
     */
    describe("base fetcher - tmdb_page_start passing", () => {
        it("should pass tmdb_page_start to base fetcher when provided", () => {
            // arrange
            const mockBaseFetcher = createMockBaseFetcher();
            const mockBrowseParams: BrowseParams = {
                ...createMockBrowseParams(),
                genres: [28],
                minRating: "7.0",
                maxRating: "10.0",
            };

            const { result } = renderHook(() =>
                useMovieFetchRouter({
                    fetcher: mockBaseFetcher,
                    browseParams: mockBrowseParams,
                }),
            );

            // act: navigate to page 2 with metadata
            result.current(2, 5);

            // assert: base fetcher receives all parameters
            expect(mockBaseFetcher).toHaveBeenCalledWith(
                2,
                expect.objectContaining({
                    genres: "28",
                    vote_average_gte: "7.0",
                    vote_average_lte: "10.0",
                }),
                5,
            );
        });

        it("should pass undefined tmdb_page_start when omitted", () => {
            // arrange
            const mockBaseFetcher = createMockBaseFetcher();
            const mockBrowseParams = createMockBrowseParams();

            const { result } = renderHook(() =>
                useMovieFetchRouter({
                    fetcher: mockBaseFetcher,
                    browseParams: mockBrowseParams,
                }),
            );

            // act: first page request without metadata
            result.current(1);

            // assert: parameter is undefined (backward compatible)
            // note: createEmptyFilters includes sortBy which gets passed through
            expect(mockBaseFetcher).toHaveBeenCalledWith(
                1,
                { sort_by: "popularity.desc" },
                undefined,
            );
        });
    });

    /**
     * test: always uses base fetcher (search routing removed)
     *
     * scenario: query field is present in browse params
     * expected: still uses base fetcher, not search endpoint
     *
     * note: search routing was intentionally removed. query field
     * is reserved for potential future use but doesn't trigger
     * search endpoint switching in the current implementation.
     */
    describe("filter handling - always uses base fetcher", () => {
        it("should use base fetcher with multiple filters", () => {
            // arrange
            const mockBaseFetcher = createMockBaseFetcher();
            const mockBrowseParams: BrowseParams = {
                ...createMockBrowseParams(),
                genres: [28],
                minYear: "2020",
            };

            const { result } = renderHook(() =>
                useMovieFetchRouter({
                    fetcher: mockBaseFetcher,
                    browseParams: mockBrowseParams,
                }),
            );

            // act: request with filters
            result.current(2, 7);

            // assert: base fetcher is called with filter params
            expect(mockBaseFetcher).toHaveBeenCalledWith(
                2,
                expect.objectContaining({
                    genres: "28",
                    release_date_gte: "2020-01-01",
                }),
                7,
            );
        });
    });

    /**
     * test: backward compatibility - existing behavior preserved
     *
     * scenario: code using old signature (page only)
     * expected: functions normally without errors
     */
    describe("backward compatibility", () => {
        it("should maintain existing behavior when tmdb_page_start not used", () => {
            // arrange
            const mockBaseFetcher = createMockBaseFetcher();
            const mockBrowseParams: BrowseParams = {
                ...createMockBrowseParams(),
                genres: [28, 12],
            };

            const { result } = renderHook(() =>
                useMovieFetchRouter({
                    fetcher: mockBaseFetcher,
                    browseParams: mockBrowseParams,
                }),
            );

            // act: use old calling pattern (page only)
            result.current(3);

            // assert: works as before, just with undefined third param
            expect(mockBaseFetcher).toHaveBeenCalledWith(
                3,
                expect.objectContaining({
                    genres: "28,12",
                }),
                undefined,
            );
        });
    });
});
