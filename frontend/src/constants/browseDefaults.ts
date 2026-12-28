/**
 * centralized browse defaults - Single source of truth for browse parameter state
 *
 * these constants define the default/empty state for browse parameters used throughout
 * the application. import from here rather than hardcoding defaults in components.
 *
 * for type definitions, see @/types/browseTypes.ts.
 */
import type { SortOptionValue, BrowseParams } from "@/types/browseTypes";

/**
 * default sort order for movie browsing
 */
export const DEFAULT_SORT: SortOptionValue = "popularity.desc";

export function clearedFilters(): Omit<BrowseParams, "sortBy"> {
    return {
        genres: [],
        minYear: "",
        maxYear: "",
        minRating: "",
        maxRating: "",
        language: "",
        certifications: [],
    };
}

/**
 * default browse parameter state - all parameters inactive
 *
 * used for:
 * - initial state in browse hooks
 * - resetBrowseParams() reset target
 * - comparing against to detect "has active browse params"
 */
export const DEFAULT_BROWSE_PARAMS: BrowseParams = {
    ...clearedFilters(),
    sortBy: DEFAULT_SORT,
};

/**
 * core genre IDs available in the minimal/quick browse UI (Letterboxd-style)
 *
 * these genres appear in the QuickBrowseBar dropdown. all other genres are
 * considered "advanced" and only accessible via the expanded advanced filters panel.
 *
 * selection criteria: most popular/recognizable genres that cover common browsing needs
 * without overwhelming the minimal UI.
 *
 * string format used because URL params and form values are strings.
 */
export const CORE_GENRE_IDS = [
    "28", // Action
    "35", // Comedy
    "99", // Documentary
    "18", // Drama
    "10751", // Family
    "27", // Horror
    "878", // Science Fiction
    "53", // Thriller
] as const;

/**
 * Set version of CORE_GENRE_IDS for O(1) lookup performance
 *
 * use this when checking if a genre ID is a "core" genre vs "advanced-only"
 */
export const CORE_GENRE_IDS_SET: ReadonlySet<string> = new Set(CORE_GENRE_IDS);
