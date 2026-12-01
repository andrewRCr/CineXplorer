import {
    fetchNowPlayingMoviesService,
    fetchUpcomingMovies,
    fetchSearchMoviesService,
    fetchBrowseMoviesService,
    type MovieListResponse,
} from "@/services/movieService";
import { PAGINATED_SOURCES } from "@/constants/routes";
import { catalogWindow } from "./catalogWindow";
import { parseSearchParamsFromUrl } from "./searchUrlSync";

export interface RouteConfig {
    fetcher: (
        page: number,
        filters?: Record<string, string | number | number[]>,
        tmdb_page_start?: number,
    ) => {
        request: Promise<{ data: MovieListResponse }>;
        cancel: () => void;
    };
    source: string;
    title: string | { main: string; secondary?: string };
}

/**
 * get fetcher and source configuration based on route
 *
 * @param pathname - the current route pathname (e.g., '/search', '/browse')
 * @param search - optional URL search string from React Router location.
 *                 if provided, used to extract query param for search route.
 *                 if omitted, falls back to window.location.search (backward compatibility).
 * @returns RouteConfig with fetcher, source identifier, and title
 */
export const getFetcherAndSource = (
    pathname: string,
    search?: string,
): RouteConfig => {
    // get query parameter for search - prefer provided search string over window.location
    const getQueryParam = () => {
        // use provided search string if available (from React Router)
        if (search !== undefined) {
            return parseSearchParamsFromUrl(search).query;
        }
        // fallback to window.location for backward compatibility
        if (typeof window === "undefined") return "";
        return parseSearchParamsFromUrl(window.location.search).query;
    };

    const currentWindow = catalogWindow(pathname);
    if (currentWindow === "now-playing") {
        return {
            fetcher: (
                page: number,
                filters?: Record<string, string | number | number[]>,
                tmdb_page_start?: number,
            ) =>
                fetchNowPlayingMoviesService.getPaginated<MovieListResponse>({
                    page,
                    ...filters,
                    ...(tmdb_page_start !== undefined && { tmdb_page_start }),
                }),
            source: PAGINATED_SOURCES.NOW_PLAYING,
            title: "Now Playing",
        };
    }
    if (currentWindow === "upcoming") {
        return {
            fetcher: (
                page: number,
                filters?: Record<string, string | number | number[]>,
                tmdb_page_start?: number,
            ) =>
                fetchUpcomingMovies().getPaginated<MovieListResponse>({
                    page,
                    ...filters,
                    ...(tmdb_page_start !== undefined && { tmdb_page_start }),
                }),
            source: PAGINATED_SOURCES.UPCOMING,
            title: "Upcoming",
        };
    }
    // browse route - exact match for /browse path
    // (not /browse/now-playing or /browse/upcoming which are handled above)
    if (currentWindow === "browse") {
        return {
            fetcher: (
                page: number,
                filters?: Record<string, string | number | number[]>,
                tmdb_page_start?: number,
            ) =>
                fetchBrowseMoviesService.getPaginated<MovieListResponse>({
                    page,
                    ...filters,
                    ...(tmdb_page_start !== undefined && { tmdb_page_start }),
                }),
            source: PAGINATED_SOURCES.BROWSE,
            title: "Browse",
        };
    }
    if (pathname.includes("/search")) {
        const query = getQueryParam();
        return {
            fetcher: (
                page: number,
                filters?: Record<string, string | number | number[]>,
                tmdb_page_start?: number,
            ) =>
                fetchSearchMoviesService.getPaginated<MovieListResponse>({
                    page,
                    ...filters,
                    // query from search param takes precedence over filters.query.
                    // this ensures the URL is the source of truth for search queries.
                    query,
                    ...(tmdb_page_start !== undefined && { tmdb_page_start }),
                }),
            source: PAGINATED_SOURCES.SEARCH,
            title: {
                main: "Search Results",
                secondary: query ? ` for "${query}"` : undefined,
            },
        };
    }
    // default fallback - use browse endpoint
    return {
        fetcher: (
            page: number,
            filters?: Record<string, string | number | number[]>,
            tmdb_page_start?: number,
        ) =>
            fetchBrowseMoviesService.getPaginated<MovieListResponse>({
                page,
                ...filters,
                ...(tmdb_page_start !== undefined && { tmdb_page_start }),
            }),
        source: PAGINATED_SOURCES.BROWSE,
        title: "Browse",
    };
};
