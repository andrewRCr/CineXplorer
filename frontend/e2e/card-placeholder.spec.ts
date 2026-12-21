import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { expect, test } from "./fixtures";
import { boxOf, placeholderText, textLines } from "./page-geometry";
import { placeholderTitles } from "./placeholder-titles";
import { target } from "./target";

// the title fits by measuring, so it stays whole at the browser's usual default text and at twice that
for (const defaultText of [16, 32]) {
    test(`prints each title whole on a 138px card's placeholder with ${defaultText}px default text`, async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled titles use local catalogue fixtures",
        );
        await page.addInitScript((size) => {
            document.addEventListener(
                "DOMContentLoaded",
                () => {
                    document.documentElement.style.fontSize = `${size}px`;
                },
                { once: true },
            );
        }, defaultText);
        const catalogue = moviePage(1, placeholderTitles.length, null);
        if (!catalogue.results)
            throw new Error("Card catalogue must contain its fixtures");
        catalogue.results = catalogue.results.map((film, index) => ({
            ...film,
            title: placeholderTitles[index] ?? film.title,
        }));
        await page.route("**/api/movies/browse**", (route) =>
            route.fulfill({ json: catalogue }),
        );
        await page.goto("/browse");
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
