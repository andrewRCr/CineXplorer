/**
 * search parameter mapping utilities
 *
 * maps frontend SearchParams to API parameters for the search endpoint.
 * mirrors the pattern in browseParamMapper.ts for consistency.
 */

import type { SearchParams } from "@/types/searchTypes";

/**
 * API parameters for the search endpoint
 *
 * these are the actual query parameters sent to the backend search API
 */
export interface SearchApiParams {
    query: string;
    page?: number;
    // future expansion:
    // year_min?: number;
    // year_max?: number;
    // vote_average_gte?: number;
    // vote_average_lte?: number;
}

/**
 * maps SearchParams to API parameters
 *
 * @param searchParams - frontend search parameters
 * @returns API-ready parameters object
 */
export function mapSearchParamsToApi(
    searchParams: SearchParams,
): SearchApiParams {
    return {
        query: searchParams.query,
    };
}
