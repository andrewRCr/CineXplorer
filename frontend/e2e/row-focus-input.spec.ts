import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { moviePage } from "./catalogue";
import {
    id,
    signIn,
    supplyWatchlist,
    watchlistFilm,
} from "./home-watchlist-fixture";
import { signInForWatchlist } from "./watchlist-cards-fixture";
import { createMockUserMovieData } from "../tests/mocks/movieData";
import { boxOf } from "./page-geometry";
import { firstWholeRowItem, isWholeRowItem } from "./row-focus-geometry";
import { tabTo } from "./tracking-input";
import { target } from "./target";

test.skip(
    target.name !== "local",
    "Uses synthetic watchlist and catalogue films",
);

function films(count: number) {
    return Array.from({ length: count }, (_, index) => ({
        ...watchlistFilm(`Card ${index + 1}`, false, id + index),
        backdrop_path: null,
    }));
}

for (const name of ["Your watchlist", "Next Up"]) {
    test(`keeps a clipped ${name} paging arrow's blocked click off the film controls`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        if (name === "Your watchlist") {
            await supplyWatchlist(page, () => films(8));
            await signIn(page, info);
        } else {
            const catalogue = moviePage(1, 8, null);
            const ranked = (catalogue.results ?? []).map((film) => ({
                ...film,
                user_movie_data: createMockUserMovieData({
                    tmdb_id: film.tmdb_id,
                    user_on_watchlist: true,
                    user_next_up: true,
                }),
            }));
            await page.route("**/api/user-movie-data/movies?*", (route) => {
                const nextUp =
                    new URL(route.request().url()).searchParams.get(
                        "next_up",
                    ) === "true";
                return route.fulfill({
                    json: {
                        ...catalogue,
                        results: nextUp ? ranked : [],
                        total_results: nextUp ? ranked.length : 0,
                    },
                });
            });
            await signInForWatchlist(page, info);
        }
        const writes: string[] = [];
        await page.route("**/api/user-movie-data/**", (route) => {
            if (route.request().method() !== "PATCH") return route.fallback();
            writes.push(route.request().method());
            return route.fulfill({
                status: 409,
                json: { detail: "Unexpected list change" },
            });
        });

        const row = page.getByRole("region", { name, exact: true });
        const next = row.getByRole("button", {
            name: "Next films",
            exact: true,
        });
        const list = row.getByRole("list");
        await expect(next).toBeVisible();
        await next.evaluate((button) => {
            const rect = button.getBoundingClientRect();
            window.scrollBy(0, rect.y + rect.height / 2 - 95);
        });
        const bounds = await boxOf(next);
        const click = () =>
            page.mouse.click(
                bounds.x + bounds.width / 2 + 10,
                bounds.y + bounds.height / 2,
            );
        const before = await page.evaluate(() => window.scrollY);
        const url = page.url();
        await page.evaluate(() => {
            document.addEventListener("transitionrun", ({ target }) => {
                if (target instanceof Element)
                    for (const animation of target.getAnimations())
                        animation.pause();
            });
        });
        await click();
        await expect(next).toHaveCount(0);
        const first = await firstWholeRowItem(list);
        await expect(first.getByRole("link").first()).toBeFocused();
        await click();
        await expect(page).toHaveURL(url);
        expect(writes).toEqual([]);
        expect(await page.evaluate(() => window.scrollY)).toBe(before);
        await page.evaluate(() => {
            for (const animation of document.getAnimations()) {
                if (animation.playState === "paused") animation.finish();
            }
        });
        await scanPage(page, info);
    });
}

test("keeps the previous film in view when Tab reverses a poster reveal", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await supplyWatchlist(page, () => films(12));
    await signIn(page, info);

    const list = page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("list");
    const items = list.getByRole("listitem");
    const third = items
        .nth(2)
        .getByRole("link", { name: "Card 3", exact: true });
    const second = items.nth(1);
    await tabTo(page, third);
    await page.evaluate(async () => {
        for (let frame = 0; frame < 5; frame++) {
            await new Promise(requestAnimationFrame);
        }
    });
    await page.keyboard.press("Shift+Tab");
    await expect
        .poll(() =>
            second.evaluate((item) => item.contains(document.activeElement)),
        )
        .toBe(true);
    await list.evaluate(async (element) => {
        let previous = element.scrollLeft;
        let stillFrames = 0;
        while (stillFrames < 12) {
            await new Promise(requestAnimationFrame);
            const current = element.scrollLeft;
            stillFrames = previous === current ? stillFrames + 1 : 0;
            previous = current;
        }
    });
    await expect.poll(() => isWholeRowItem(list, second)).toBe(true);
    await scanPage(page, info);
});

test("keeps a page scroll made during keyboard paging", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await supplyWatchlist(page, () => films(8));
    await signIn(page, info);
    const row = page.getByRole("region", {
        name: "Your watchlist",
        exact: true,
    });
    const list = row.getByRole("list");
    const next = row.getByRole("button", { name: "Next films", exact: true });

    await next.focus();
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
    await list.evaluate(async (element) => {
        if (element.scrollLeft === 0) {
            await new Promise<void>((resolve) => {
                element.addEventListener("scroll", () => resolve(), {
                    once: true,
                });
            });
        }
    });
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.move(18, 710);
    await page.mouse.wheel(0, 605);
    await expect(next).toHaveCount(0);
    const first = await firstWholeRowItem(list);
    await expect(first.getByRole("link").first()).toBeFocused();
    await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(before + 500);
    await scanPage(page, info);
});
