import type { Locator, Page } from "@playwright/test";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect } from "./fixtures";
import { boxOf, overlaps, textLines, type Rect } from "./page-geometry";
import { atTextSizes } from "./text-size";
import { signInForWatchlist, watchlistCard } from "./watchlist-cards-fixture";

for (const { size, test } of atTextSizes(12, 24)) {
    test(`the top bar turns wide at 64 times ${size}px default text`, async ({
        page,
    }, info) => {
        const wide = 64 * size;
        const menu = page
            .getByRole("banner")
            .getByRole("button", { name: "Open menu", exact: true });
        const explore = page
            .getByRole("banner")
            .getByRole("link", { name: "Explore", exact: true });
        await page.setViewportSize({ width: wide, height: 800 });
        await page.goto("/privacy");
        await expect(page.locator("html")).toHaveCSS("font-size", `${size}px`);
        await expect(explore).toBeVisible();
        await expect(menu).toBeHidden();
        await scanPage(page, info);

        await page.setViewportSize({ width: wide - 1, height: 800 });
        await expect(menu).toBeVisible();
        await expect(explore).toBeHidden();
        await scanPage(page, info);
    });
}

const longTitle = "The Assassination of Jesse James by the Coward Robert Ford";

/** serves a ranked list whose rows differ in title length, poster and year, and keeps each move */
async function serveRankedFilms(page: Page) {
    const ranked = [
        { ...watchlistCard(longTitle, 1, true), poster_path: "/one.jpg" },
        watchlistCard("Heat", 2, true),
        { ...watchlistCard(`${longTitle} 2`, 3, true), release_date: null },
        { ...watchlistCard("Ran", 4, true), poster_path: "/four.jpg" },
        watchlistCard(`${longTitle} 3`, 5, true),
    ];
    const moves: { id: number; position: number }[] = [];
    await page.route("https://image.tmdb.org/t/p/w92/**", (route) =>
        route.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="138"><rect width="92" height="138" fill="#333"/></svg>',
        }),
    );
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const { searchParams } = new URL(route.request().url());
        return route.fulfill({
            json: createMockMoviePage(
                searchParams.get("sort") === "place" ? ranked : [],
            ),
        });
    });
    await page.route("**/api/user-movie-data/*/place", (route) => {
        const { pathname } = new URL(route.request().url());
        const id = Number(pathname.split("/").at(-2));
        const { position } = route.request().postDataJSON() as {
            position: number;
        };
        moves.push({ id, position });
        const from = ranked.findIndex((film) => film.tmdb_id === id);
        const [film] = ranked.splice(from, 1);
        ranked.splice(position - 1, 0, film);
        return route.fulfill({ json: film.user_movie_data });
    });
    return { ranked, moves };
}

async function edgesOf(element: Locator): Promise<Rect> {
    const { x, y, width, height } = await boxOf(element);
    return { left: x, top: y, right: x + width, bottom: y + height };
}

for (const { size, test } of atTextSizes(20, 24)) {
    test(`a film's title keeps its room in Arrange on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        const { ranked, moves } = await serveRankedFilms(page);
        await signInForWatchlist(page, info);
        await page.setViewportSize({ width: 320, height: 844 });
        await page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("button", { name: "Arrange", exact: true })
            .click();
        const dialog = page.getByRole("dialog", {
            name: "Arrange Next Up",
            exact: true,
        });
        const list = dialog.getByRole("list");
        const rows = list.getByRole("listitem");

        for (const width of [320, 390]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expect(rows).toHaveCount(ranked.length);
                // the scan waits until the dialog has finished opening
                await scanPage(page, info);

                const rowBoxes = [];
                for (const row of await rows.all())
                    rowBoxes.push(await edgesOf(row));
                const [first, second] = rowBoxes;
                const stride = second.top - first.top;
                for (const [index, box] of rowBoxes.entries()) {
                    expect(box.bottom - box.top).toBeCloseTo(
                        first.bottom - first.top,
                        1,
                    );
                    expect(box.top - first.top).toBeCloseTo(index * stride, 1);
                }

                for (const [index, film] of ranked.entries()) {
                    const row = rows.nth(index);
                    const text = row.getByText(film.title, { exact: true });
                    const title = await edgesOf(text);
                    // lines past the title's limit are laid out below its box, where they aren't drawn, and an
                    // ellipsis is a box of its own on the last line
                    const lines = new Set(
                        (await textLines(text))
                            .filter((line) => line.bottom <= title.bottom + 1)
                            .map((line) => Math.round(line.top)),
                    );
                    expect
                        .soft(lines.size, `${film.title}: lines`)
                        .toBe(film.title.startsWith(longTitle) ? 2 : 1);
                    expect
                        .soft(title.right - title.left, `${film.title}: width`)
                        .toBeGreaterThanOrEqual(3.5 * size);
                    expect
                        .soft(
                            rowBoxes.filter(
                                (box, other) =>
                                    other !== index && overlaps(title, box),
                            ),
                            `${film.title}: other rows under it`,
                        )
                        .toEqual([]);
                    expect
                        .soft(
                            overlaps(
                                title,
                                await edgesOf(row.getByRole("textbox")),
                            ),
                            `${film.title}: over its place`,
                        )
                        .toBe(false);
                }

                const [film] = ranked;
                const remove = await edgesOf(
                    rows.first().getByRole("button", {
                        name: `Move ${film.title} out of Next Up`,
                        exact: true,
                    }),
                );
                // the drag handle, hidden from assistive technology, fills the row's end after the remove button
                const x = (remove.right + first.right) / 2;
                const y = (remove.top + remove.bottom) / 2;
                await page.mouse.move(x, y);
                await page.mouse.down();
                await page.mouse.move(x, y + stride, { steps: 8 });
                await page.mouse.up();
                await expect(
                    rows.nth(1).getByRole("textbox", {
                        name: `Place of ${film.title} in Next Up`,
                        exact: true,
                    }),
                ).toHaveValue("2");
                await expect
                    .poll(() => moves.at(-1))
                    .toEqual({ id: film.tmdb_id, position: 2 });
                await expect(rows).toHaveCount(ranked.length);
            });
        }
        expect(moves).toHaveLength(2);
    });
}
