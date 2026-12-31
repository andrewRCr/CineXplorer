import type { Page } from "@playwright/test";
import type { components } from "@/types/api";
import {
    createMockUserMovieData,
    mockReleaseDate,
} from "../tests/mocks/movieData";
import { createPersonCatalogue } from "./person-catalogue";

export type MoviePage = components["schemas"]["MovieListResponseSchema"];
type Movie = components["schemas"]["MovieListItemSchema"];
type Detail = components["schemas"]["MovieDetailSchema"];

const tmdbPageSize = 20;

function movie(id: number): Movie {
    const variant = (id - 1) % 4;
    return {
        tmdb_id: id,
        title: `Movie ${id}`,
        poster_path: `/poster-${id}.jpg`,
        backdrop_path: null,
        release_date: "1981-01-01",
        vote_average: [8, 6, 4, 2][variant],
        vote_count: 20,
        runtime: 0,
        genre_ids: [18],
        overview: `A synthetic story for Movie ${id}.`,
        user_movie_data: null,
    };
}

export function moviePage(
    start: number,
    count: number,
    next: number | null = null,
    // a buffered response over 20 films starts with a TMDB page that lost at least one film
    total = count > tmdbPageSize ? count + 1 : count,
) {
    return {
        page: 1,
        total_pages: Math.ceil(total / tmdbPageSize),
        total_results: total,
        results: Array.from({ length: count }, (_, index) =>
            movie(start + index),
        ),
        next_tmdb_page_start: next,
    } satisfies MoviePage;
}

/** films as a visitor's own lists give them: each with its saved record, all on one page, and none for an empty list */
export function savedMoviePage(
    start: number,
    count: number,
    marks: Partial<components["schemas"]["UserMovieDataSchema"]>,
) {
    const page = moviePage(start, count, null, count);
    return {
        ...page,
        total_pages: Math.min(count, 1),
        results: page.results.map((film) => ({
            ...film,
            // a saved film keeps no running time that TMDB doesn't give, and no still's aim
            runtime: null,
            backdrop_aim: null,
            user_movie_data: createMockUserMovieData({
                ...marks,
                tmdb_id: film.tmdb_id,
            }),
        })),
    } satisfies MoviePage;
}

export function movieDetail(id: number): Detail {
    return {
        ...movie(id),
        runtime: 100,
        genre_ids: [],
        genres: [],
        production_companies: [],
        cast: [],
        crew: [],
        us_certification: "PG",
        spoken_languages: [],
    };
}

export function fullMovieDetail(id: number): Detail {
    const genres = [
        { id: 12, name: "Adventure" },
        { id: 18, name: "Drama" },
        { id: 36, name: "History" },
        { id: 53, name: "Thriller" },
        { id: 878, name: "Science Fiction" },
        { id: 9648, name: "Mystery" },
    ];
    const cast = [
        ["Imani Cole", "Mara"],
        ["Diego Vega", "Rafael"],
        ["Lin Zhou", "Mei"],
        ["Amira Haddad", "Nadia"],
        ["Tomas Eriksen", "Elias"],
        ["Priya Rao", "Anika"],
        ["Noah Bell", "Jonah"],
        ["Lucía Torres", "Inés"],
        ["Jules Martin", "Rémi"],
        ["Hana Mori", "Yuki"],
        ["Leila Sayegh", "Salma"],
        ["Owen Hughes", "Iwan"],
        ["Nia Adeyemi", "Ayo"],
        ["Daria Novak", "Lenka"],
        ["Mateo Rojas", "Felipe"],
        ["Eva Brandt", "Freya"],
        ["Sofia Duarte", "Clara"],
        ["Samir Saleh", "Karim"],
        ["Mina Park", "Jiwon"],
        ["Eli Brooks", "Theo"],
    ];
    const crew = [
        ["Maximiliano Fernández de la Fuente Villalobos", "Director"],
        ["Apichatpong Weerasethakul", "Director"],
        ["María Fernanda Montenegro Salazar", "Director"],
        ["Gabriela Fernández Villalobos", "Writer"],
        ["Cristóbal Santiago de la Cruz", "Writer"],
        ["Valentina Rodríguez Altamirano de la Vega y Ortiz", "Screenplay"],
        ["Ari Chen", "Director of Photography"],
        ["Isabel Santos", "Director of Photography"],
        ["Rosa Kim", "Editor"],
        ["Sami Idris", "Editor"],
        ["Marin Petrov", "Original Music Composer"],
        ["Asha Singh", "Composer"],
    ];
    return {
        ...movieDetail(id),
        backdrop_path: `/still-${id}.jpg`,
        poster_path: `/poster-${id}.jpg`,
        tagline: "Some things never wash ashore.",
        overview:
            "When an old radio picks up a signal from a lighthouse that sank decades ago, a mapmaker and her brother follow the voice across the bay. Each night it gives them a different set of coordinates. As a storm rolls in, they must decide whether the voice is guiding them home or drawing them out to sea.",
        genre_ids: genres.map((genre) => genre.id),
        genres,
        spoken_languages: [
            { iso_639_1: "en", english_name: "English" },
            { iso_639_1: "es", english_name: "Spanish" },
            { iso_639_1: "fr", english_name: "French" },
            { iso_639_1: "ja", english_name: "Japanese" },
        ],
        production_companies: [
            {
                id: 1,
                name: "TranscontinentalIntergenerationalCinematographyCollective",
                origin_country: "US",
            },
        ],
        cast: cast.map(([name, character], index) => ({
            id: index + 1,
            name,
            character,
            profile_path: index < 18 ? `/cast-${index + 1}.jpg` : null,
        })),
        crew: crew.map(([name, job], index) => ({
            id: index + 101,
            name,
            job,
            profile_path: index < 11 ? `/crew-${index + 1}.jpg` : null,
        })),
    };
}

const personCatalogue = createPersonCatalogue(
    fullMovieDetail(1),
    fullMovieDetail(8),
    movieDetail,
);

function homeCatalogueResponse(url: URL): object | undefined {
    if (url.pathname === "/api/movies/featured")
        return {
            tmdb_id: 947,
            title: "Lawrence of Arabia",
            release_date: "1962-12-11",
            backdrop_path: null,
            tagline: null,
            focus_point: null,
            mirrored: false,
            directors: [],
        } satisfies components["schemas"]["FeaturedMovieSchema"];
    if (
        url.pathname === "/api/movies/now-playing" ||
        url.pathname === "/api/movies/upcoming"
    ) {
        if (url.searchParams.has("tmdb_page_start")) return undefined;
        const upcoming = url.pathname.endsWith("/upcoming");
        const response = moviePage(upcoming ? 21 : 1, tmdbPageSize);
        return {
            ...response,
            results: response.results.map((film, index) => ({
                ...film,
                release_date: mockReleaseDate(
                    upcoming ? 7 + Math.floor(index / 5) * 7 : 0,
                ),
            })),
        };
    }
}

function paginatedCatalogue(pageResponse: (page: number) => MoviePage) {
    let next: number | null = null;
    return (url: URL) => {
        const cursors = url.searchParams.getAll("tmdb_page_start");
        let page = 1;
        if (cursors.length) {
            if (
                cursors.length !== 1 ||
                next === null ||
                cursors[0] !== String(next)
            )
                return undefined;
            page = next;
        }
        const response = pageResponse(page);
        next = response.next_tmdb_page_start ?? null;
        return response;
    };
}

export function createCatalogueResponse() {
    const browse = paginatedCatalogue((page) =>
        page === 1 ? moviePage(1, 39, 3, 80) : moviePage(40, 39, null, 80),
    );
    return (url: URL) => catalogueResponse(url, browse);
}

function catalogueResponse(
    url: URL,
    browse: (url: URL) => MoviePage | undefined,
): object | undefined {
    const home = homeCatalogueResponse(url);
    if (home) return home;
    if (url.pathname === "/api/movies/search") {
        if (url.searchParams.has("tmdb_page_start")) return undefined;
        const response = moviePage(1, 39);
        return {
            ...response,
            // search can return films with too few votes for a scored badge
            results: response.results.map((film, index) =>
                index % 4 === 3 ? { ...film, vote_count: 5 } : film,
            ),
        };
    }
    if (url.pathname === "/api/movies/suggestions") {
        const directors = [
            ["Lana Wachowski", "Lilly Wachowski"],
            ["Ridley Scott"],
            [],
            ["Agnès Varda", "Jacques Demy", "Chris Marker"],
            ["Kathryn Bigelow"],
            ["Apichatpong Weerasethakul", "Alejandro González Iñárritu"],
            ["Mira Nair"],
            ["Ang Lee"],
        ];
        return directors.map((names, index) => ({
            tmdb_id: index + 1,
            title: movie(index + 1).title,
            year: 1981,
            poster_path: `/poster-${index + 1}.jpg`,
            directors: names,
        })) satisfies components["schemas"]["MovieSuggestionSchema"][];
    }
    if (url.pathname === "/api/movies/browse") return browse(url);
    const detail = /^\/api\/movies\/(\d+)$/.exec(url.pathname);
    if (detail) {
        const id = Number(detail[1]);
        return personCatalogue.extraFilms.get(id) ?? fullMovieDetail(id);
    }
    const person = /^\/api\/people\/(\d+)$/.exec(url.pathname);
    if (person) return personCatalogue.people.get(Number(person[1]));
    if (url.pathname === "/api/genres") {
        return [] satisfies components["schemas"]["GenreSchema"][];
    }
    if (
        url.pathname === "/api/keywords" ||
        url.pathname === "/api/keywords/search"
    ) {
        return {
            page: 1,
            total_pages: 0,
            total_results: 0,
            results: [],
        } satisfies components["schemas"]["KeywordListResponseSchema"];
    }
    if (
        url.pathname === "/api/people" ||
        url.pathname === "/api/people/search"
    ) {
        return {
            page: 1,
            total_pages: 0,
            total_results: 0,
            results: [],
        } satisfies components["schemas"]["PersonListResponseSchema"];
    }
}

/** serves browse pages from `browse` and film details, leaving every other request to the site */
async function routeRestoreCatalogue(
    page: import("@playwright/test").Page,
    baseURL: string,
    browse: (url: URL) => Promise<MoviePage | undefined>,
): Promise<void> {
    const siteOrigin = new URL(baseURL).origin;
    await page.route("**/api/movies/**", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== siteOrigin || request.method() !== "GET") {
            await route.fallback();
            return;
        }
        if (url.pathname === "/api/movies/browse") {
            const response = await browse(url);
            if (!response) {
                await route.abort();
                throw new Error(
                    `Unexpected restore catalogue cursor: ${url.searchParams.getAll("tmdb_page_start").join(", ")}`,
                );
            }
            await route.fulfill({ json: response });
        } else if (/^\/api\/movies\/\d+$/.test(url.pathname)) {
            const id = Number(url.pathname.split("/").at(-1));
            await route.fulfill({ json: movieDetail(id) });
        } else {
            await route.fallback();
        }
    });
}

/** keep the layout scenario deterministic even when the rest of staging uses live data */
export async function useRestoreCatalogue(
    page: import("@playwright/test").Page,
    baseURL: string,
    firstResponseReady: Promise<void>,
): Promise<void> {
    let initial = true;
    await routeRestoreCatalogue(page, baseURL, async (url) => {
        if (url.searchParams.has("tmdb_page_start")) return undefined;
        // the first visit measures the loading grid while the response is held
        if (initial) {
            initial = false;
            await firstResponseReady;
        } else {
            // on return the shorter loading grid must have time to mount
            await new Promise((resolve) => setTimeout(resolve, 400));
        }
        return moviePage(1, 39);
    });
}

export const deepRestorePageSize = tmdbPageSize;

/** several pages of 20 films, so a position can sit past the first page */
export async function useDeepRestoreCatalogue(
    page: import("@playwright/test").Page,
    baseURL: string,
    total = 120,
): Promise<void> {
    const totalPages = Math.ceil(total / deepRestorePageSize);
    const browse = paginatedCatalogue((tmdbPage) => {
        const start = (tmdbPage - 1) * deepRestorePageSize + 1;
        const count = Math.min(deepRestorePageSize, total - start + 1);
        const next = tmdbPage < totalPages ? tmdbPage + 1 : null;
        return moviePage(start, count, next, total);
    });
    await routeRestoreCatalogue(page, baseURL, async (url) => browse(url));
}

/** Home's color-mode checks use the same deterministic reads on every target */
export async function useHomeCatalogue(
    page: import("@playwright/test").Page,
    baseURL: string,
): Promise<void> {
    const origin = new URL(baseURL).origin;
    await page.route("**/api/movies/**", async (route) => {
        const url = new URL(route.request().url());
        const response =
            url.origin === origin && route.request().method() === "GET"
                ? homeCatalogueResponse(url)
                : undefined;
        if (response) await route.fulfill({ json: response });
        else await route.fallback();
    });
}

export const topFilm = "Lawrence of Arabia";

/** serves Home's top film with its still, whose credit shows only over one */
export async function serveTopFilm(page: Page) {
    await page.route("https://image.tmdb.org/t/p/*/top-film.svg", (route) =>
        route.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="gray"/></svg>',
        }),
    );
    await page.route("**/api/movies/featured*", (route) =>
        route.fulfill({
            json: {
                tmdb_id: 947,
                title: topFilm,
                release_date: "1962-12-11",
                backdrop_path: "/top-film.svg",
                tagline: "A mighty motion picture.",
                focus_point: null,
                mirrored: false,
                directors: ["David Lean"],
            } satisfies components["schemas"]["FeaturedMovieSchema"],
        }),
    );
}
