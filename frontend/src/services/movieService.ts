import create, { type ReadOptions } from "./httpService";
import apiClient from "./apiClient";
import { homeReadOptions } from "./homeRequests";
import type { components } from "@/types/api";
import type {
    MovieListItem,
    MovieDetail,
    GenresResponse,
    MovieListResponse,
    KeywordListResponse,
    PersonListResponse,
} from "@/types/movie";

// Query parameter types for type-safe API calls
export interface MovieQueryParams {
    page?: number;
    query?: string;
    sort_by?: string;
    per_page?: number;
    with_genres?: string;
    without_genres?: string;
    with_keywords?: string;
    without_keywords?: string;
    with_cast?: string;
    with_crew?: string;
    year?: number;
    primary_release_year?: number;
    vote_average_gte?: number;
    vote_average_lte?: number;
    vote_count_gte?: number;
    with_runtime_gte?: number;
    with_runtime_lte?: number;
    with_original_language?: string;
    tmdb_page_start?: number;
    certification?: string;
    certification_country?: string;
}

export interface KeywordQueryParams {
    page?: number;
    query?: string;
}

export interface PersonQueryParams {
    page?: number;
    query?: string;
}

// Re-export commonly used types for external consumers
export type { MovieListResponse, MovieListItem };

// Service instances for clean Django Ninja API endpoints
// Note: baseURL already includes /api, so paths are relative to /api/
export const fetchNowPlayingMoviesService = create("/movies/now-playing");
export const fetchUpcomingMovies = () => create("/movies/upcoming");
export const fetchMovieDetail = () => create("/movies");
export const fetchBrowseMoviesService = create("/movies/browse");
export const fetchMovieGenresService = create("/genres");
export const fetchSearchMoviesService = create("/movies/search");

// Supporting data endpoints from Django Ninja API
export const fetchKeywordsService = create("/keywords");
export const fetchSearchKeywordsService = create("/keywords/search");
export const fetchPeopleService = create("/people");
export const fetchSearchPeopleService = create("/people/search");

// Type-safe wrapper functions for common operations

/**
 * Fetch paginated movies using auto-generated response types
 */
export const fetchPaginatedMovies = (
    service: ReturnType<typeof create>,
    params?: MovieQueryParams,
    options?: ReadOptions,
) => {
    return service.getPaginated<MovieListResponse>(params, options);
};

/**
 * Fetch single movie by TMDB ID using auto-generated types
 */
export const fetchSingleMovie = (
    service: ReturnType<typeof create>,
    tmdb_id: string | number,
) => {
    return service.get<MovieDetail>(`/${tmdb_id}`);
};

/**
 * Fetch movie genres using auto-generated response types
 */
export const fetchGenres = (service: ReturnType<typeof create>) => {
    return service.get<GenresResponse>("");
};

/**
 * Fetch paginated keywords using auto-generated response types
 */
export const fetchPaginatedKeywords = (
    service: ReturnType<typeof create>,
    params?: KeywordQueryParams,
) => {
    return service.getPaginated<KeywordListResponse>(params);
};

/**
 * Fetch paginated people using auto-generated response types
 */
export const fetchPaginatedPeople = (
    service: ReturnType<typeof create>,
    params?: PersonQueryParams,
) => {
    return service.getPaginated<PersonListResponse>(params);
};

// Convenience functions for common movie operations

/**
 * Fetch now playing movies with optional pagination and filtering
 */
export const getNowPlayingMovies = (
    params?: MovieQueryParams,
    options?: ReadOptions,
) => {
    return fetchPaginatedMovies(fetchNowPlayingMoviesService, params, options);
};

/**
 * Fetch upcoming movies with optional pagination and filtering
 */
export const getUpcomingMovies = (
    params?: MovieQueryParams,
    options?: ReadOptions,
) => {
    return fetchPaginatedMovies(fetchUpcomingMovies(), params, options);
};

/**
 * Fetch movie details by TMDB ID
 */
export const getMovieDetail = (tmdb_id: string | number) => {
    return fetchSingleMovie(fetchMovieDetail(), tmdb_id);
};

/**
 * Browse movies with full filter control (no protected keys)
 */
export const browseMovies = (params?: MovieQueryParams) => {
    return fetchPaginatedMovies(fetchBrowseMoviesService, params);
};

/**
 * Search movies by query
 */
export const searchMovies = (
    params?: MovieQueryParams,
    options?: ReadOptions,
) => {
    return fetchPaginatedMovies(fetchSearchMoviesService, params, options);
};

export const getMovieSuggestions = async (
    text: string,
    signal: AbortSignal,
    options: ReadOptions,
) => {
    const { data } = await apiClient.get<
        components["schemas"]["MovieSuggestionSchema"][]
    >("/movies/suggestions", { ...options, params: { query: text }, signal });
    return data;
};

/**
 * Get all available movie genres
 */
export const getMovieGenres = () => {
    return fetchGenres(fetchMovieGenresService);
};

/**
 * Search keywords with pagination
 */
export const searchKeywords = (params?: KeywordQueryParams) => {
    return fetchPaginatedKeywords(fetchSearchKeywordsService, params);
};

/**
 * Search people with pagination
 */
export const searchPeople = (params?: PersonQueryParams) => {
    return fetchPaginatedPeople(fetchSearchPeopleService, params);
};

// Migration Notes:
// 1. Updated all endpoints to use clean Django Ninja API paths (/api/movies/*, /api/genres, etc.)
// 2. Replaced @shared imports with @types/movie for auto-generated types
// 3. Added new endpoints for keywords and people search with clean URLs
// 4. Updated parameter naming to match backend (tmdb_id instead of id)
// 5. All response types now use auto-generated schemas from OpenAPI
// 6. Implemented multiple router structure: /api/movies, /api/genres, /api/keywords, /api/people

export type FeaturedMovie = components["schemas"]["FeaturedMovieSchema"];

/** Read the homepage credit, optionally previewing a candidate film. */
export const getFeaturedMovie = (film?: number) => {
    const controller = new AbortController();
    const request = apiClient
        .get<FeaturedMovie>("/movies/featured", {
            ...homeReadOptions,
            signal: controller.signal,
            ...(film === undefined ? {} : { params: { film } }),
        })
        .then((response) => ({ data: response.data }));
    return { request, cancel: () => controller.abort() };
};
