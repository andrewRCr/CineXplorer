import { moviePage } from "./catalogue";
import { test, expect } from "./fixtures";
import { firstWholeRowItem } from "./row-focus-geometry";
import { signInForWatchlist } from "./watchlist-cards-fixture";
import { createMockUserMovieData } from "../tests/mocks/movieData";

test("hands keyboard focus to the first whole Next Up poster when its arrow reaches the end", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 900, height: 800 });
    const catalogue = moviePage(1, 6, null);
    const films = (catalogue.results ?? []).map((film) => ({
        ...film,
        user_movie_data: createMockUserMovieData({
            tmdb_id: film.tmdb_id,
            user_on_watchlist: true,
            user_next_up: true,
        }),
    }));
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const nextUp =
            new URL(route.request().url()).searchParams.get("next_up") ===
            "true";
        return route.fulfill({
            json: {
                ...catalogue,
                results: nextUp ? films : [],
                total_results: nextUp ? films.length : 0,
            },
        });
    });
    await signInForWatchlist(page, info);
    const row = page.getByRole("region", { name: "Next Up", exact: true });
    const list = row.getByRole("list");
    const next = row.getByRole("button", { name: "Next films" });
    await expect(next).toBeVisible();
    await next.focus();
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(next).toHaveCount(0);
    await expect
        .poll(() =>
            list.evaluate((element) =>
                Math.abs(
                    element.scrollWidth -
                        element.clientWidth -
                        element.scrollLeft,
                ),
            ),
        )
        .toBeLessThanOrEqual(2);
    const item = await firstWholeRowItem(list);
    await expect(item.getByRole("link").first()).toBeFocused();
});
