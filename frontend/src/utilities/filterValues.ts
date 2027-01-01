import {
    certificationOptions,
    genreOptions,
    languageOptions,
} from "@/constants/browseOptions";
import { filterYears } from "@/constants/filterBounds";
import type { BrowseParams } from "@/types/browseTypes";
import type { CatalogWindow } from "@/utilities/catalogWindow";

/** each filter's name, in the order every form shows them */
export const filterLabels = {
    genre: "Genre",
    year: "Year",
    rating: "Rating",
    certification: "Certification",
    language: "Language",
};
export type FilterName = keyof typeof filterLabels;

// `Object.keys` gives plain strings, and these are all of the labels' own
const filterNames = Object.keys(filterLabels) as FilterName[];

/** the filters a page has. In theaters and Coming soon set their own dates, so they have no year */
export function pageFilters(window: CatalogWindow | null): FilterName[] {
    return window === "now-playing" || window === "upcoming"
        ? filterNames.filter((name) => name !== "year")
        : filterNames;
}

/** a filter that is on: the words its control has room for, and every choice that is on */
export interface FilterValue {
    words: string;
    all: string;
}

/** the choices that are on, in the order the filter lists them */
function chosen(
    options: { value: string; label: string }[],
    values: readonly (string | number)[],
): FilterValue | null {
    const on = new Set(values.map(String));
    const [first, ...rest] = options
        .filter(({ value }) => on.has(value))
        .map(({ label }) => label);
    if (first === undefined) return null;
    return {
        words: rest.length ? `${first} +${rest.length}` : first,
        all: [first, ...rest].join(", "),
    };
}

function yearWords(from: string, to: string): string {
    if (!to) return from && `Since ${from}`;
    if (!from) return `Through ${to}`;
    if (from === to) return from;
    const isDecade = from.endsWith("0") && Number(to) === Number(from) + 9;
    return isDecade ? `${from}s` : `${from}–${to}`;
}

function ratingWords(from: string, to: string): string {
    if (!to) return from && `${from}+`;
    if (!from) return `Up to ${to}`;
    return from === to ? from : `${from}–${to}`;
}

/** what a filter's control says, or null while the filter is off */
export function filterValue(
    filter: FilterName,
    params: BrowseParams,
): FilterValue | null {
    const range = (words: string) => (words ? { words, all: words } : null);
    switch (filter) {
        case "genre":
            return chosen(genreOptions, params.genres);
        case "year":
            return range(yearWords(params.minYear, params.maxYear));
        case "rating":
            return range(ratingWords(params.minRating, params.maxRating));
        case "certification":
            return chosen(certificationOptions, params.certifications);
        case "language":
            return params.language
                ? chosen(languageOptions, [params.language])
                : null;
    }
}

/** a range offered as one press. both ends are always given, so that a press replaces the whole range */
export interface QuickPick {
    label: string;
    range:
        | Pick<BrowseParams, "minYear" | "maxYear">
        | Pick<BrowseParams, "minRating" | "maxRating">;
}

export function quickPicks(
    filter: "year" | "rating",
    today = new Date(),
): QuickPick[] {
    if (filter === "rating")
        return ["5", "6", "7", "8", "9"].map((rating) => ({
            label: `${rating}+`,
            range: { minRating: rating, maxRating: "" },
        }));
    const { current, last } = filterYears(today);
    const years = [current, current - 1].map((year) => ({
        label: String(year),
        range: { minYear: String(year), maxYear: String(year) },
    }));
    const decades = [0, 10, 20, 30, 40, 50].map((back) => ({
        label: `${last - 9 - back}s`,
        range: {
            minYear: String(last - 9 - back),
            maxYear: String(last - back),
        },
    }));
    return [...years, ...decades];
}

const rangeEnds = ["minYear", "maxYear", "minRating", "maxRating"] as const;

/** a pick is on only while the range is exactly its own, so that setting it would change nothing */
export function isPicked({ range }: QuickPick, params: BrowseParams): boolean {
    const picked = { ...params, ...range };
    return rangeEnds.every((end) => picked[end] === params[end]);
}

/** the change a press makes: the pick's range, or no range where the pick was on */
export function pressPick(
    pick: QuickPick,
    params: BrowseParams,
): Partial<BrowseParams> {
    return isPicked(pick, params)
        ? Object.fromEntries(Object.keys(pick.range).map((end) => [end, ""]))
        : pick.range;
}
