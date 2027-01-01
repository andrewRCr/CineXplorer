/**
 * tests for browse parameter utility functions
 *
 * tests cover:
 * - countActiveParams: counting active FILTER groups (excludes sort)
 * - isDefaultSort: checking if sort is default
 */

import { describe, it, expect } from "vitest";
import { countActiveParams, isDefaultSort } from "@/utilities/browseParamUtils";
import {
    DEFAULT_BROWSE_PARAMS,
    DEFAULT_SORT,
} from "@/constants/browseDefaults";
import type { BrowseParams } from "@/types/browseTypes";

/** helper to create params with specific overrides */
const createParams = (overrides: Partial<BrowseParams> = {}): BrowseParams => ({
    ...DEFAULT_BROWSE_PARAMS,
    ...overrides,
});

describe("browseParamUtils", () => {
    /**
     * countActiveParams - count active FILTER groups (EXCLUDES sort)
     *
     * sort is not counted because it's not a filter - it's a user preference.
     * maximum count: 5 (genres, year, rating, language, certifications)
     */
    describe("countActiveParams", () => {
        it("returns 0 for default params", () => {
            expect(countActiveParams(DEFAULT_BROWSE_PARAMS)).toBe(0);
        });

        it("counts genres as 1 regardless of count", () => {
            expect(countActiveParams(createParams({ genres: [28] }))).toBe(1);
            expect(
                countActiveParams(createParams({ genres: [28, 12, 878] })),
            ).toBe(1);
        });

        it("counts year range as 1 when minYear set", () => {
            expect(countActiveParams(createParams({ minYear: "2020" }))).toBe(
                1,
            );
        });

        it("counts year range as 1 when maxYear set", () => {
            expect(countActiveParams(createParams({ maxYear: "2024" }))).toBe(
                1,
            );
        });

        it("counts year range as 1 when both set", () => {
            expect(
                countActiveParams(
                    createParams({ minYear: "2020", maxYear: "2024" }),
                ),
            ).toBe(1);
        });

        it("counts rating range as 1 when minRating set", () => {
            expect(countActiveParams(createParams({ minRating: "7" }))).toBe(1);
        });

        it("counts rating range as 1 when maxRating set", () => {
            expect(countActiveParams(createParams({ maxRating: "9" }))).toBe(1);
        });

        it("counts rating range as 1 when both set", () => {
            expect(
                countActiveParams(
                    createParams({ minRating: "7", maxRating: "9" }),
                ),
            ).toBe(1);
        });

        // KEY TEST: sort should NOT be counted
        it("does NOT count non-default sort", () => {
            expect(
                countActiveParams(
                    createParams({ sortBy: "vote_average.desc" }),
                ),
            ).toBe(0);
        });

        it("counts language as 1", () => {
            expect(countActiveParams(createParams({ language: "en" }))).toBe(1);
        });

        it("correctly counts all 5 filter groups (excludes sort)", () => {
            // all 5 filter groups active + sort (sort not counted)
            expect(
                countActiveParams(
                    createParams({
                        genres: [28],
                        minYear: "2020",
                        minRating: "7",
                        sortBy: "vote_average.desc", // not counted
                        language: "en",
                        certifications: ["PG-13"],
                    }),
                ),
            ).toBe(5); // genres, year, rating, language, certifications
        });

        it("correctly counts mix of active params", () => {
            expect(
                countActiveParams(
                    createParams({
                        genres: [28, 12],
                        minYear: "2020",
                        maxYear: "2024",
                        language: "fr",
                    }),
                ),
            ).toBe(3); // genres + year range + language
        });
    });

    describe("isDefaultSort", () => {
        it("returns true for popularity.desc", () => {
            expect(isDefaultSort("popularity.desc")).toBe(true);
            expect(isDefaultSort(DEFAULT_SORT)).toBe(true);
        });

        it("returns false for other sort values", () => {
            expect(isDefaultSort("vote_average.desc")).toBe(false);
            expect(isDefaultSort("release_date.desc")).toBe(false);
            expect(isDefaultSort("release_date.asc")).toBe(false);
            expect(isDefaultSort("original_title.asc")).toBe(false);
        });

        it("returns false for empty string", () => {
            expect(isDefaultSort("")).toBe(false);
        });

        it("returns false for invalid values", () => {
            expect(isDefaultSort("invalid")).toBe(false);
            expect(isDefaultSort("popularity.asc")).toBe(false);
        });
    });
});
