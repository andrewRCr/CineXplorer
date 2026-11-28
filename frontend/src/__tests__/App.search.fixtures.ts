import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import {
    createMockMovieDetail,
    createMockMoviePage,
    createMockMovieSuggestion,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const film = createMockMovieSuggestion({
    tmdb_id: 550,
    title: "Alien",
    year: 1979,
});
const authPages = [
    ["/login", "Username or Email Address"],
    ["/register", "Email Address"],
    ["/forgot-password", "Email Address"],
] as const;
const choices = [
    {
        row: "Alien 1979",
        title: "Alien",
        address: "/movie/550?from=search&query=al",
    },
    {
        row: 'Search for "al"',
        title: 'Search Results for "al"',
        address: "/search?query=al",
    },
];

export const authSearchJourneys = authPages.flatMap(([path, authField]) =>
    choices.map((choice) => ({ path, authField, ...choice })),
);

export function mockAuthSearch() {
    server.use(
        http.get(`${apiBaseUrl}/movies/suggestions`, ({ request }) => {
            if (new URL(request.url).searchParams.get("query") !== "al") return;
            return HttpResponse.json([film]);
        }),
        http.get(`${apiBaseUrl}/movies/550`, () =>
            HttpResponse.json(
                createMockMovieDetail({
                    tmdb_id: film.tmdb_id,
                    title: film.title,
                }),
            ),
        ),
        http.get(`${apiBaseUrl}/movies/search`, () =>
            HttpResponse.json(createMockMoviePage([])),
        ),
    );
}
