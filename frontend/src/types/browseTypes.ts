/**
 * browse domain types - single source of truth for browse/filter state
 *
 * this file defines the core types for the movie browsing feature, including:
 * - BrowseParams: the umbrella type for all browse state (filters, sort, search)
 * - SortOptionValue: valid sort values accepted by TMDB API
 * - SortOption: UI option structure for sort dropdowns
 *
 * terminology note:
 * "browse params" encompasses all user-controlled state for movie discovery:
 * search query, genre/year/rating filters, sort order, and language preference.
 * this is distinct from pagination, which is handled separately.
 */

/**
 * valid sort option values for TMDB movie discovery API
 *
 * only includes meaningful sort directions:
 * - popularity.asc removed (produces garbage results - untracked movies)
 * - vote_average.asc removed (produces garbage results - unrated movies)
 * - original_title.desc removed (Z-A broken for Latin languages due to Unicode ordering)
 */
export type SortOptionValue =
    | "popularity.desc"
    | "vote_average.desc"
    | "release_date.desc"
    | "release_date.asc"
    | "original_title.asc";

/**
 * sort option for UI dropdowns
 */
export interface SortOption {
    value: SortOptionValue;
    label: string;
}

/**
 * browse parameters - complete state for movie browsing UI
 *
 * fields:
 * - genres: array of TMDB genre IDs (empty = all genres)
 * - minYear/maxYear: year range filter (empty string = no constraint)
 * - minRating/maxRating: rating range filter (empty string = no constraint)
 * - sortBy: sort order for results
 * - language: ISO 639-1 language code (empty string = all languages)
 * - certifications: array of US MPAA ratings to filter by (empty = all ratings)
 *
 * note: search query is NOT part of BrowseParams. search flows through a separate
 * path (URL ?query= → searchQuery memo → context.query) to avoid key mismatches
 * between scroll save/restore operations.
 *
 * all string fields use empty string ("") as the "not set" value.
 * array fields use empty array ([]) as the "not set" value.
 */
export interface BrowseParams {
    genres: number[];
    minYear: string;
    maxYear: string;
    minRating: string;
    maxRating: string;
    sortBy: SortOptionValue;
    language: string;
    certifications: string[];
}

/**
 * BrowseParams keys as a runtime array - coupled to interface via type checks.
 *
 * used for URL parameter filtering (preserving non-browse params).
 * compile-time checks ensure this stays in sync with BrowseParams interface.
 */
export const BROWSE_PARAM_KEYS = [
    "genres",
    "minYear",
    "maxYear",
    "minRating",
    "maxRating",
    "sortBy",
    "language",
    "certifications",
] as const satisfies readonly (keyof BrowseParams)[];

// compile-time check: error if any BrowseParams key is missing from array
type _AssertKeysComplete =
    Exclude<
        keyof BrowseParams,
        (typeof BROWSE_PARAM_KEYS)[number]
    > extends never
        ? true
        : "Missing keys in BROWSE_PARAM_KEYS";
const _assertKeysComplete: _AssertKeysComplete = true;
void _assertKeysComplete; // prevent unused variable warning

/** a change to browse params: the ones that change, or how to make them from the latest asked for */
export type BrowseParamsChange =
    Partial<BrowseParams> | ((latest: BrowseParams) => BrowseParams);
