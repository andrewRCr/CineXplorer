import type { Page } from "@playwright/test";
import type { MoviePage } from "./catalogue";
import { target } from "./target";

const listPath = "/api/movies/browse";
const listsRead = new Map<string, MoviePage>();

/**
 * answers a film list this run has read before from memory. staging refuses an address its 61st list read in a minute,
 * and a refused list sends the page to its top. the filters' tests read more than that between them, and need only a
 * list to scroll.
 */
export async function reuseFilmLists(page: Page) {
    if (target.name === "local") return;
    page.on("response", (response) => {
        const url = response.url();
        if (new URL(url).pathname !== listPath || !response.ok()) return;
        // a page left before its list has come has nothing to keep
        void response.json().then(
            (movies: MoviePage) => listsRead.set(url, movies),
            () => undefined,
        );
    });
    await page.route(`**${listPath}?*`, async (route) => {
        const movies = listsRead.get(route.request().url());
        if (movies) await route.fulfill({ json: movies });
        else await route.fallback();
    });
}

export async function firstBrowseFilm(page: Page, path = "/browse") {
    const [response] = await Promise.all([
        page.waitForResponse(
            (answer) => new URL(answer.url()).pathname === listPath,
        ),
        page.goto(path),
    ]);
    const movies: MoviePage = await response.json();
    const movie = movies.results?.[0];
    if (!movie) throw new Error("Browse returned no movies");
    return movie;
}
