import { useCallback } from "react";
import type { MovieListResponse } from "@/services/movieService";
import type { BrowseParams } from "@/types/browseTypes";
import { mapBrowseParamsToApi } from "@/utilities/browseParamMapper";

/**
 * movie fetch router hook
 *
 * **purpose:** wraps movie fetchers with browse parameter mapping, providing a
 * consistent interface for the pagination hooks.
 *
 * **responsibilities:**
 * - maps UI browse state to API parameters via mapBrowseParamsToApi
 * - manages stable references to prevent unnecessary re-renders
 * - returns a fetcher function compatible with the pagination hooks
 *
 * **example:**
 * ```typescript
 * const routedFetcher = useMovieFetchRouter({
 *   fetcher: discoverMoviesFetcher,  // Base fetcher from routeConfigHelper
 *   browseParams: { genres: [28], sortBy: 'popularity.desc' }
 * });
 * ```
 *
 * @param options.fetcher - base fetcher from routeConfigHelper (discover, top-rated, etc.)
 * @param options.browseParams - current UI browse state
 * @returns fetcher function that accepts a page number
 */

// type for fetcher function signature
type FetcherFn = (
    page: number,
    params?: Record<string, string | number | number[]>,
    tmdb_page_start?: number,
) => {
    request: Promise<{ data: MovieListResponse }>;
    cancel: () => void;
};

interface UseMovieFetchRouterOptions {
    fetcher: FetcherFn;
    browseParams: BrowseParams;
}

export function useMovieFetchRouter({
    fetcher,
    browseParams,
}: UseMovieFetchRouterOptions): (
    page: number,
    tmdb_page_start?: number,
) => {
    request: Promise<{ data: MovieListResponse }>;
    cancel: () => void;
} {
    const routedFetcher = useCallback(
        (page: number, tmdb_page_start?: number) => {
            // map browse params to API parameters
            const apiParams = mapBrowseParamsToApi(browseParams);

            // always use the base fetcher (discover, top-rated, etc.)
            return fetcher(page, apiParams, tmdb_page_start);
        },
        [browseParams, fetcher],
    );

    return routedFetcher;
}
