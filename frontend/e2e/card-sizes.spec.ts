import type { Locator, Page, TestInfo } from "@playwright/test";
import { cardLayout } from "@/components/movie/cardLayout";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { signInAt } from "./film-log-fixture";
import { expect, test } from "./fixtures";
import { submitLogin } from "./login";
import { ancestor, pageWidth } from "./page-geometry";
import { expectInRoom } from "./phone-shell";
import { target } from "./target";
import { atTextSizes } from "./text-size";

const exploreCount = 18;
const explore = moviePage(1, exploreCount, null);
const personal = moviePage(101, 8).results;

async function signIn(page: Page, info: TestInfo) {
    await page.route("**/api/movies/browse?*", (route) =>
        route.fulfill({ json: explore }),
    );
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const params = new URL(route.request().url()).searchParams;
        const watched = params.get("watched") === "true";
        const watchlist = params.get("watchlist") === "true";
        if (params.get("next_up") === "true" || (!watched && !watchlist))
            return route.fulfill({ json: createMockMoviePage([]) });
        return route.fulfill({
            json: createMockMoviePage(
                personal.map((film) => ({
                    ...film,
                    poster_path: null,
                    runtime: 100,
                    // each film is watched and on the watchlist, so each list draws the mark the other leaves out
                    user_movie_data: {
                        tmdb_id: film.tmdb_id,
                        user_watched: true,
                        user_on_watchlist: true,
                        user_liked: false,
                        user_next_up: false,
                        user_favorite: false,
                        user_rating: null,
                        has_entries: false,
                        last_logged_on: null,
                    },
                })),
            ),
        });
    });
    await page.goto("/login?next=%2Fbrowse");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
    await expect(
        page.getByText(`${exploreCount} results`, { exact: true }),
    ).toBeVisible();
}

async function readGrid(grid: Locator) {
    const [bounds, viewport, cards] = await Promise.all([
        grid.evaluate((element) => {
            if (!(element instanceof HTMLElement))
                throw new Error("Expected an HTML grid element");
            return {
                width: element.offsetWidth,
                height: element.getBoundingClientRect().height,
            };
        }),
        pageWidth(grid.page()),
        grid.getByRole("article").evaluateAll((articles) =>
            articles.map((card) => {
                const { top, bottom, left, right, width, height } =
                    card.getBoundingClientRect();
                return { top, bottom, left, right, width, height };
            }),
        ),
    ]);
    const first = cards[0];
    if (!first) throw new Error("Missing first grid card");
    return {
        ...bounds,
        viewport,
        firstRow: cards.filter((card) => card.top === first.top),
        rowStarts: cards.filter(
            (card, index) => card.top !== cards[index - 1]?.top,
        ),
    };
}

function exploreGrid(page: Page) {
    return ancestor(
        page.getByRole("article", { name: "Movie 1", exact: true }),
        2,
    );
}

function personalGrid(page: Page) {
    return page.getByRole("grid", { name: "Films", exact: true });
}

test.describe("card sizes", () => {
    test.skip(target.name !== "local", "Card sizes use local film fixtures");

    test.describe("phone", () => {
        test.use({
            viewport: { width: 390, height: 800 },
            isMobile: true,
            hasTouch: true,
        });

        test("Explore, Library and Watchlist fit two cards across", async ({
            page,
        }, info) => {
            await signIn(page, info);
            for (const [path, grid] of [
                ["/browse", exploreGrid(page)],
                ["/library", personalGrid(page)],
                ["/watchlist", personalGrid(page)],
            ] as const) {
                await test.step(path, async () => {
                    if (path !== "/browse") await page.goto(path);
                    await expect(
                        grid.getByRole("article").first(),
                    ).toBeVisible();
                    await scanPage(page, info);
                    const { firstRow } = await readGrid(grid);
                    expect(firstRow).toHaveLength(2);
                    const [first, second] = firstRow;
                    expect(first.left).toBeGreaterThanOrEqual(0);
                    expect(second.right).toBeLessThanOrEqual(390);
                    expect(second.left - first.right).toBeCloseTo(16, 1);
                    if (path === "/browse") {
                        for (const index of [0, 1])
                            await expectInRoom(
                                page,
                                grid.getByRole("article").nth(index),
                                "the first row shows whole between the bars",
                            );
                    }
                });
            }
        });
    });

    test("Explore and Library have the same seven columns at 1280px", async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await signIn(page, info);
        await scanPage(page, info);
        const catalog = await readGrid(exploreGrid(page));

        await page.goto("/library");
        const library = personalGrid(page);
        await expect(library.getByRole("article").first()).toBeVisible();
        await scanPage(page, info);
        const watched = await readGrid(library);

        for (const { width, viewport, firstRow } of [catalog, watched]) {
            // the page's content: the window less 32px of padding a side
            const content = viewport - 2 * 32;
            expect(width).toBe(content);
            const layout = cardLayout(content, "grid");
            expect(layout.count).toBe(7);
            expect(firstRow).toHaveLength(layout.count);
            for (const card of firstRow)
                expect(card.width).toBeCloseTo(layout.cardWidth, 1);
        }
    });

    test("Explore updates the row pitch and total grid height when resized", async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await signIn(page, info);
        await scanPage(page, info);
        const grid = exploreGrid(page);
        const before = await readGrid(grid);

        await page.setViewportSize({ width: 1245, height: 800 });
        await expect(async () => {
            const after = await readGrid(grid);
            const { count, cardWidth } = cardLayout(after.width, "grid");
            const rowCount = Math.ceil(exploreCount / count);
            const rowHeight = cardWidth * 1.5 + 28;
            expect(after.width).toBeLessThan(before.width);
            expect(count).toBe(cardLayout(before.width, "grid").count);
            expect(after.firstRow).toHaveLength(count);
            expect(after.rowStarts).toHaveLength(rowCount);
            for (const [index, card] of after.rowStarts.entries()) {
                expect(card.width).toBeCloseTo(cardWidth, 1);
                expect(card.height).toBeCloseTo(rowHeight, 1);
                expect(card.left).toBe(after.firstRow[0].left);
                if (index > 0)
                    expect(
                        card.top - after.rowStarts[index - 1].bottom,
                    ).toBeCloseTo(20, 1);
            }
            expect(after.height).toBeCloseTo(
                rowCount * rowHeight + (rowCount - 1) * 20,
                1,
            );
        }).toPass({ timeout: 5000 });
    });
});

for (const { size, test: sized } of atTextSizes(20)) {
    sized(
        `Explore, Search and Library have the same ten columns at 1920px and ${size}px default text`,
        async ({ page }, info) => {
            await page.setViewportSize({ width: 1920, height: 1080 });
            for (const list of ["browse", "search"])
                await page.route(`**/api/movies/${list}?*`, (route) =>
                    route.fulfill({ json: explore }),
                );
            const watched = Array.from({ length: exploreCount }, (_, index) =>
                createMockMovieListItem({
                    tmdb_id: index + 1,
                    title: `Movie ${index + 1}`,
                    poster_path: null,
                    user_movie_data: createMockUserMovieData({
                        tmdb_id: index + 1,
                        user_watched: true,
                    }),
                }),
            );
            await page.route("**/api/user-movie-data/movies?*", (route) => {
                const { searchParams } = new URL(route.request().url());
                return route.fulfill({
                    json: createMockMoviePage(
                        searchParams.get("watched") === "true" ? watched : [],
                    ),
                });
            });

            for (const [name, open, grid] of [
                ["Explore", () => page.goto("/browse"), exploreGrid(page)],
                [
                    "Search",
                    () => page.goto("/search?query=movie"),
                    exploreGrid(page),
                ],
                [
                    "Library",
                    () => signInAt(page, "/library"),
                    personalGrid(page),
                ],
            ] as const)
                await sized.step(name, async () => {
                    await open();
                    await expect(
                        grid.getByRole("article").first(),
                    ).toBeVisible();
                    await scanPage(page, info);
                    await expect(async () => {
                        const { width, viewport, firstRow } =
                            await readGrid(grid);
                        // the page is 90rem wide at most, with 2rem of padding a side
                        const content =
                            Math.min(viewport, 90 * size) - 4 * size;
                        expect(width, "the grid's width").toBe(content);
                        expect(firstRow, "films across").toHaveLength(10);
                    }).toPass({ timeout: 5000 });
                });
        },
    );
}
