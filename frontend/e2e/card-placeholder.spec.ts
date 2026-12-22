import { gate } from "../tests/helpers/web-locks";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { boxOf, placeholderText, textLines } from "./page-geometry";
import { placeholderTitles } from "./placeholder-titles";
import { target } from "./target";
import { signInForWatchlist, watchlistCard } from "./watchlist-cards-fixture";

// the title fits by measuring, so it stays whole at the browser's usual default text and at twice that
for (const defaultText of [16, 32]) {
    test(`prints each title whole on a 138px card's placeholder with ${defaultText}px default text`, async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled titles use a local Watchlist",
        );
        const textSizeSet = gate();
        const films = placeholderTitles.map((title, index) =>
            watchlistCard(title, index + 1),
        );
        await page.route("**/api/user-movie-data/movies?*", async (route) => {
            const nextUp =
                new URL(route.request().url()).searchParams.get("next_up") ===
                "true";
            await textSizeSet.wait;
            return route.fulfill({
                json: createMockMoviePage(nextUp ? [] : films),
            });
        });
        try {
            await signInForWatchlist(page, info);
            await page.mouse.move(0, 0);
            await page.evaluate((size) => {
                document.documentElement.style.fontSize = `${size}px`;
            }, defaultText);
        } finally {
            textSizeSet.release();
        }
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        const overflowing = [];
        for (const title of placeholderTitles) {
            const card = page.getByRole("article", {
                name: title,
                exact: true,
            });
            await expect(card).toBeVisible();
            await card.evaluate((element) => {
                element.style.transition = "none";
                element.style.width = "138px";
            });
            const placeholder = card.getByRole("img", {
                name: title,
                exact: true,
            });
            await expect(placeholder).toHaveText(title);
            const [frame, lines] = await Promise.all([
                boxOf(placeholder),
                textLines(placeholderText(placeholder)),
            ]);
            expect(frame.width).toBe(138);
            expect(lines.length).toBeGreaterThan(0);
            for (const line of lines) {
                const margins = {
                    top: line.top - frame.y,
                    bottom: frame.y + frame.height - line.bottom,
                    left: line.left - frame.x,
                    right: frame.x + frame.width - line.right,
                };
                if (Math.min(...Object.values(margins)) <= 0)
                    overflowing.push({ title: title.slice(0, 24), ...margins });
            }
        }
        expect(overflowing).toEqual([]);
        await scanPage(page, info);
    });
}
