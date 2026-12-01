/**
 * tests for routeConfigHelper - pagination metadata support
 *
 * this test suite verifies that route config fetchers correctly accept and pass
 * through tmdb_page_start parameter for smart buffer pagination.
 *
 * test coverage:
 * - fetchers accept tmdb_page_start as optional third parameter
 * - parameter is included in API request params when provided
 * - parameter is omitted when undefined (backward compatibility).
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { getFetcherAndSource } from "../routeConfigResolver";
import * as movieService from "@/services/movieService";

/**
 * helper to create mock service with getPaginated method
 */
function createMockService() {
    return {
        getPaginated: vi.fn(() => ({
            request: Promise.resolve({
                data: {
                    page: 1,
                    total_pages: 10,
                    total_results: 200,
                    results: [],
                },
            }),
            cancel: vi.fn(),
        })),
    };
}

describe("routeConfigHelper - pagination metadata support", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    /**
     * test: browse endpoint fetcher accepts tmdb_page_start parameter
     *
     * scenario: general browse route (replaced popular/top-rated per ADR-002)
     * expected: fetcher signature accepts optional third parameter
     */
    describe("browse endpoint fetcher", () => {
        it("should accept tmdb_page_start parameter for browse route", () => {
            // arrange
            const mockService = createMockService();
            vi.spyOn(
                movieService,
                "fetchBrowseMoviesService",
                "get",
            ).mockReturnValue(
                mockService as unknown as typeof movieService.fetchBrowseMoviesService,
            );

            const config = getFetcherAndSource("/browse");

            // act: call fetcher with tmdb_page_start
            config.fetcher(2, { with_genres: "28" }, 5);

            // assert: service receives parameter
            expect(mockService.getPaginated).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 2,
                    with_genres: "28",
                    tmdb_page_start: 5,
                }),
            );
        });

        it("should omit tmdb_page_start when undefined", () => {
            // arrange
            const mockService = createMockService();
            vi.spyOn(
                movieService,
                "fetchBrowseMoviesService",
                "get",
            ).mockReturnValue(
                mockService as unknown as typeof movieService.fetchBrowseMoviesService,
            );

            const config = getFetcherAndSource("/browse");

            // act: call fetcher without tmdb_page_start
            config.fetcher(1, {});

            // assert: parameter not in request
            expect(mockService.getPaginated).toHaveBeenCalledWith(
                expect.not.objectContaining({
                    tmdb_page_start: expect.anything(),
                }),
            );
        });
    });

    /**
     * test: Now Playing and Upcoming endpoints accept tmdb_page_start
     *
     * scenario: date-constrained list endpoints
     * expected: parameter passes through to service
     */
    describe("date-constrained endpoints", () => {
        it("should accept tmdb_page_start parameter for now-playing route", () => {
            // arrange
            const mockService = createMockService();
            vi.spyOn(
                movieService,
                "fetchNowPlayingMoviesService",
                "get",
            ).mockReturnValue(
                mockService as unknown as typeof movieService.fetchNowPlayingMoviesService,
            );

            const config = getFetcherAndSource("/browse/now-playing");

            // act
            config.fetcher(2, { vote_average_gte: 7.0 }, 4);

            // assert
            expect(mockService.getPaginated).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 2,
                    vote_average_gte: 7.0,
                    tmdb_page_start: 4,
                }),
            );
        });

        it("should accept tmdb_page_start parameter for upcoming route", () => {
            // arrange
            const mockUpcomingService = createMockService();
            vi.spyOn(movieService, "fetchUpcomingMovies").mockReturnValue(
                mockUpcomingService as unknown as ReturnType<
                    typeof movieService.fetchUpcomingMovies
                >,
            );

            const config = getFetcherAndSource("/browse/upcoming");

            // act
            config.fetcher(1, {}, 3);

            // assert
            expect(mockUpcomingService.getPaginated).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 1,
                    tmdb_page_start: 3,
                }),
            );
        });
    });

    /**
     * test: search endpoint accepts tmdb_page_start
     *
     * scenario: user has active search query
     * expected: parameter included in search params
     */
    describe("search endpoint", () => {
        it("should accept tmdb_page_start parameter for search route", () => {
            // arrange
            const mockService = createMockService();
            vi.spyOn(
                movieService,
                "fetchSearchMoviesService",
                "get",
            ).mockReturnValue(
                mockService as unknown as typeof movieService.fetchSearchMoviesService,
            );

            // mock window.location.search for query param
            Object.defineProperty(window, "location", {
                value: {
                    search: "?query=avatar",
                },
                writable: true,
            });

            const config = getFetcherAndSource("/search");

            // act
            config.fetcher(2, { with_genres: "28" }, 6);

            // assert
            expect(mockService.getPaginated).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 2,
                    query: "avatar",
                    with_genres: "28",
                    tmdb_page_start: 6,
                }),
            );
        });
    });

    /**
     * test: default route (fallback) accepts tmdb_page_start
     *
     * scenario: unknown route falls back to browse
     * expected: parameter passes through
     */
    describe("default route (fallback)", () => {
        it("should accept tmdb_page_start parameter for default route", () => {
            // arrange
            const mockService = createMockService();
            vi.spyOn(
                movieService,
                "fetchBrowseMoviesService",
                "get",
            ).mockReturnValue(
                mockService as unknown as typeof movieService.fetchBrowseMoviesService,
            );

            const config = getFetcherAndSource("/unknown-route");

            // act
            config.fetcher(1, {}, 2);

            // assert
            expect(mockService.getPaginated).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 1,
                    tmdb_page_start: 2,
                }),
            );
        });
    });

    /**
     * test: backward compatibility - works without parameter
     *
     * scenario: existing code doesn't pass tmdb_page_start
     * expected: functions normally, parameter not in request
     */
    describe("backward compatibility", () => {
        it("should work without tmdb_page_start parameter", () => {
            // arrange
            const mockService = createMockService();
            vi.spyOn(
                movieService,
                "fetchBrowseMoviesService",
                "get",
            ).mockReturnValue(
                mockService as unknown as typeof movieService.fetchBrowseMoviesService,
            );

            const config = getFetcherAndSource("/browse");

            // act: call with old signature (page, filters)
            config.fetcher(1, { vote_average_gte: 8.0 });

            // assert: works normally, no tmdb_page_start in params
            expect(mockService.getPaginated).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 1,
                    vote_average_gte: 8.0,
                }),
            );
            expect(mockService.getPaginated).toHaveBeenCalledWith(
                expect.not.objectContaining({
                    tmdb_page_start: expect.anything(),
                }),
            );
        });
    });
});

it("matches the router’s case-insensitive catalog paths", () => {
    expect(getFetcherAndSource("/Browse/Now-Playing").source).toBe(
        "now-playing",
    );
});
