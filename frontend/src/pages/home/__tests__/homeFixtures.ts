import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import {
    createMockCatalogueFilm,
    createMockMoviePage,
    createMockMovieListItem,
    mockReleaseDate,
} from "@tests/mocks/movieData";

export const homeFilm = createMockMovieListItem({
    tmdb_id: 947,
    title: "Lawrence of Arabia",
    poster_path: null,
});
export function homeHandlers() {
    server.use(
        http.get(`${apiBaseUrl}/movies/featured`, () =>
            HttpResponse.json({
                tmdb_id: 947,
                title: "Lawrence of Arabia",
                release_date: "1962-12-11",
                backdrop_path: null,
                tagline: null,
                focus_point: null,
                mirrored: false,
                directors: [],
            }),
        ),
        http.get(`${apiBaseUrl}/movies/now-playing`, () =>
            HttpResponse.json(
                createMockMoviePage([
                    createMockCatalogueFilm({
                        tmdb_id: homeFilm.tmdb_id,
                        title: homeFilm.title,
                    }),
                ]),
            ),
        ),
        http.get(`${apiBaseUrl}/movies/upcoming`, () =>
            HttpResponse.json(
                createMockMoviePage([
                    createMockCatalogueFilm({
                        tmdb_id: 948,
                        title: "Opening soon",
                        release_date: mockReleaseDate(7),
                    }),
                ]),
            ),
        ),
        http.get(`${apiBaseUrl}/user-movie-data/entries`, () =>
            HttpResponse.json({
                page: 1,
                total_pages: 0,
                total_results: 0,
                results: [],
            }),
        ),
        http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
            HttpResponse.json(createMockMoviePage([])),
        ),
    );
}
