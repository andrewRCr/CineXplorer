import type { Locator, Page, TestInfo } from "@playwright/test";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect } from "./fixtures";
import { submitLogin } from "./login";
import { boxOf, compositeOpacity } from "./page-geometry";
import { target } from "./target";

export async function signInForWatchlist(page: Page, info: TestInfo) {
    await page.goto("/login?next=%2Fwatchlist");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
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

export function watchlistCard(
    title: string,
    id: number,
    nextUp = false,
    hasEntries = false,
) {
    return createMockMovieListItem({
        tmdb_id: id,
        title,
        poster_path: null,
        user_movie_data: createMockUserMovieData({
            tmdb_id: id,
            user_on_watchlist: true,
            user_next_up: nextUp,
            user_watched: hasEntries,
            has_entries: hasEntries,
        }),
    });
}

/** a Watchlist of two films, one in the pool and one in Next Up */
export async function serveWatchlistCards(
    page: Page,
    [poolTitle, nextUpTitle] = ["Pool film", "Next Up film"],
    poolHasEntries = false,
) {
    const pool = watchlistCard(poolTitle, 1, false, poolHasEntries);
    const ranked = watchlistCard(nextUpTitle, 2, true);
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const nextUp =
            new URL(route.request().url()).searchParams.get("next_up") ===
            "true";
        return route.fulfill({
            json: createMockMoviePage([nextUp ? ranked : pool]),
        });
    });
}
