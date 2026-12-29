/**
 * movie search URL synchronization utilities
 *
 * parses URL query strings for movie search parameters.
 * mirrors the pattern in browseUrlSync.ts for consistency.
 */

import type { SearchParams } from "@/types/searchTypes";
import { DEFAULT_SEARCH_PARAMS } from "@/types/searchTypes";

/**
 * parses movie search parameters from URL query string
 *
 * @param search - URL query string (location.search, e.g., "?query=batman")
 * @returns parsed SearchParams object
 *
 * @example
 * parseSearchParamsFromUrl("?query=batman")
 * // => { query: "batman" }
 */
export function parseSearchParamsFromUrl(search: string): SearchParams {
    const params = new URLSearchParams(search);

    return {
        query: params.get("query") || DEFAULT_SEARCH_PARAMS.query,
    };
}
