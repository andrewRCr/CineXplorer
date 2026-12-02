/**
 * search-specific type definitions
 *
 * provides clean separation between search and browse parameter types.
 * backend has this separation (SearchServiceParams vs BrowseServiceParams),
 * now frontend matches.
 *
 * for browse types, see @/types/browseTypes.ts.
 */

/**
 * search parameters for movie search functionality
 *
 * currently minimal - just query string. future expansion could include:
 * - year_min, year_max (search within year range)
 * - rating_min, rating_max (search with rating filter)
 * - language (search in specific language).
 */
export interface SearchParams {
    /** the search query string */
    query: string;
}

/**
 * default search parameters - empty/inactive state
 */
export const DEFAULT_SEARCH_PARAMS: SearchParams = {
    query: "",
};
