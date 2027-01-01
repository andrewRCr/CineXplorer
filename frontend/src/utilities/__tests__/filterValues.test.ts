import { describe, expect, it } from "vitest";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import type { BrowseParams } from "@/types/browseTypes";
import {
    filterValue,
    isPicked,
    pageFilters,
    pressPick,
    quickPicks,
    type FilterName,
} from "@/utilities/filterValues";

const withFilters = (filters: Partial<BrowseParams>): BrowseParams => ({
    ...DEFAULT_BROWSE_PARAMS,
    ...filters,
});

describe("what a filter's control shows", () => {
    it.each<FilterName>([
        "genre",
        "year",
        "rating",
        "certification",
        "language",
    ])("nothing while %s is off", (filter) => {
        expect(filterValue(filter, DEFAULT_BROWSE_PARAMS)).toBeNull();
    });

    it.each<[FilterName, Partial<BrowseParams>, string]>([
        ["genre", { genres: [878] }, "Science Fiction"],
        ["year", { minYear: "2005", maxYear: "2005" }, "2005"],
        ["year", { minYear: "1990", maxYear: "1999" }, "1990s"],
        ["year", { minYear: "2020", maxYear: "2029" }, "2020s"],
        ["year", { minYear: "2025" }, "Since 2025"],
        ["year", { maxYear: "2025" }, "Through 2025"],
        ["year", { minYear: "1990", maxYear: "2005" }, "1990–2005"],
        // nine years from a decade's start are no decade, and nor are ten from inside one
        ["year", { minYear: "1990", maxYear: "1998" }, "1990–1998"],
        ["year", { minYear: "1995", maxYear: "2004" }, "1995–2004"],
        ["rating", { minRating: "7" }, "7+"],
        ["rating", { minRating: "0" }, "0+"],
        ["rating", { maxRating: "5" }, "Up to 5"],
        ["rating", { minRating: "5", maxRating: "7" }, "5–7"],
        ["rating", { minRating: "7", maxRating: "7" }, "7"],
        ["rating", { minRating: "7.3" }, "7.3+"],
        ["certification", { certifications: ["PG-13"] }, "PG-13"],
        ["language", { language: "da" }, "Danish"],
    ])("%s with %o", (filter, filters, words) => {
        expect(filterValue(filter, withFilters(filters))).toEqual({
            words,
            all: words,
        });
    });

    it.each<[FilterName, Partial<BrowseParams>, string, string]>([
        [
            "genre",
            { genres: [53, 878] },
            "Science Fiction +1",
            "Science Fiction, Thriller",
        ],
        [
            "genre",
            { genres: [37, 28, 35] },
            "Action +2",
            "Action, Comedy, Western",
        ],
        [
            "certification",
            { certifications: ["R", "PG-13"] },
            "PG-13 +1",
            "PG-13, R",
        ],
    ])(
        "%s with more than one choice, first the one its list has first",
        (filter, filters, words, all) => {
            expect(filterValue(filter, withFilters(filters))).toEqual({
                words,
                all,
            });
        },
    );
});

describe("a quick pick", () => {
    const pick = (filter: "year" | "rating", label: string) => {
        const found = quickPicks(filter, new Date(2026, 5)).find(
            (choice) => choice.label === label,
        );
        if (!found) throw new Error(`Missing ${label}`);
        return found;
    };

    it("offers this year, last year and six decades", () => {
        expect(
            quickPicks("year", new Date(2026, 5)).map(({ label }) => label),
        ).toEqual([
            "2026",
            "2025",
            "2020s",
            "2010s",
            "2000s",
            "1990s",
            "1980s",
            "1970s",
        ]);
    });

    it("offers five ratings to start from", () => {
        expect(quickPicks("rating").map(({ label }) => label)).toEqual([
            "5+",
            "6+",
            "7+",
            "8+",
            "9+",
        ]);
    });

    it.each<["year" | "rating", string, Partial<BrowseParams>]>([
        ["year", "2026", { minYear: "2026", maxYear: "2026" }],
        ["year", "1990s", { minYear: "1990", maxYear: "1999" }],
        ["year", "2020s", { minYear: "2020", maxYear: "2029" }],
        ["rating", "7+", { minRating: "7", maxRating: "" }],
    ])("for %s, %s sets its whole range", (filter, label, range) => {
        const other = withFilters({
            minYear: "1950",
            maxYear: "1960",
            minRating: "2",
            maxRating: "3",
        });
        expect(isPicked(pick(filter, label), other)).toBe(false);
        expect(pressPick(pick(filter, label), other)).toEqual(range);
        expect(isPicked(pick(filter, label), withFilters(range))).toBe(true);
    });

    it.each<["year" | "rating", string, Partial<BrowseParams>]>([
        ["year", "1990s", { minYear: "1990", maxYear: "1999" }],
        ["rating", "7+", { minRating: "7" }],
    ])("for %s, %s clears the range when it is on", (filter, label, range) => {
        const cleared =
            filter === "year"
                ? { minYear: "", maxYear: "" }
                : { minRating: "", maxRating: "" };
        expect(pressPick(pick(filter, label), withFilters(range))).toEqual(
            cleared,
        );
    });

    it("is off while the range only overlaps its own", () => {
        expect(
            isPicked(pick("rating", "7+"), {
                ...DEFAULT_BROWSE_PARAMS,
                minRating: "7",
                maxRating: "9",
            }),
        ).toBe(false);
        expect(
            isPicked(pick("year", "1990s"), withFilters({ minYear: "1990" })),
        ).toBe(false);
    });
});

describe("the filters a page has", () => {
    it.each([
        ["All films", "browse"],
        ["a page with no window of its own", null],
    ] as const)("all five on %s", (_, window) => {
        expect(pageFilters(window)).toEqual([
            "genre",
            "year",
            "rating",
            "certification",
            "language",
        ]);
    });

    it.each([
        ["In theaters", "now-playing"],
        ["Coming soon", "upcoming"],
    ] as const)("no year on %s, which sets its own dates", (_, window) => {
        expect(pageFilters(window)).toEqual([
            "genre",
            "rating",
            "certification",
            "language",
        ]);
    });
});
