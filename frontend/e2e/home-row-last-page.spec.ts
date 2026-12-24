import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import {
    id,
    signIn,
    supplyWatchlist,
    watchlistFilm,
} from "./home-watchlist-fixture";
import { boxOf } from "./page-geometry";

test("keeps the last Home film in view when the row widens before its scroll event", async ({
    page,
}, info) => {
    const films = Array.from({ length: 8 }, (_, index) => ({
        ...watchlistFilm(`Card ${index + 1}`, false, id + index),
        backdrop_path: null,
    }));
    await supplyWatchlist(page, () => films);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 376, height: 800 });
    await signIn(page, info);

    const watchlist = page.getByRole("region", {
        name: "Your watchlist",
        exact: true,
    });
    const row = watchlist.getByRole("list");
    const last = row.getByRole("article", { name: "Card 8", exact: true });
    await expect(last).toBeVisible();

    const initial = await row.evaluate((list) => {
        const before = list.clientWidth;
        const start = list.scrollLeft;
        let delivered = false;
        list.addEventListener(
            "scroll",
            () => {
                delivered = true;
            },
            { once: true },
        );
        list.scrollLeft = list.scrollWidth;
        const atEnd = list.scrollLeft >= list.scrollWidth - before - 1;
        // widen the row in the same task so its scroll listener sees the new width first
        list.style.width = `${Number.parseFloat(getComputedStyle(list).width) + 114}px`;
        return {
            before,
            after: list.clientWidth,
            atEnd,
            start,
            delivered,
        };
    });
    expect(initial).toMatchObject({
        after: initial.before + 114,
        atEnd: true,
        start: 0,
        delivered: false,
    });
    await expect
        .poll(async () => {
            const [card, list] = await Promise.all([boxOf(last), boxOf(row)]);
            return (
                card.x >= list.x - 1 &&
                card.x + card.width <= list.x + list.width + 1
            );
        })
        .toBe(true);
    await scanPage(page, info);
});
