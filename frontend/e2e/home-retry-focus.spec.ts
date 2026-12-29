import {
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { id, signIn, watchlistFilm } from "./home-watchlist-fixture";
import { expectSettledBelowTheBar } from "./settled-focus";
import { target } from "./target";

test.skip(target.name !== "local", "Uses a controlled watchlist");

for (const empty of [false, true]) {
    test(`keeps keyboard focus visible when a watchlist retry leaves ${empty ? "no films" : "other films"}`, async ({
        page,
    }, info) => {
        const height = 420;
        await page.setViewportSize({ width: 1280, height });
        const last = {
            ...watchlistFilm("Last card", false, id + 1),
            backdrop_path: null,
        };
        const remaining = empty
            ? []
            : [
                  watchlistFilm("First card", false),
                  {
                      ...watchlistFilm("Second card", false, id + 2),
                      backdrop_path: null,
                  },
              ];
        let read = "initial";
        await page.route("**/api/user-movie-data/movies?*", (route) => {
            const query = new URL(route.request().url()).searchParams;
            if (
                query.get("watchlist") !== "true" ||
                query.get("sort") !== "queue"
            )
                return route.fallback();
            if (read === "failed")
                return route.fulfill({
                    status: 503,
                    json: { detail: "Unavailable" },
                });
            return route.fulfill({
                json: createMockMoviePage(
                    read === "initial" ? [...remaining, last] : remaining,
                ),
            });
        });
        await page.route(`**/api/user-movie-data/${last.tmdb_id}`, (route) => {
            read = "failed";
            return route.fulfill({
                json: mockMovieSave(
                    createMockUserMovieData({
                        tmdb_id: last.tmdb_id,
                        user_watched: true,
                    }),
                    last.user_movie_data ?? {},
                ),
            });
        });
        await signIn(page, info);

        const row = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        const watched = row
            .getByRole("article", { name: last.title })
            .getByRole("button", { name: "Watched", exact: true });
        await expect(watched).toBeVisible();
        await page.keyboard.press("Tab");
        await watched.focus();
        await page.keyboard.press("Enter");

        const retry = row.getByRole("button", { name: "Retry", exact: true });
        await expect(retry).toBeVisible();
        await expect(watched).toBeFocused();
        for (
            let step = 0;
            step < 10 &&
            !(await retry.evaluate(
                (button) => button === document.activeElement,
            ));
            step++
        )
            await page.keyboard.press("Tab");
        await expect(retry).toBeFocused();
        await scanPage(page, info);

        read = "settled";
        await page.keyboard.press("Enter");
        await expect(retry).toHaveCount(0);
        const heading = empty
            ? page.getByRole("heading", { level: 1 })
            : row.getByRole("heading", { name: "Your watchlist" });
        await expect(heading).toBeFocused();
        await expectSettledBelowTheBar(
            page,
            heading,
            height,
            "the new focus stays clear of the fixed bars",
        );
    });
}
