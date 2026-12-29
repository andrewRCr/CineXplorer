import { getOrderedListPickerPaginationContextId } from "@/services/paginationContext";
import type { ReadOptions } from "@/services/httpService";
import {
    readSession,
    RetryableSessionReadError,
    sessionKey,
    type FirstReadContext,
} from "@/lib/session";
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
    fetchPaginatedMovies,
    fetchPeopleService,
    fetchSearchMoviesService,
    getFeaturedMovie,
    getMovieSuggestions,
    getNowPlayingMovies,
    getUpcomingMovies,
} from "@/services/movieService";
import { homeReadOptions, homeSectionOptions } from "@/services/homeRequests";
import type { MovieDetail, MoviePickerItem, PersonDetail } from "@/types/movie";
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

// link the query lifetime to the service's existing cancellation contract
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

export async function readMovieDetail(
    tmdbId: number,
    mode: AbortSignal | "early",
) {
    if (!Number.isSafeInteger(tmdbId)) {
        throw new Error("Invalid film ID");
    }
    const service = fetchMovieDetail();
    if (mode === "early") {
        const { data } = await service.get<MovieDetail>(
            tmdbId,
            { early: true },
            { noOneWaiting: true },
        ).request;
        return data;
    }
    return readWithSignal(mode, service.get<MovieDetail>(tmdbId));
}

export const movieDetailQuery = (tmdbId: number) =>
    queryOptions({
        queryKey: ["movies", "detail", tmdbId] as const,
        queryFn: ({ signal }) => readMovieDetail(tmdbId, signal),
    });

export const personDetailQuery = (tmdbId: number) =>
    queryOptions({
        queryKey: ["people", "detail", tmdbId] as const,
        queryFn: async ({ signal }) => {
            if (!Number.isSafeInteger(tmdbId)) {
                throw new Error("Invalid person ID");
            }
            return readWithSignal(
                signal,
                fetchPeopleService.get<PersonDetail>(tmdbId),
            );
        },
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
        retry: (_failureCount, error) =>
            error instanceof RetryableSessionReadError,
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

export function featuredFilmIdFrom(params: URLSearchParams) {
    const candidate = import.meta.env.DEV ? Number(params.get("film")) : 0;
    return Number.isSafeInteger(candidate) && candidate > 0
        ? candidate
        : undefined;
}

export const featuredFilmQuery = (
    film?: number,
    { cancelOnUnmount = true } = {},
) =>
    queryOptions({
        queryKey: ["featured", film ?? null] as const,
        staleTime: Infinity,
        gcTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        queryFn: (context) => {
            const operation = getFeaturedMovie(film);
            // leave the signal unread so the startup request survives the hero's remount
            return cancelOnUnmount
                ? readWithSignal(context.signal, operation)
                : operation.request.then(({ data }) => data);
        },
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

export const movieSuggestionsQuery = (text: string) =>
    queryOptions({
        queryKey: ["movies", "suggestions", text] as const,
        retry: false,
        queryFn: async ({ signal }): Promise<MoviePickerItem[]> => {
            const films = await getMovieSuggestions(text, signal, {
                shouldReportServerError: () => false,
            });
            return films.map((film) => ({
                tmdbId: film.tmdb_id,
                title: film.title,
                year: String(film.year),
                posterPath: film.poster_path,
                directors: film.directors,
            }));
        },
    });
