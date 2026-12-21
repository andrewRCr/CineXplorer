import type { Locator, Page, TestInfo } from "@playwright/test";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { expect } from "./fixtures";
import { submitLogin } from "./login";
import { boxOf, compositeOpacity } from "./page-geometry";
import { target } from "./target";

export async function signInForWatchlist(page: Page, info: TestInfo) {
    await page.goto("/login?next=%2Fwatchlist");
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
    await expect(
        page.getByRole("heading", { name: "Watchlist", level: 1 }),
    ).toBeVisible();
}

/** a control's box once it shows */
export async function visibleBox(control: Locator) {
    await expect(control).toBeVisible();
    await expect.poll(() => compositeOpacity(control)).toBeGreaterThan(0);
    return boxOf(control);
}

/** a Watchlist of two films, one in the pool and one in Next Up */
export async function serveWatchlistCards(
    page: Page,
    [poolTitle, nextUpTitle] = ["Pool film", "Next Up film"],
    poolHasEntries = false,
) {
    const catalogue = moviePage(1, 2, null);
    if (!catalogue.results) throw new Error("Watchlist fixtures are missing");
    const films = catalogue.results.map((film, index) => ({
        ...film,
        title: index === 0 ? poolTitle : nextUpTitle,
        user_movie_data: {
            tmdb_id: film.tmdb_id,
            user_on_watchlist: true,
            user_next_up: index === 1,
            user_watched: index === 0 && poolHasEntries,
            user_liked: false,
            user_favorite: false,
            user_rating: null,
            has_entries: index === 0 && poolHasEntries,
            last_logged_on: null,
        },
    }));
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const nextUp =
            new URL(route.request().url()).searchParams.get("next_up") ===
            "true";
        return route.fulfill({
            json: {
                ...catalogue,
                total_results: 1,
                results: films.filter(
                    (film) => film.user_movie_data.user_next_up === nextUp,
                ),
            },
        });
    });
}
