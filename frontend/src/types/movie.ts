/**
 * movie types
 *
 * type aliases from auto-generated API types (Django Ninja OpenAPI).
 * uses semantic names that reflect frontend usage context.
 *
 * type architecture:
 * - MovieListItem: used in grids, lists, cards (browse, search, discover endpoints)
 * - MovieDetail: used on movie detail pages (single movie endpoint)
 *
 * key difference: MovieListItem has `genre_ids: number[]`, MovieDetail has
 * `genres: GenreSchema[]`. this mirrors TMDB's API design where list endpoints
 * return compact data and detail endpoints return full objects.
 */

import type { components } from "./api";

// ============================================================================
// core movie types
// ============================================================================

/**
 * movie data for list/grid views (browse, search, discover endpoints).
 * contains compact representation with genre_ids (not full genre objects).
 */
export type MovieListItem = components["schemas"]["MovieListItemSchema"];

/**
 * full movie data for detail pages (single movie endpoint).
 * contains complete data including genres, cast, crew, etc.
 */
export type MovieDetail = components["schemas"]["MovieDetailSchema"];

export type PersonDetail = components["schemas"]["PersonDetailSchema"];

// ============================================================================
// pagination types
// ============================================================================

/**
 * paginated response wrapper for movie list endpoints.
 * contains results as MovieListItem[] (not MovieDetail[]).
 */
export type MovieListResponse =
    components["schemas"]["MovieListResponseSchema"];

// ============================================================================
// supporting types
// ============================================================================

export type Genre = components["schemas"]["GenreSchema"];
export type CastMember = components["schemas"]["CastMemberSchema"];
export type CrewMember = components["schemas"]["CrewMemberSchema"];
export type ProductionCompany =
    components["schemas"]["ProductionCompanySchema"];
export type SpokenLanguage = components["schemas"]["SpokenLanguageSchema"];
export type KeywordListResponse =
    components["schemas"]["KeywordListResponseSchema"];
export type PersonListResponse =
    components["schemas"]["PersonListResponseSchema"];

// ============================================================================
// response types
// ============================================================================

export interface GenresResponse {
    genres: Genre[];
}

/** the compact film identity shown by a picker and an entry form */
export interface MoviePickerItem {
    tmdbId: number;
    title: string;
    year: string | null;
    posterPath: string | null;
    directors?: string[];
}
