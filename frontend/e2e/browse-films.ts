import type { Page } from "@playwright/test";
import type { MoviePage } from "./catalogue";

export async function firstBrowseFilm(page: Page, path = "/browse") {
    const [response] = await Promise.all([
        page.waitForResponse(
            (answer) => new URL(answer.url()).pathname === "/api/movies/browse",
        ),
        page.goto(path),
    ]);
    const movies: MoviePage = await response.json();
    const movie = movies.results?.[0];
    if (!movie) throw new Error("Browse returned no movies");
    return movie;
}
