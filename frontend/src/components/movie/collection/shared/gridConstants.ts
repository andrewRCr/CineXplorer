/**
 * shared constants for movie grid components.
 *
 * these values are used across VirtualizedMovieGrid and SequentialMovieGrid
 * to ensure consistent sizing and layout.
 */

import { type MovieListItem } from "@/types/movie";

/** card width in pixels. used for column count calculation and grid template. */
export const CARD_WIDTH = 194;

/** minimum width of a MovieCard at any viewport size */
export const MIN_CARD_WIDTH = 138;

/** fixed text block: two title lines, year and score, and a reserved stars line */
export const CARD_POSTER_PADDING = "150%";
export const CARD_TEXT_HEIGHT = 128;

/** gap between grid items in pixels */
export const GAP = 16;

/** number of skeleton cards to show during initial loading */
export const SKELETON_COUNT = 20;

/**
 * placeholder movie for skeleton loading state.
 * uses MovieListItem shape (genre_ids, not genres) to match API response.
 */
export const placeholderMovie: MovieListItem = {
    tmdb_id: 0,
    title: "Loading Movie Title",
    release_date: "2000-01-01",
    poster_path: "",
    vote_average: 0,
    overview: "Loading overview...",
    genre_ids: [],
    runtime: 0,
};

/**
 * calculates how many cards fit per row based on container width.
 * accounts for gap between cards.
 *
 * formula: (containerWidth + GAP) / (CARD_WIDTH + GAP)
 * each card needs CARD_WIDTH + GAP, except the last card in row.
 */
export const calculateColumnCount = (containerWidth: number): number => {
    if (containerWidth <= 0) return 1;
    return Math.max(1, Math.floor((containerWidth + GAP) / (CARD_WIDTH + GAP)));
};
