import type { components } from "@/types/api";
import {
    type MovieListItem,
    type MovieDetail,
    type MovieListResponse,
} from "@/types/movie";

/**
 * factory for creating mock movie list items (for grids, lists, cards).
 * uses MovieListItem shape with genre_ids (not genres).
 */
export const createMockMovieListItem = (
    overrides: Partial<MovieListItem> = {},
): MovieListItem => ({
    tmdb_id: 1,
    title: "Test Movie",
    overview: "A great test movie",
    poster_path: "/test-poster.jpg",
    release_date: "2024-01-01",
    vote_average: 8.2,
    vote_count: 1500,
    runtime: 120,
    genre_ids: [28, 12], // Action, Adventure
    ...overrides,
});

export function mockReleaseDate(days = 0) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

export function createMockCatalogueFilm(
    overrides: Partial<MovieListItem> = {},
): MovieListItem {
    return createMockMovieListItem({
        backdrop_path: null,
        release_date: mockReleaseDate(),
        user_movie_data: null,
        ...overrides,
        runtime: 0,
    });
}

type MovieSuggestion = components["schemas"]["MovieSuggestionSchema"];

export const createMockMovieSuggestion = (
    overrides: Partial<MovieSuggestion> = {},
): MovieSuggestion => ({
    tmdb_id: 1,
    title: "Test Movie",
    year: 2024,
    poster_path: "/test-poster.jpg",
    directors: [],
    ...overrides,
});

/**
 * factory for creating mock movie detail (for detail pages).
 * uses MovieDetail shape with full genre objects.
 */
export const createMockMovieDetail = (
    overrides: Partial<MovieDetail> = {},
): MovieDetail => ({
    tmdb_id: 1,
    title: "Test Movie",
    overview: "A great test movie",
    poster_path: "/test-poster.jpg",
    release_date: "2024-01-01",
    vote_average: 8.2,
    vote_count: 1500,
    runtime: 120,
    genre_ids: [28, 12],
    genres: [
        { id: 28, name: "Action" },
        { id: 12, name: "Adventure" },
    ],
    cast: [],
    crew: [],
    production_companies: [],
    spoken_languages: [],
    us_certification: "PG-13",
    ...overrides,
});

/**
 * factory for creating multiple mock movie list items
 */
export const createMockMovieListItems = (
    count: number = 5,
): MovieListItem[] => {
    return Array.from({ length: count }, (_, index) =>
        createMockMovieListItem({
            tmdb_id: index + 1,
            title: `Test Movie ${index + 1}`,
            overview: `Overview for test movie ${index + 1}`,
            vote_average: 6 + index * 0.5,
        }),
    );
};

// common movie filter mock data
export const mockMovieFilters = {
    genre: "",
    year: "",
    rating: "",
    runtime: "",
    sort_by: "popularity.desc",
    query: "",
};

// mock API responses
export const mockPaginatedResponse = {
    page: 1,
    results: createMockMovieListItems(20),
    total_pages: 100,
    total_results: 2000,
};

// mock genre data
export const mockGenres = [
    { id: 28, name: "Action" },
    { id: 12, name: "Adventure" },
    { id: 16, name: "Animation" },
    { id: 35, name: "Comedy" },
    { id: 80, name: "Crime" },
    { id: 99, name: "Documentary" },
    { id: 18, name: "Drama" },
];

/** complete user state embedded on a film or returned by a read */
export const createMockUserMovieData = (
    overrides: Partial<components["schemas"]["UserMovieDataSchema"]> = {},
): components["schemas"]["UserMovieDataSchema"] => ({
    tmdb_id: 1,
    user_watched: false,
    user_on_watchlist: false,
    user_liked: false,
    user_next_up: false,
    user_favorite: false,
    user_rating: null,
    has_entries: false,
    last_logged_on: null,
    ...overrides,
});

type MovieState = components["schemas"]["UserMovieStateSchema"];

function beforeMovieWrite(previous?: Partial<MovieState> | null): MovieState {
    const {
        user_watched,
        user_on_watchlist,
        user_liked,
        user_next_up,
        user_favorite,
        user_rating,
    } = createMockUserMovieData(previous ?? undefined);
    return {
        user_watched,
        user_on_watchlist,
        user_liked,
        user_next_up,
        user_favorite,
        user_rating,
    };
}

export function mockMovieSave(
    record: components["schemas"]["UserMovieDataSchema"],
    previous?: Partial<MovieState> | null,
): components["schemas"]["UserMovieDataSaveResponseSchema"] {
    return {
        ...record,
        before: beforeMovieWrite(previous),
        full_lists: [],
        reversed: false,
    };
}

export function mockEntryCreate(
    response: components["schemas"]["UserMovieEntryWriteResponseSchema"],
    previous?: Partial<MovieState> | null,
): components["schemas"]["UserMovieEntryCreateResponseSchema"] {
    return { ...response, before: beforeMovieWrite(previous) };
}

export function mockEntryEdit(
    response: components["schemas"]["UserMovieEntryWriteResponseSchema"],
    previous: MovieState,
): components["schemas"]["UserMovieEntryEditResponseSchema"] {
    return { ...response, before: beforeMovieWrite(previous) };
}

/** one complete list page, as the movie and Library endpoints return it */
export function createMockMoviePage(
    results: MovieListItem[],
): MovieListResponse {
    return {
        page: 1,
        total_pages: results.length ? 1 : 0,
        total_results: results.length,
        results,
        next_tmdb_page_start: null,
    };
}
