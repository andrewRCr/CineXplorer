import {
    fetchPaginatedMovies,
    fetchSearchMoviesService,
} from "@/services/movieService";
import { getOrderedListPickerPaginationContextId } from "@/services/paginationContext";
import type { ReadOptions } from "@/services/httpService";
import { readSession, sessionKey, type FirstReadContext } from "@/lib/session";
import {
    getUserMovies,
    type UserMoviesQueryParams,
} from "@/services/userMovieService";
import {
    getMovieEntries,
    getActivity,
    getHistory,
    getHistoryChanges,
    type OrderedMovieList,
    type HistoryGroupKey,
    type ActivityParams,
} from "@/services/userMovieDataService";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import {
    fetchMovieDetail,
    searchMovies,
    getFeaturedMovie,
    getNowPlayingMovies,
    getUpcomingMovies,
} from "@/services/movieService";
import { homeReadOptions, homeSectionOptions } from "@/services/homeRequests";
import { getMoviePickerPaginationContextId } from "@/services/paginationContext";
import type { MovieDetail, MoviePickerItem } from "@/types/movie";
import type { BrowseParams } from "@/types/browseTypes";

export const virtualizedMoviesKey = (
    source: string | undefined,
    query: string | undefined,
    browseParams: BrowseParams | undefined,
) => ["movies", "virtualized", source, query, browseParams] as const;

export const infiniteMoviesKey = (
    source: string | undefined,
    query: string | undefined,
    browseParams: BrowseParams | undefined,
) => ["movies", "infinite", source, query, browseParams] as const;

export const libraryKey = ["library"] as const;

// Link the query lifetime to the service's existing cancellation contract.
function readWithSignal<T>(
    signal: AbortSignal,
    operation: { request: Promise<{ data: T }>; cancel: () => void },
): Promise<T> {
    const { request, cancel } = operation;
    if (signal.aborted) cancel();
    signal.addEventListener("abort", cancel, { once: true });
    return request
        .then((response) => response.data)
        .finally(() => signal.removeEventListener("abort", cancel));
}

export const movieDetailQuery = (tmdbId: number) =>
    queryOptions({
        queryKey: ["movies", "detail", tmdbId] as const,
        queryFn: ({ signal }) =>
            readWithSignal(signal, fetchMovieDetail().get<MovieDetail>(tmdbId)),
    });

export const libraryQuery = (
    params: UserMoviesQueryParams,
    options?: ReadOptions,
) =>
    queryOptions({
        queryKey: [...libraryKey, params] as const,
        queryFn: ({ signal }) =>
            readWithSignal(signal, getUserMovies(params, options)),
    });

export const orderedMovieListQuery = (list: OrderedMovieList) =>
    libraryQuery(
        {
            [list === "next_up" ? "next_up" : "favorite"]: true,
            sort: "place",
            page_size: 100,
        },
        { shouldReportServerError: () => false },
    );

export const orderedListPickerSearchQuery = (text: string) =>
    queryOptions({
        queryKey: ["movies", "ordered-list-picker", text] as const,
        queryFn: async ({ signal }) => {
            const page = await readWithSignal(
                signal,
                fetchPaginatedMovies(
                    fetchSearchMoviesService,
                    { query: text, page: 1 },
                    {
                        headers: {
                            "X-Pagination-Context":
                                getOrderedListPickerPaginationContextId(),
                        },
                        shouldReportServerError: () => false,
                    },
                ),
            );
            return (page.results ?? []).slice(0, 10);
        },
    });

export const libraryPagesQuery = (params: UserMoviesQueryParams) =>
    infiniteQueryOptions({
        queryKey: [...libraryKey, "pages", params] as const,
        initialPageParam: 1,
        queryFn: ({ signal, pageParam }) =>
            readWithSignal(
                signal,
                getUserMovies({ ...params, page: pageParam, page_size: 100 }),
            ),
        getNextPageParam: (lastPage) =>
            lastPage.page < lastPage.total_pages
                ? lastPage.page + 1
                : undefined,
    });

export const sessionQuery = (firstRead?: FirstReadContext) =>
    queryOptions({
        queryKey: sessionKey,
        queryFn: ({ client, signal }) => readSession(client, firstRead, signal),
        retry: false,
        staleTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

export const homeWindowQuery = (window: "now-playing" | "upcoming") =>
    queryOptions({
        queryKey: ["movies", "home", window] as const,
        queryFn: ({ signal }) =>
            readWithSignal(
                signal,
                (window === "now-playing"
                    ? getNowPlayingMovies
                    : getUpcomingMovies)({ page: 1 }, homeSectionOptions),
            ),
    });

export const featuredFilmQuery = (film?: number) =>
    queryOptions({
        queryKey: ["featured", film ?? null] as const,
        staleTime: Infinity,
        gcTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        queryFn: ({ signal }) => readWithSignal(signal, getFeaturedMovie(film)),
    });

export const homeWatchlistQuery = () =>
    libraryQuery(
        { watchlist: true, sort: "queue", page: 1, page_size: 20 },
        homeReadOptions,
    );

export const entriesKey = ["entries"] as const;
export const movieEntriesQuery = (tmdbId: number) =>
    queryOptions({
        queryKey: [...entriesKey, "movie", tmdbId] as const,
        queryFn: ({ signal }) =>
            readWithSignal(signal, getMovieEntries(tmdbId)),
    });
export const activityQuery = (params: ActivityParams, options?: ReadOptions) =>
    queryOptions({
        queryKey: [...entriesKey, "activity", params] as const,
        queryFn: ({ signal }) =>
            readWithSignal(signal, getActivity(params, options)),
    });

export const historyPagesQuery = () =>
    infiniteQueryOptions({
        queryKey: [...libraryKey, "history"] as const,
        initialPageParam: 1,
        queryFn: ({ signal, pageParam }) =>
            readWithSignal(
                signal,
                getHistory({ page: pageParam, page_size: 100 }),
            ),
        getNextPageParam: (lastPage) =>
            lastPage.page < lastPage.total_pages
                ? lastPage.page + 1
                : undefined,
    });

export const historyChangesQuery = (group: HistoryGroupKey) =>
    infiniteQueryOptions({
        queryKey: [...libraryKey, "history", "changes", group] as const,
        initialPageParam: 1,
        queryFn: ({ signal, pageParam }) =>
            readWithSignal(
                signal,
                getHistoryChanges({
                    ...group,
                    page: pageParam,
                    page_size: 100,
                }),
            ),
        getNextPageParam: (lastPage) =>
            lastPage.page < lastPage.total_pages
                ? lastPage.page + 1
                : undefined,
    });

export const homeActivityQuery = () =>
    activityQuery({ page: 1, page_size: 5 }, homeReadOptions);

export const moviePickerQuery = (text: string) =>
    queryOptions({
        queryKey: ["movies", "picker", text] as const,
        queryFn: async ({ signal }): Promise<MoviePickerItem[]> => {
            const page = await readWithSignal(
                signal,
                searchMovies(
                    { query: text, page: 1 },
                    {
                        headers: {
                            "X-Pagination-Context":
                                getMoviePickerPaginationContextId(),
                        },
                    },
                ),
            );
            return (page.results ?? []).slice(0, 10).map((film) => ({
                tmdbId: film.tmdb_id,
                title: film.title,
                year: film.release_date?.slice(0, 4) || null,
                posterPath: film.poster_path ?? null,
            }));
        },
    });
