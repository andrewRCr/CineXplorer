import {
    useInfiniteQuery,
    type InfiniteData,
    type QueryKey,
    type UseInfiniteQueryResult,
} from "@tanstack/react-query";
import { useMemo } from "react";
import type { MovieListResponse, MovieListItem } from "@/types/movie";

/**
 * options for useInfiniteMovies hook
 */
export interface UseInfiniteMoviesOptions {
    /**
     * query key for TanStack Query cache management.
     * should include all dependencies that affect results (filters, sort, source).
     * example: ['movies', 'discover', { genre: 'action', sort: 'popularity' }].
     */
    queryKey: QueryKey;

    /**
     * fetcher function that returns paginated movie response.
     * receives pageParam (tmdb_page_start) for subsequent pages.
     */
    fetcher: (context: {
        pageParam: number | undefined;
    }) => Promise<MovieListResponse>;

    /**
     * whether the query is enabled. defaults to true.
     */
    enabled?: boolean;
}

/**
 * return type for useInfiniteMovies hook
 */
type MovieInfiniteQueryResult = UseInfiniteQueryResult<
    InfiniteData<MovieListResponse>,
    Error
>;

export interface UseInfiniteMoviesResult {
    /** flattened array of movies from all fetched pages */
    movies: MovieListItem[];

    /** raw pages array from TanStack Query (for sequential/discrete page access) */
    pages: MovieListResponse[];

    /** total number of fetched pages */
    pageCount: number;

    /** total results from API (from first page response) */
    totalResults: number | undefined;

    /** fetch the next page of results */
    fetchNextPage: MovieInfiniteQueryResult["fetchNextPage"];

    /** whether there are more pages to fetch */
    hasNextPage: boolean;

    /** whether the first read has brought neither data nor an error */
    isLoading: boolean;

    /** whether any fetch is in progress (initial or subsequent) */
    isFetching: boolean;

    /** whether a subsequent page fetch is in progress */
    isFetchingNextPage: boolean;
    /** whether fetching the next page failed */
    isFetchNextPageError: boolean;

    /** whether the query is in an error state */
    isError: boolean;

    /** whether the query is in a success state */
    isSuccess: boolean;

    /** refetch the query */
    refetch: MovieInfiniteQueryResult["refetch"];
}

/**
 * infinite scroll hook for movie fetching
 *
 * wraps TanStack Query's useInfiniteQuery with movie-specific logic:
 * - uses next_tmdb_page_start for cursor-based pagination
 * - flattens pages into single movies array for consumers
 * - handles loading, error, and pagination states
 *
 * @example
 * ```typescript
 * const { movies, fetchNextPage, hasNextPage, isLoading } = useInfiniteMovies({
 *   queryKey: ['movies', 'browse', { genre: selectedGenre }],
 *   fetcher: ({ pageParam }) => browseMovies({ tmdb_page_start: pageParam }),
 * });
 * ```
 */
export function useInfiniteMovies({
    queryKey,
    fetcher,
    enabled = true,
}: UseInfiniteMoviesOptions): UseInfiniteMoviesResult {
    const query = useInfiniteQuery({
        queryKey,
        queryFn: fetcher,
        enabled,
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (lastPage) => {
            // use next_tmdb_page_start as cursor for next page.
            // returns undefined when null/undefined (signals no more pages).
            return lastPage.next_tmdb_page_start ?? undefined;
        },
    });

    const queryPages = query.data?.pages;

    // flatten all pages into single movies array (for infinite scroll)
    const movies = useMemo(() => {
        if (!queryPages) return [];
        return queryPages.flatMap((page) => page.results ?? []);
    }, [queryPages]);

    // raw pages array (for sequential/discrete page access)
    const pages = useMemo(() => {
        return queryPages ?? [];
    }, [queryPages]);

    // total results from first page (consistent across all pages)
    const totalResults = pages[0]?.total_results;

    return {
        movies,
        pages,
        pageCount: pages.length,
        totalResults,
        fetchNextPage: query.fetchNextPage,
        hasNextPage: query.hasNextPage ?? false,
        isLoading: query.isPending,
        isFetching: query.isFetching,
        isFetchingNextPage: query.isFetchingNextPage,
        isFetchNextPageError: query.isFetchNextPageError,
        isError: query.isError,
        isSuccess: query.isSuccess,
        refetch: query.refetch,
    };
}
