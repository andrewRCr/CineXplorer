import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import {
    id,
    signIn,
    supplyWatchlist,
    watchlistFilm,
} from "./home-watchlist-fixture";
import { isWholeRowItem } from "./row-focus-geometry";
import { target } from "./target";
import { tabTo } from "./tracking-input";

test.skip(target.name !== "local", "Uses a controlled watchlist");

for (const action of ["narrow the viewport", "tab at phone width"]) {
    test(`keeps the focused watchlist poster whole when you ${action}`, async ({
        page,
    }, info) => {
        const startsNarrow = action === "tab at phone width";
        await page.setViewportSize({
            width: startsNarrow ? 390 : 1280,
            height: 800,
        });
        await page.emulateMedia({ reducedMotion: "reduce" });
        const films = Array.from({ length: 13 }, (_, index) => ({
            ...watchlistFilm(`Card ${index + 1}`, false, id + index),
            backdrop_path: null,
        }));
        await supplyWatchlist(page, () => films);
        await signIn(page, info);

        const list = page
            .getByRole("region", { name: "Your watchlist", exact: true })
            .getByRole("list");
        const name = startsNarrow ? "Card 3" : "Card 4";
        const filmLink = { name, exact: true };
        const item = list.getByRole("listitem").filter({
            has: page.getByRole("link", filmLink),
        });
        const poster = item.getByRole("link", filmLink);
        await expect(item).toHaveCount(1);
        await tabTo(page, poster);
        if (!startsNarrow) {
            await expect.poll(() => isWholeRowItem(list, item)).toBe(true);
            await page.setViewportSize({ width: 390, height: 800 });
        }
        await expect(poster).toBeFocused();
        await expect.poll(() => isWholeRowItem(list, item)).toBe(true);
        await scanPage(page, info);
    });
}
