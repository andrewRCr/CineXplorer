import type { Locator, Page } from "@playwright/test";
import type { components } from "@/types/api";
import {
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { movieDetail } from "./catalogue";
import { expect } from "./fixtures";

type Entry = components["schemas"]["MovieEntriesSchema"]["entries"][number];

export const film = 1;
const entry: Entry = {
    id: 1,
    tmdb_id: film,
    watched_on: "2024-05-04",
    rating: 8,
    review: "A long evening, well spent.",
    rewatch: false,
};
const entries: Entry[] = [entry, { ...entry, id: 2, watched_on: null }];
const viewer = { id: 123, username: "browser-viewer", email_verified: true };

/** answers a sign-in and the profile it reads, so no account or sign-in limit is involved */
export async function signInAt(page: Page, path: string) {
    const claims = Buffer.from(
        JSON.stringify({
            exp: Math.floor(Date.now() / 1000) + 3600,
            user_id: viewer.id,
        }),
    ).toString("base64url");
    await page.route("**/api/token/", (route) =>
        route.fulfill({
            json: {
                user_id: viewer.id,
                access_token: `e30.${claims}.fixture`,
            },
        }),
    );
    await page.route("**/api/profile/", (route) =>
        route.fulfill({ json: viewer }),
    );
    await page.goto(`/login?next=${encodeURIComponent(path)}`);
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(viewer.username);
    await page
        .getByLabel("Password", { exact: true })
        .fill("Not-a-real-password!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(path);
}

/** signs in on the page of a film with two entries, a dated one and one without a date */
export async function openLoggedFilm(page: Page) {
    const record = createMockUserMovieData({
        tmdb_id: film,
        user_watched: true,
        has_entries: true,
    });
    await page.route(`**/api/movies/${film}`, (route) =>
        route.fulfill({
            json: {
                ...movieDetail(film),
                poster_path: null,
                user_movie_data: record,
            },
        }),
    );
    await page.route(`**/api/user-movie-data/${film}/entries`, (route) =>
        route.fulfill({ json: { record, entries } }),
    );
    await signInAt(page, `/movie/${film}`);
}

/** signs in on the page of a film that is watched, liked and rated 3½ stars, and answers each mark or rating pressed */
export async function openRatedFilm(page: Page) {
    let record = createMockUserMovieData({
        tmdb_id: film,
        user_watched: true,
        user_liked: true,
        user_rating: 7,
    });
    await page.route(`**/api/movies/${film}`, (route) =>
        route.fulfill({
            json: {
                ...movieDetail(film),
                poster_path: null,
                user_movie_data: record,
            },
        }),
    );
    await page.route(`**/api/user-movie-data/${film}/entries`, (route) =>
        route.fulfill({ json: { record, entries: [] } }),
    );
    await page.route(`**/api/user-movie-data/${film}`, (route) => {
        const previous = record;
        const changes = route.request().postDataJSON() as Partial<
            typeof record
        >;
        record = { ...record, ...changes };
        return route.fulfill({ json: mockMovieSave(record, previous) });
    });
    await signInAt(page, `/movie/${film}`);
}

/** the film's controls: the wide window's panel, or the pop-up its button opens, which may still be on its way in */
export async function openFilmControls(
    page: Page,
    form: "panel" | "pop-up",
): Promise<Locator> {
    if (form === "panel") {
        const panel = page.getByRole("region", { name: "Your film" });
        await expect(
            panel.getByRole("button", { name: "Watched", pressed: true }),
        ).toBeVisible();
        return panel;
    }
    await page.getByRole("button", { name: /^Your film: / }).click();
    const popUp = page.getByRole("dialog", { name: "Your film" });
    await expect(popUp).toBeVisible();
    return popUp;
}

/** keeps a visitor signed in from page to page, with these answers for the visitor's own films */
export async function serveSession(page: Page, username = "browser-viewer") {
    const viewer = {
        id: 123,
        username,
        email_verified: true,
    };
    await page.route("**/_allauth/browser/v1/auth/session", (route) =>
        route.fulfill({
            json: {
                status: 200,
                data: { user: viewer },
                meta: { is_authenticated: true },
            },
        }),
    );
    await page.route("**/api/profile/", (route) =>
        route.fulfill({ json: viewer }),
    );
}
