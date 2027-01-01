/**
 * tests for browseUrlSync URL parsing utilities
 *
 * tests cover:
 * - parseBrowseParamsFromUrl: extracting browse state from URL query strings
 *   - valid URL parsing (all params, partial params, defaults)
 *   - invalid/malformed URL handling (graceful degradation)
 *   - edge cases (empty values, encoding, whitespace)
 */

import { describe, it, expect } from "vitest";
import {
    generateBrowseUrl,
    parseBrowseParamsFromUrl,
    readBrowseParams,
} from "@/utilities/browseUrlSync";
import type { BrowseParams } from "@/types/browseTypes";
import { filterYears } from "@/constants/filterBounds";
import {
    DEFAULT_BROWSE_PARAMS,
    DEFAULT_SORT,
} from "@/constants/browseDefaults";

describe("parseBrowseParamsFromUrl", () => {
    /**
     * valid URL parsing scenarios
     *
     * tests that well-formed URL parameters are correctly parsed into BrowseParams
     */
    describe("valid URL parsing", () => {
        it("returns all defaults for empty search string", () => {
            const result = parseBrowseParamsFromUrl("");
            expect(result).toEqual(DEFAULT_BROWSE_PARAMS);
        });

        it("returns all defaults for search string with only question mark", () => {
            const result = parseBrowseParamsFromUrl("?");
            expect(result).toEqual(DEFAULT_BROWSE_PARAMS);
        });

        it("parses single genre as array", () => {
            const result = parseBrowseParamsFromUrl("?genres=28");
            expect(result.genres).toEqual([28]);
        });

        it("parses multiple genres as comma-separated integers", () => {
            const result = parseBrowseParamsFromUrl("?genres=28,12,878");
            expect(result.genres).toEqual([28, 12, 878]);
        });

        it("parses sortBy parameter", () => {
            const result = parseBrowseParamsFromUrl(
                "?sortBy=vote_average.desc",
            );
            expect(result.sortBy).toBe("vote_average.desc");
        });

        it("parses year range parameters", () => {
            const result = parseBrowseParamsFromUrl(
                "?minYear=2020&maxYear=2024",
            );
            expect(result.minYear).toBe("2020");
            expect(result.maxYear).toBe("2024");
        });

        it("parses rating range parameters", () => {
            const result = parseBrowseParamsFromUrl(
                "?minRating=7.0&maxRating=9.5",
            );
            expect(result.minRating).toBe("7.0");
            expect(result.maxRating).toBe("9.5");
        });

        it("parses language parameter", () => {
            const result = parseBrowseParamsFromUrl("?language=en");
            expect(result.language).toBe("en");
        });

        it("parses single certification as array", () => {
            const result = parseBrowseParamsFromUrl("?certifications=PG-13");
            expect(result.certifications).toEqual(["PG-13"]);
        });

        it("parses multiple certifications as comma-separated strings", () => {
            const result = parseBrowseParamsFromUrl(
                "?certifications=PG,PG-13,R",
            );
            expect(result.certifications).toEqual(["PG", "PG-13", "R"]);
        });

        it("parses all parameters together", () => {
            const search =
                "?genres=878,28&sortBy=release_date.desc&minYear=2020&maxYear=2024&minRating=7&maxRating=10&language=en&certifications=PG-13,R";
            const result = parseBrowseParamsFromUrl(search);

            expect(result).toEqual({
                genres: [878, 28],
                sortBy: "release_date.desc",
                minYear: "2020",
                maxYear: "2024",
                minRating: "7",
                maxRating: "10",
                language: "en",
                certifications: ["PG-13", "R"],
            });
        });

        it("applies defaults for missing parameters", () => {
            const result = parseBrowseParamsFromUrl("?genres=28");

            expect(result.genres).toEqual([28]);
            // all other fields should be defaults
            expect(result.sortBy).toBe(DEFAULT_SORT);
            expect(result.minYear).toBe("");
            expect(result.maxYear).toBe("");
            expect(result.minRating).toBe("");
            expect(result.maxRating).toBe("");
            expect(result.language).toBe("");
            expect(result.certifications).toEqual([]);
        });
    });

    /**
     * invalid/malformed URL handling
     *
     * tests graceful degradation when URL parameters contain invalid values.
     * the parser should not throw and should return sensible defaults for invalid input.
     */
    describe("invalid/malformed URL handling", () => {
        it("filters invalid genre IDs from mixed valid/invalid input", () => {
            const result = parseBrowseParamsFromUrl("?genres=abc,28,xyz,12");
            expect(result.genres).toEqual([28, 12]);
        });

        it("returns empty array when all genre IDs are invalid", () => {
            const result = parseBrowseParamsFromUrl("?genres=abc,xyz,def");
            expect(result.genres).toEqual([]);
        });

        it("filters float genre values to integers via parseInt", () => {
            // parseInt("28.5") returns 28
            const result = parseBrowseParamsFromUrl("?genres=28.5,12.9");
            expect(result.genres).toEqual([28, 12]);
        });

        it("passes through non-numeric year values as-is", () => {
            // current behavior: no validation on year strings
            const result = parseBrowseParamsFromUrl("?minYear=abc&maxYear=xyz");
            expect(result.minYear).toBe("abc");
            expect(result.maxYear).toBe("xyz");
        });

        it("passes through non-numeric rating values as-is", () => {
            // current behavior: no validation on rating strings
            const result = parseBrowseParamsFromUrl(
                "?minRating=high&maxRating=low",
            );
            expect(result.minRating).toBe("high");
            expect(result.maxRating).toBe("low");
        });

        it("passes through unknown sortBy value as-is (type coercion)", () => {
            const result = parseBrowseParamsFromUrl(
                "?sortBy=invalid_sort_value",
            );
            expect(result.sortBy).toBe("invalid_sort_value");
        });

        it("handles negative genre IDs (parsed as valid integers)", () => {
            const result = parseBrowseParamsFromUrl("?genres=-1,28,-99");
            expect(result.genres).toEqual([-1, 28, -99]);
        });

        it("handles negative year values as strings", () => {
            const result = parseBrowseParamsFromUrl("?minYear=-100");
            expect(result.minYear).toBe("-100");
        });

        it("ignores unknown parameters", () => {
            const result = parseBrowseParamsFromUrl(
                "?genres=28&unknownParam=value&anotherUnknown=123",
            );
            expect(result.genres).toEqual([28]);
            // unknown params should not appear in result
            expect(result).not.toHaveProperty("unknownParam");
            expect(result).not.toHaveProperty("anotherUnknown");
        });
    });

    /**
     * edge cases
     *
     * tests boundary conditions and special handling for unusual but valid inputs
     */
    describe("edge cases", () => {
        it("treats empty param value as missing (genres=)", () => {
            const result = parseBrowseParamsFromUrl("?genres=");
            expect(result.genres).toEqual([]);
        });

        it("treats empty param value as missing (certifications=)", () => {
            const result = parseBrowseParamsFromUrl("?certifications=");
            expect(result.certifications).toEqual([]);
        });

        it("handles many genres", () => {
            const manyGenres = Array.from({ length: 50 }, (_, i) => i + 1).join(
                ",",
            );
            const result = parseBrowseParamsFromUrl(`?genres=${manyGenres}`);
            expect(result.genres.length).toBe(50);
            expect(result.genres[0]).toBe(1);
            expect(result.genres[49]).toBe(50);
        });

        it("handles genres with trailing comma", () => {
            const result = parseBrowseParamsFromUrl("?genres=28,12,");
            // filter(Boolean) removes empty strings from split
            expect(result.genres).toEqual([28, 12]);
        });

        it("handles genres with leading comma", () => {
            const result = parseBrowseParamsFromUrl("?genres=,28,12");
            expect(result.genres).toEqual([28, 12]);
        });

        it("handles genres with multiple consecutive commas", () => {
            const result = parseBrowseParamsFromUrl("?genres=28,,,,12");
            expect(result.genres).toEqual([28, 12]);
        });

        it("handles certifications with empty values in sequence", () => {
            const result = parseBrowseParamsFromUrl("?certifications=PG,,R,");
            expect(result.certifications).toEqual(["PG", "R"]);
        });

        it("preserves case sensitivity in all string values", () => {
            const result = parseBrowseParamsFromUrl(
                "?language=EN&sortBy=Vote_Average.Desc",
            );
            expect(result.language).toBe("EN");
            expect(result.sortBy).toBe("Vote_Average.Desc");
        });

        it("ignores query parameter (handled separately via searchQuery path)", () => {
            // query param is parsed separately in MovieCollectionLayout, not via browseParams
            const result = parseBrowseParamsFromUrl("?query=batman&genres=28");
            expect(result).not.toHaveProperty("query");
            expect(result.genres).toEqual([28]);
        });
    });
});

describe("readBrowseParams", () => {
    const { current, last } = filterYears();

    it.each([
        ["minYear=2005&maxYear=2005", { minYear: "2005", maxYear: "2005" }],
        ["minYear=2025", { minYear: "2025" }],
        ["maxYear=2025", { maxYear: "2025" }],
        [
            `minYear=1900&maxYear=${last}`,
            { minYear: "1900", maxYear: String(last) },
        ],
        ["minRating=0&maxRating=10", { minRating: "0", maxRating: "10" }],
        ["trace=&trace=next", {}],
        [
            "sortBy=%72elease_date.desc&certifications=R%2CPG-13&trace=two+words&language=fr&genres=35,28",
            {
                genres: [35, 28],
                language: "fr",
                certifications: ["R", "PG-13"],
                sortBy: "release_date.desc",
            },
        ],
    ] satisfies [string, Partial<BrowseParams>][])(
        "keeps %s exactly",
        (query, expected) => {
            const browseParams = { ...DEFAULT_BROWSE_PARAMS, ...expected };
            expect(readBrowseParams(query)).toEqual({
                browseParams,
                isExact: true,
            });
            expect(readBrowseParams(generateBrowseUrl(browseParams))).toEqual({
                browseParams,
                isExact: true,
            });
        },
    );

    it.each([
        ["minYear=no&maxYear=1999", { maxYear: "1999" }],
        ["minYear=2005&maxYear=2005x", { minYear: "2005" }],
        ["minYear=2005%0A", {}],
        ["minRating=no&maxRating=5", { maxRating: "5" }],
        ["genres=99999", {}],
        ["certifications=TV-MA,PG", { certifications: ["PG"] }],
        ["language=xx", {}],
        ["sortBy=unexpected", {}],
        ["genres=28junk", {}],
        ["genres=35,28,35", { genres: [35, 28] }],
        ["certifications=R,PG,R", { certifications: ["R", "PG"] }],
        ["language=fr&language=fr", { language: "fr" }],
        ["language=xx&language=fr", {}],
        ["minYear=1999&minYear=2000", { minYear: "1999" }],
        ["minRating=7.12345678", { minRating: "7.1" }],
        ["minRating=7.0", { minRating: "7" }],
        ["minRating=.5", { minRating: "0.5" }],
        ["minRating=.35", { minRating: "0.4" }],
        ["minRating=4.35", { minRating: "4.4" }],
        ["minRating=8&maxRating=5", { minRating: "5", maxRating: "8" }],
        ["minRating=11&maxRating=5", { minRating: "5" }],
        ["minRating=-1&maxRating=5", { maxRating: "5" }],
        ["minRating=7e0&maxRating=8.0.0", {}],
        ["minRating=+7&maxRating=%2B8", {}],
        ["minYear=2005&maxYear=1990", { minYear: "1990", maxYear: "2005" }],
        ["minYear=1899&maxYear=1999", { maxYear: "1999" }],
        [`minYear=${current + 1}`, {}],
        [`minYear=1999&maxYear=${last + 1}`, { minYear: "1999" }],
        [`minYear=${last + 1}&maxYear=1999`, { minYear: "1999" }],
        [
            "sortBy=popularity.desc&genres=&language=&certifications=&minRating=",
            {},
        ],
    ] satisfies [string, Partial<BrowseParams>][])(
        "corrects %s",
        (query, expected) => {
            expect(readBrowseParams(query)).toEqual({
                browseParams: { ...DEFAULT_BROWSE_PARAMS, ...expected },
                isExact: false,
            });
        },
    );
});
