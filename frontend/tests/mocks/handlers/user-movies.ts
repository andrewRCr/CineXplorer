import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { createMockUserMovieData } from "../movieData";
import type { MovieListResponseSchema } from "@/services/userMovieService";
import type { MovieListItem } from "@/types/movie";

const movies: NonNullable<MovieListResponseSchema["results"]> = [
    {
        tmdb_id: 550,
        title: "Fight Club",
        user_movie_data: createMockUserMovieData({
            tmdb_id: 550,
            user_watched: false,
            user_on_watchlist: true,
            user_liked: false,
        }),
    },
    {
        tmdb_id: 13,
        title: "Forrest Gump",
        user_movie_data: createMockUserMovieData({
            tmdb_id: 13,
            user_watched: true,
            user_on_watchlist: true,
            user_liked: true,
        }),
    },
    {
        tmdb_id: 100,
        title: "Already watched",
        user_movie_data: createMockUserMovieData({
            tmdb_id: 100,
            user_watched: true,
            user_on_watchlist: false,
            user_liked: false,
        }),
    },
];

const sortValues = {
    title: (movie: MovieListItem) => movie.title,
    release: (movie: MovieListItem) => movie.release_date,
    watched: (movie: MovieListItem) => movie.user_movie_data?.last_logged_on,
    rating: (movie: MovieListItem) => movie.user_movie_data?.user_rating,
};

/** Fixtures supply newest-added order and the relative place of ranked films. */
export function libraryMoviesResponse(
    request: Request,
    movies: MovieListItem[],
) {
    const params = new URL(request.url).searchParams;
    const sort = params.get("sort");
    const nextUp = params.get("next_up");
    const favorite = params.get("favorite");
    const ascending = params.get("direction") === "asc";
    const results = movies.filter(({ user_movie_data: record }) => {
        if (!record) return false;
        if (nextUp !== null && record.user_next_up !== (nextUp === "true"))
            return false;
        if (favorite !== null && record.user_favorite !== (favorite === "true"))
            return false;
        return (
            (params.get("watchlist") !== "true" || record.user_on_watchlist) &&
            (params.get("watched") !== "true" || record.user_watched) &&
            (params.get("liked") !== "true" || record.user_liked) &&
            (params.get("rated") !== "true" || record.user_rating !== null) &&
            (record.user_on_watchlist ||
                record.user_watched ||
                record.user_liked ||
                record.user_rating !== null)
        );
    });
    if (
        sort === "title" ||
        sort === "release" ||
        sort === "watched" ||
        sort === "rating"
    ) {
        const value = sortValues[sort];
        results.sort((first, second) => {
            const a = value(first);
            const b = value(second);
            if (a == null && b != null) return 1;
            if (a != null && b == null) return -1;
            const primary =
                a != null && b != null ? Number(a > b) - Number(a < b) : 0;
            return (
                (ascending ? 1 : -1) *
                (primary || first.tmdb_id - second.tmdb_id)
            );
        });
    } else if (sort !== "place" && ascending) {
        results.reverse();
    }
    const page = Number(params.get("page") ?? 1);
    const size = Number(params.get("page_size") ?? 20);
    return HttpResponse.json({
        page,
        total_pages: Math.ceil(results.length / size),
        total_results: results.length,
        results: results.slice((page - 1) * size, page * size),
    } satisfies MovieListResponseSchema);
}

export const userMoviesHandler = http.get(
    `${apiBaseUrl}/user-movie-data/movies`,
    ({ request }) => libraryMoviesResponse(request, movies),
);
