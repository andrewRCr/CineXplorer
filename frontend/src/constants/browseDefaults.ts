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

/** the initial filters and sort for a collection */
export const DEFAULT_BROWSE_PARAMS: BrowseParams = {
    ...clearedFilters(),
    sortBy: DEFAULT_SORT,
};
