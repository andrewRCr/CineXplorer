import type { Locator, Page, TestInfo } from "@playwright/test";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { submitLogin } from "./login";
import { target } from "./target";

const id = 2000000020;
const path = "/home-watchlist-still.svg";
const overview =
    "A traveler crosses the sea and follows a trail through the mountains. Along the way, strangers share their stories and offer shelter for the night. In the morning the traveler leaves again, hoping to reach the coast before winter.";
const still =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="gray"/></svg>';

async function supplyWatchlist(
    page: Page,
    getTitle: () => string,
    nextUp: boolean,
) {
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const query = new URL(route.request().url()).searchParams;
        if (
            query.get("watchlist") !== "true" ||
            query.get("sort") !== "queue"
        ) {
            return route.fallback();
        }
        return route.fulfill({
            json: createMockMoviePage([
                createMockMovieListItem({
                    tmdb_id: id,
                    title: getTitle(),
                    poster_path: null,
                    backdrop_path: path,
                    overview,
                    user_movie_data: createMockUserMovieData({
                        tmdb_id: id,
                        user_on_watchlist: true,
                        user_next_up: nextUp,
                    }),
                }),
            ]),
        });
    });
}

async function signIn(page: Page, info: TestInfo) {
    await page.goto("/login");
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
}

function leadName(title: string) {
    const escapedTitle = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\s)${escapedTitle}(?:\\s|$)`);
}

function lead(page: Page, title: string) {
    return page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("link", { name: leadName(title) });
}

async function expectStill(image: Locator, size: "w1280" | "original") {
    await expect
        .poll(() =>
            image.evaluate(async (element) => {
                if (!(element instanceof HTMLImageElement)) {
                    throw new Error("Expected the watchlist still");
                }
                await element.decode();
                return element.currentSrc;
            }),
        )
        .toBe(`https://image.tmdb.org/t/p/${size}${path}`);
    await expect(image).toHaveCSS("object-position", "50% 28%");
}

async function textLines(text: Locator) {
    return text.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const centers = [
            ...new Set(
                Array.from(range.getClientRects(), (rect) =>
                    Math.round((rect.top + rect.bottom) / 2),
                ),
            ),
        ];
        const { top, height } = element.getBoundingClientRect();
        const lineHeight = Number.parseFloat(
            getComputedStyle(element).lineHeight,
        );
        const textBottom = top + Math.floor(height / lineHeight) * lineHeight;
        const card = element.closest("a");
        if (!card) throw new Error("Expected text in the film link");
        const cardTop = card.getBoundingClientRect().top;
        const visible = centers.map(
            (center) => center >= Math.max(top, cardTop) && center < textBottom,
        );
        return {
            total: centers.length,
            visible: visible.filter(Boolean).length,
            clippedAtTop: centers.some((center) => center < cardTop),
            lastLineVisible: visible.at(-1) ?? false,
        };
    });
}

async function expectWholeTitle(heading: Locator) {
    const lines = await textLines(heading);
    expect(lines.visible).toBeGreaterThan(0);
    expect(lines.visible).toBe(lines.total);
}

test.skip(target.name !== "local", "Uses a controlled watchlist and still");

for (const { width, density, size, nextUp } of [
    { width: 1280, density: 1, size: "w1280", nextUp: true },
    { width: 1280, density: 2, size: "original", nextUp: false },
    { width: 390, density: 3, size: "w1280", nextUp: true },
] as const) {
    test.describe(`${width}px at ${density}x`, () => {
        test.use({
            viewport: { width, height: 844 },
            deviceScaleFactor: density,
        });

        test("holds the field and named panel until the chosen still decodes", async ({
            page,
        }, info) => {
            const title = "Across the winter sea";
            const label = nextUp
                ? "Next up on your watchlist"
                : "On your watchlist";
            await supplyWatchlist(page, () => title, nextUp);
            const held = gate();
            await page.route(
                `https://image.tmdb.org/t/p/*${path}`,
                async (route) => {
                    await held.wait;
                    await route.fulfill({
                        contentType: "image/svg+xml",
                        body: still,
                    });
                },
            );
            try {
                await signIn(page, info);
                const card = lead(page, title);
                const heading = card.getByRole("heading", {
                    name: title,
                    exact: true,
                });
                const tag = card.getByText(label, { exact: true });
                const description = card.getByText(overview, { exact: true });
                const image = card.locator('img[alt=""]');
                await expect(card).toHaveAttribute(
                    "href",
                    `/movie/${id}?from=home`,
                );
                await expect(tag).toBeVisible();
                await expect(card).toHaveCSS(
                    "height",
                    width === 390 ? "260px" : "320px",
                );
                const field = await card.evaluate((element) => {
                    const probe = document.createElement("span");
                    probe.style.color = "var(--chakra-colors-layer-01)";
                    element.append(probe);
                    const color = getComputedStyle(probe).color;
                    probe.remove();
                    return color;
                });
                await expect(card).toHaveCSS("background-color", field);
                await expect(image).toHaveJSProperty("complete", false);
                await page.evaluate(() =>
                    document.fonts.ready.then(() => undefined),
                );
                await expectWholeTitle(heading);
                await expect(
                    card.getByText("2024 · 120 min · Action · Adventure", {
                        exact: true,
                    }),
                ).toBeVisible();
                expect((await textLines(description)).visible).toBe(2);

                const panel = tag.locator("..");
                const before = (await card.boundingBox())!;
                const panelBefore = (await panel.boundingBox())!;
                expect(panelBefore.x).toBe(before.x);
                expect(panelBefore.width).toBeLessThanOrEqual(500);
                if (width === 390) expect(panelBefore.width).toBe(before.width);
                expect(
                    before.y +
                        before.height -
                        panelBefore.y -
                        panelBefore.height,
                ).toBeCloseTo(width === 390 ? 0 : 24);

                held.release();
                await expectStill(image, size);
                await expectWholeTitle(heading);
                await expect(tag).toBeVisible();
                const after = (await card.boundingBox())!;
                const panelAfter = (await panel.boundingBox())!;
                expect(after.height).toBe(before.height);
                expect(panelAfter.y - after.y).toBeCloseTo(
                    panelBefore.y - before.y,
                );
                expect(panelAfter.height).toBe(panelBefore.height);
                await scanPage(page, info);
            } finally {
                held.release();
            }
        });
    });
}

test.describe("long watchlist titles on a 390px screen", () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });

    test("gives the title overview lines and clips only an unfit title at the top", async ({
        page,
    }, info) => {
        const phrase = "Moonlight over oceans ";
        let title = phrase.repeat(5).trimEnd();
        await supplyWatchlist(page, () => title, true);
        await page.route(`https://image.tmdb.org/t/p/*${path}`, (route) =>
            route.fulfill({ contentType: "image/svg+xml", body: still }),
        );
        await signIn(page, info);
        let card = lead(page, title);
        await expectStill(card.locator('img[alt=""]'), "w1280");
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await expectWholeTitle(
            card.getByRole("heading", { name: title, exact: true }),
        );
        expect(
            (await textLines(card.getByText(overview, { exact: true })))
                .visible,
        ).toBe(1);
        await expect(card).toHaveCSS("height", "260px");
        await scanPage(page, info);

        title = phrase.repeat(9).trimEnd();
        await page.reload();
        card = lead(page, title);
        await expectStill(card.locator('img[alt=""]'), "w1280");
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const heading = card.getByRole("heading", { name: title, exact: true });
        const lines = await textLines(heading);
        expect(lines.clippedAtTop).toBe(true);
        expect(lines.visible).toBeGreaterThan(0);
        expect(lines.lastLineVisible).toBe(true);
        await expect(card).toHaveAccessibleName(leadName(title));
        await expect(card).toHaveCSS("height", "260px");
        await scanPage(page, info);
    });
});
