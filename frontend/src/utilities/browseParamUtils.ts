import type { BrowseParams } from "@/types/browseTypes";
import { DEFAULT_SORT } from "@/constants/browseDefaults";

/**
 * counts the number of active FILTER parameters (excludes sort).
 *
 * sort is intentionally excluded because it's a user preference, not a filter.
 * this count is used for UI indicators like "X filters active".
 *
 * counting logic:
 * - genres: counts as 1 if any selected (not per-genre)
 * - year range: counts as 1 if either min or max is set
 * - rating range: counts as 1 if either min or max is set
 * - language: counts as 1 if set
 * - certifications: counts as 1 if any selected
 *
 * note: search query is NOT part of BrowseParams - it flows through a separate path.
 *
 * this groups related fields (min/max pairs) to provide a user-friendly count.
 * maximum possible count: 5 (genres, year, rating, language, certifications).
 *
 * @param params - the browse parameters to count
 * @returns number of active filter groups (0-5)
 */
export function countActiveParams(params: BrowseParams): number {
    let count = 0;

    if (params.genres.length > 0) count++;
    if (params.minYear !== "" || params.maxYear !== "") count++;
    if (params.minRating !== "" || params.maxRating !== "") count++;
    // sort intentionally excluded - it's a preference, not a filter
    if (params.language !== "") count++;
    if ((params.certifications?.length ?? 0) > 0) count++;

    return count;
}

/**
 * checks if the sort value is the default sort order
 *
 * @param sortBy - the sort value to check
 * @returns true if it matches DEFAULT_SORT ("popularity.desc")
 */
export function isDefaultSort(sortBy: string): boolean {
    return sortBy === DEFAULT_SORT;
}
