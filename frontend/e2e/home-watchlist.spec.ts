import type { Locator, Page, TestInfo } from "@playwright/test";
import type { MovieListItem } from "@/types/movie";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { submitLogin } from "./login";
import {
    ancestor,
    boxOf,
    compositeOpacity,
    decorativeImages,
    paintsAt,
    textLines as textFragments,
} from "./page-geometry";
import { target } from "./target";

const id = 2000000020;
const path = "/home-watchlist-still.svg";
const overview =
    "A traveler crosses the sea and follows a trail through the mountains. Along the way, strangers share their stories and offer shelter for the night. In the morning the traveler leaves again, hoping to reach the coast before winter.";
const still =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="gray"/></svg>';
const baseFacts = "2024 · 120 min";
const wideContent = 452;

function watchlistFilm(title: string, nextUp: boolean, tmdbId = id) {
    return createMockMovieListItem({
        tmdb_id: tmdbId,
        title,
        poster_path: null,
        backdrop_path: path,
        overview,
        user_movie_data: createMockUserMovieData({
            tmdb_id: tmdbId,
            user_on_watchlist: true,
            user_next_up: nextUp,
        }),
    });
}

async function supplyWatchlist(page: Page, films: () => MovieListItem[]) {
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const query = new URL(route.request().url()).searchParams;
        if (
            query.get("watchlist") !== "true" ||
            query.get("sort") !== "queue"
        ) {
            return route.fallback();
        }
        return route.fulfill({ json: createMockMoviePage(films()) });
    });
}

async function serveStill(page: Page) {
    await page.route(`https://image.tmdb.org/t/p/*${path}`, (route) =>
        route.fulfill({ contentType: "image/svg+xml", body: still }),
    );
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
    const escapedTitle = title
        .replace(/\s+/g, " ")
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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

// the still fills the card under its panel: the panel shows at its own middle, and the still at the card's top right,
// away from the panel at the card's foot and left, where the gray stand-in is painted
async function expectStillBehindPanel(
    card: Locator,
    image: Locator,
    panel: Locator,
) {
    await card.scrollIntoViewIfNeeded();
    const [frame, bounds, over] = await Promise.all([
        boxOf(card),
        boxOf(image),
        boxOf(panel),
    ]);
    const corner = { x: frame.x + frame.width - 12, y: frame.y + 8 };
    expect(bounds.x).toBeLessThanOrEqual(frame.x + 0.5);
    expect(bounds.y).toBeLessThanOrEqual(frame.y + 0.5);
    expect(bounds.x + bounds.width).toBeGreaterThanOrEqual(
        frame.x + frame.width - 0.5,
    );
    expect(bounds.y + bounds.height).toBeGreaterThanOrEqual(
        frame.y + frame.height - 0.5,
    );
    expect(await compositeOpacity(image, ancestor(card))).toBe(1);
    expect(corner.y < over.y || corner.x > over.x + over.width).toBe(true);
    expect(await paintsAt(image, corner)).toBe(true);
    expect(
        await paintsAt(panel, {
            x: over.x + over.width / 2,
            y: over.y + over.height / 2,
        }),
    ).toBe(true);
    const screenshot = (await card.screenshot({ scale: "css" })).toString(
        "base64",
    );
    const painted = await card.page().evaluate(async (data) => {
        const shot = new Image();
        shot.src = `data:image/png;base64,${data}`;
        await shot.decode();
        const context = document.createElement("canvas").getContext("2d");
        if (!context) throw new Error("Expected a canvas to read the card");
        context.drawImage(shot, shot.width - 12, 8, 1, 1, 0, 0, 1, 1);
        return Array.from(context.getImageData(0, 0, 1, 1).data);
    }, screenshot);
    expect(painted).toEqual([128, 128, 128, 255]);
}

async function textLines(heading: Locator) {
    const box = ancestor(heading);
    const [bounds, headingBox, height, fragments, overflow] = await Promise.all(
        [
            boxOf(box),
            boxOf(heading),
            heading.evaluate((element) =>
                parseFloat(getComputedStyle(element).lineHeight),
            ),
            textFragments(heading),
            box.evaluate((element) => getComputedStyle(element).overflowY),
        ],
    );
    // Chromium can split one line into several boxes, such as where the font changes, so boxes are joined by line
    const byLine = new Map<number, { left: number; right: number }>();
    for (const rect of fragments) {
        const center = (rect.top + rect.bottom) / 2;
        const slot = Math.floor((center - headingBox.y) / height);
        const line = byLine.get(slot);
        if (line) {
            line.left = Math.min(line.left, rect.left);
            line.right = Math.max(line.right, rect.right);
        } else {
            byLine.set(slot, { left: rect.left, right: rect.right });
        }
    }
    const lines = [...byLine.entries()]
        .sort(([a], [b]) => a - b)
        .map(([slot, { left, right }]) => ({
            top: headingBox.y + slot * height,
            bottom: headingBox.y + (slot + 1) * height,
            left,
            right,
        }));
    return {
        widths: lines.map(({ left, right }) => right - left),
        shown: lines.map(
            (line) =>
                line.top >= bounds.y - 1 &&
                line.bottom <= bounds.y + bounds.height + 1 &&
                line.left >= bounds.x - 1 &&
                line.right <= bounds.x + bounds.width + 1,
        ),
        aboveBox: lines.map((line) => line.bottom <= bounds.y + 1),
        overflow,
    };
}

async function expectWholeTitle(heading: Locator) {
    const { shown } = await textLines(heading);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every(Boolean)).toBe(true);
}

async function referenceLines(
    heading: Locator,
    width: number,
    titles: string[],
    style: Partial<CSSStyleDeclaration> = {},
) {
    return heading.evaluate(
        (element, { width, titles, style }) => {
            const probe = element.cloneNode(false);
            if (!(probe instanceof HTMLElement))
                throw new Error("Expected a heading");
            Object.assign(probe.style, {
                position: "absolute",
                visibility: "hidden",
                width: `${width}px`,
                textWrap: "balance",
                ...style,
            });
            element.after(probe);
            const height = parseFloat(getComputedStyle(probe).lineHeight);
            const range = document.createRange();
            try {
                return titles.map((title) => {
                    probe.textContent = title;
                    range.selectNodeContents(probe);
                    const top = probe.getBoundingClientRect().top;
                    // joined by line, as textLines joins them
                    const byLine = new Map<
                        number,
                        { left: number; right: number }
                    >();
                    for (const rect of range.getClientRects()) {
                        const slot = Math.floor(
                            ((rect.top + rect.bottom) / 2 - top) / height,
                        );
                        const line = byLine.get(slot);
                        if (line) {
                            line.left = Math.min(line.left, rect.left);
                            line.right = Math.max(line.right, rect.right);
                        } else {
                            byLine.set(slot, {
                                left: rect.left,
                                right: rect.right,
                            });
                        }
                    }
                    return [...byLine.entries()]
                        .sort(([a], [b]) => a - b)
                        .map(([, { left, right }]) => right - left);
                });
            } finally {
                probe.remove();
            }
        },
        { width, titles, style },
    );
}

async function naturalWidth(text: Locator, value: string) {
    return text.evaluate((element, value) => {
        const probe = document.createElement("span");
        probe.textContent = value;
        probe.style.cssText =
            "position: absolute; visibility: hidden; white-space: nowrap";
        element.append(probe);
        const width = probe.getBoundingClientRect().width;
        probe.remove();
        return width;
    }, value);
}

async function expectPanelPadding(
    panel: Locator,
    block: number,
    inline: number,
) {
    await expect(panel).toHaveCSS("padding-top", `${block}px`);
    await expect(panel).toHaveCSS("padding-bottom", `${block}px`);
    await expect(panel).toHaveCSS("padding-left", `${inline}px`);
    await expect(panel).toHaveCSS("padding-right", `${inline}px`);
}

async function expectTextInsidePadding(text: Locator, panel: Locator) {
    const bounds = await panel.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
            top: rect.top + parseFloat(style.paddingTop),
            bottom: rect.bottom - parseFloat(style.paddingBottom),
            left: rect.left + parseFloat(style.paddingLeft),
            right: rect.right - parseFloat(style.paddingRight),
        };
    });
    const lines = await textFragments(text);
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line.top).toBeGreaterThanOrEqual(bounds.top - 1);
    expect(line.bottom).toBeLessThanOrEqual(bounds.bottom + 1);
    expect(line.left).toBeGreaterThanOrEqual(bounds.left - 1);
    expect(line.right).toBeLessThanOrEqual(bounds.right + 1);
    await expect(text).toHaveCSS("text-overflow", "clip");
}

async function expectLeadStill(page: Page, title: string) {
    const card = lead(page, title);
    await expectStill(decorativeImages(card), "w1280");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return card;
}

test.skip(target.name !== "local", "Uses a controlled watchlist and still");

test("keeps the first Home poster's full focus ring inside its row", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 844 });
    const film = { ...watchlistFilm("Up", false), backdrop_path: null };
    await supplyWatchlist(page, () => [film]);
    await signIn(page, info);
    const row = page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("list");
    const poster = row.getByRole("link", { name: film.title, exact: true });
    await page.keyboard.press("Tab");
    await poster.focus();
    await expect(poster).toBeFocused();
    await expect(poster).toHaveCSS("outline-width", "2px");
    await expect(poster).toHaveCSS("outline-offset", "2px");
    const listBox = await boxOf(row);
    const linkBox = await boxOf(poster);
    expect(linkBox.x - 4).toBeGreaterThanOrEqual(listBox.x);
    expect(linkBox.y - 4).toBeGreaterThanOrEqual(listBox.y);
    expect(linkBox.x + linkBox.width + 4).toBeLessThanOrEqual(
        listBox.x + listBox.width,
    );
    expect(linkBox.y + linkBox.height + 4).toBeLessThanOrEqual(
        listBox.y + listBox.height,
    );
    await scanPage(page, info);
});

for (const [from, to] of [
    [1008, 1024],
    [1024, 1008],
]) {
    test(`matches a fresh panel after resizing from ${from}px to ${to}px at the same card width`, async ({
        page,
    }, info) => {
        const film = watchlistFilm("Up", false);
        await page.setViewportSize({ width: from, height: 844 });
        await supplyWatchlist(page, () => [film]);
        await serveStill(page);
        await signIn(page, info);
        const card = await expectLeadStill(page, film.title);
        const width = (await boxOf(card)).width;

        await page.setViewportSize({ width: to, height: 844 });
        await expect(card).toHaveCSS("height", to === 1024 ? "320px" : "260px");
        expect((await boxOf(card)).width).toBe(width);
        const resized = {
            ...(await panelLayout(card, film.title)),
            text: await card.innerText(),
        };

        await page.reload();
        const fresh = await expectLeadStill(page, film.title);
        expect(resized).toEqual({
            ...(await panelLayout(fresh, film.title)),
            text: await fresh.innerText(),
        });
        await scanPage(page, info);
    });
}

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
            const label = nextUp ? "Next up" : "Latest addition";
            await supplyWatchlist(page, () => [watchlistFilm(title, nextUp)]);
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
                const image = decorativeImages(card);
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
                await expect(description).toHaveCount(0);
                await expect(heading).toHaveCSS("text-wrap-style", "balance");

                const panel = ancestor(tag);
                await expectPanelPadding(
                    panel,
                    width === 390 ? 12 : 16,
                    width === 390 ? 16 : 24,
                );
                const before = await boxOf(card);
                const panelBefore = await boxOf(panel);
                expect(panelBefore.x).toBe(before.x);
                expect(panelBefore.width).toBeLessThanOrEqual(500);
                if (width === 390) {
                    expect(panelBefore.width).toBe(before.width);
                    const facts = card.getByText(
                        `${baseFacts} · Action · Adventure`,
                        { exact: true },
                    );
                    await expect(facts).toBeVisible();
                    await expectTextInsidePadding(facts, panel);
                }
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
                const after = await boxOf(card);
                const panelAfter = await boxOf(panel);
                expect(after.height).toBe(before.height);
                expect(panelAfter.y - after.y).toBeCloseTo(
                    panelBefore.y - before.y,
                );
                expect(panelAfter.height).toBe(panelBefore.height);
                await expectStillBehindPanel(card, image, panel);
                await scanPage(page, info);
            } finally {
                held.release();
            }
        });
    });
}

test.describe("the wide watchlist panel", () => {
    test.use({ viewport: { width: 1280, height: 844 }, deviceScaleFactor: 1 });

    for (const { title, wrapping } of [
        { title: "Up", wrapping: "one line" },
        {
            title: "The Lord of the Rings: The Fellowship of the Ring",
            wrapping: "multiple lines",
        },
        {
            title: "The Two Towers — A Night at the Opera",
            wrapping: "different breaks after narrowing",
        },
    ]) {
        test(`fits the width measured at 500px for a title with ${wrapping}`, async ({
            page,
        }, info) => {
            await supplyWatchlist(page, () => [watchlistFilm(title, true)]);
            await serveStill(page);
            await signIn(page, info);
            const card = await expectLeadStill(page, title);
            const heading = card.getByRole("heading", { name: title });
            const label = card.getByText("Next up", { exact: true });
            const panel = ancestor(label);
            const [full] = await referenceLines(heading, wideContent, [title]);
            const [, expectedWidth] = await expectedPanelWidth(full, label);
            const actual = (await boxOf(panel)).width;
            expect(Math.abs(actual - expectedWidth)).toBeLessThanOrEqual(1);
            if (wrapping === "one line") expect(full).toHaveLength(1);
            else expect(full.length).toBeGreaterThan(1);
            const narrowed = await textLines(heading);
            expect(narrowed.widths).toHaveLength(full.length);
            if (wrapping === "different breaks after narrowing") {
                expect(narrowed.widths).not.toEqual(full);
            }
            await expectWholeTitle(heading);
            await scanPage(page, info);
        });
    }

    test("keeps the full panel when the narrower balanced title would gain a line", async ({
        page,
    }, info) => {
        const title = "The Lord of the Rings: The Fellowship of the Ring";
        // the gain hangs on a system font's metrics, so a test style stands in for it: the title's letters widen once
        // its box is narrower than the full panel's, and the narrowed title takes another line. the reference titles
        // set their own spacing, so the style can't reach them.
        const [unspaced, narrowed] = [
            { letterSpacing: "normal" },
            { letterSpacing: "2px" },
        ];
        await page.addInitScript((id) => {
            document.addEventListener("DOMContentLoaded", () => {
                const style = document.createElement("style");
                style.textContent = `a[href^="/movie/${id}?"] :has(> h3) { container-type: inline-size }
                    @container (max-width: 451px) { a[href^="/movie/${id}?"] h3 { letter-spacing: 2px } }`;
                document.head.append(style);
            });
        }, id);
        await supplyWatchlist(page, () => [watchlistFilm(title, true)]);
        await serveStill(page);
        await signIn(page, info);
        const card = await expectLeadStill(page, title);
        const heading = card.getByRole("heading", { name: title });
        const label = card.getByText("Next up", { exact: true });
        const [full] = await referenceLines(
            heading,
            wideContent,
            [title],
            unspaced,
        );
        const [contentWidth] = await expectedPanelWidth(full, label);
        expect(contentWidth).toBeLessThan(wideContent);
        const [gained] = await referenceLines(
            heading,
            contentWidth,
            [title],
            narrowed,
        );
        expect(gained.length).toBeGreaterThan(full.length);
        await expect(ancestor(label)).toHaveCSS("width", "500px");
        await expect(heading).toHaveCSS("letter-spacing", "normal");
        expect((await textLines(heading)).widths).toEqual(full);
        await expectWholeTitle(heading);
        await scanPage(page, info);
    });

    for (const direction of ["short to long", "long to short"]) {
        test(`matches a fresh panel when the mounted card changes from ${direction}`, async ({
            page,
        }, info) => {
            const short = watchlistFilm("Up", false);
            const long = watchlistFilm(
                "The Two Towers — A Night at the Opera",
                false,
                id + 1,
            );
            const [first, second] =
                direction === "short to long" ? [short, long] : [long, short];
            let films = [first, second];
            await supplyWatchlist(page, () => films);
            await serveStill(page);
            await page.route("**/api/movies/now-playing?*", (route) =>
                route.fulfill({ json: createMockMoviePage([first]) }),
            );
            await page.route(
                `**/api/user-movie-data/${first.tmdb_id}`,
                async (route) => {
                    if (route.request().method() !== "PATCH")
                        return route.fallback();
                    expect(route.request().postDataJSON()).toMatchObject({
                        user_on_watchlist: false,
                    });
                    films = [second];
                    const record = createMockUserMovieData({
                        ...first.user_movie_data,
                        user_on_watchlist: false,
                    });
                    await route.fulfill({
                        json: mockMovieSave(record, first.user_movie_data),
                    });
                },
            );
            await signIn(page, info);
            const card = await expectLeadStill(page, first.title);
            const original = await card.elementHandle();
            const poster = page
                .getByRole("region", { name: "Popular in theaters" })
                .getByRole("article", { name: first.title });
            await poster.hover();
            await poster
                .getByRole("button", { name: "Watchlist", pressed: true })
                .click();

            const updated = await expectLeadStill(page, second.title);
            expect(
                await updated.evaluate(
                    (element, original) => element === original,
                    original,
                ),
            ).toBe(true);
            const updatedLayout = await panelLayout(updated, second.title);

            await page.reload();
            const fresh = await expectLeadStill(page, second.title);
            expect(await panelLayout(fresh, second.title)).toEqual(
                updatedLayout,
            );
            await scanPage(page, info);
        });
    }

    test("shows only whole genres that fit and omits an empty facts line", async ({
        page,
    }, info) => {
        let film = {
            ...watchlistFilm("A Winter Sea", true),
            genre_ids: [10752, 878, 18],
        };
        await supplyWatchlist(page, () => [film]);
        await serveStill(page);
        await signIn(page, info);
        let card = await expectLeadStill(page, film.title);
        const facts = card.getByText(`${baseFacts} · War`, { exact: true });
        const panel = ancestor(card.getByText("Next up", { exact: true }));
        await expect(facts).toBeVisible();
        await expectTextInsidePadding(facts, panel);
        await expect(card).not.toContainText(/Science Fiction|Drama/);
        await expect(card).toHaveAccessibleName(
            `Next up ${film.title} ${baseFacts} · War`,
        );
        await scanPage(page, info);

        film = {
            ...watchlistFilm("Up", true),
            release_date: null,
            runtime: null,
            genre_ids: [878, 10752],
        };
        await page.reload();
        card = await expectLeadStill(page, film.title);
        await expect(card).toHaveText("Next upUp");
        await expect(card).toHaveAccessibleName("Next up Up");
        const heading = card.getByRole("heading", { name: "Up" });
        const emptyFactsPanel = ancestor(heading, 2);
        const [titleBox, panelBox, padding] = await Promise.all([
            boxOf(heading),
            boxOf(emptyFactsPanel),
            emptyFactsPanel.evaluate((element) =>
                parseFloat(getComputedStyle(element).paddingBottom),
            ),
        ]);
        const titleBottom = titleBox.y + titleBox.height;
        const contentBottom = panelBox.y + panelBox.height - padding;
        expect(Math.abs(titleBottom - contentBottom)).toBeLessThanOrEqual(1);
        await scanPage(page, info);
    });
});

async function expectedPanelWidth(full: number[], label: Locator) {
    const [labelWidth, factsWidth] = await Promise.all([
        naturalWidth(label, (await label.textContent()) ?? ""),
        naturalWidth(label, baseFacts),
    ]);
    const panelWidth = Math.min(
        500,
        Math.ceil(Math.max(...full, labelWidth, factsWidth) + 48),
    );
    return [panelWidth - 48, panelWidth] as const;
}

async function panelLayout(card: Locator, title: string) {
    const panel = ancestor(card.getByText("Latest addition", { exact: true }));
    const heading = card.getByRole("heading", { name: title });
    return {
        width: (await boxOf(panel)).width,
        lines: await textLines(heading),
    };
}

for (const { width, density, limit } of [
    { width: 1280, density: 1, limit: 5 },
    { width: 390, density: 3, limit: 6 },
]) {
    test.describe(`long watchlist titles at ${width}px`, () => {
        test.use({
            viewport: { width, height: 844 },
            deviceScaleFactor: density,
        });

        test("keeps whole title lines at the foot of their box and preserves the label and facts", async ({
            page,
        }, info) => {
            const word = "Commonwealth";
            let film: MovieListItem = {
                ...watchlistFilm(word, true),
                genre_ids: [],
            };
            await supplyWatchlist(page, () => [film]);
            await serveStill(page);
            await signIn(page, info);
            const initialCard = await expectLeadStill(page, word);
            const referenceWidth =
                width === 1280
                    ? wideContent
                    : (await boxOf(initialCard)).width - 32;
            const titles = Array.from({ length: 24 }, (_, index) =>
                Array(index + 1)
                    .fill(word)
                    .join(" "),
            );
            const reference = await referenceLines(
                initialCard.getByRole("heading", { name: word }),
                referenceWidth,
                titles,
            );
            const firstTooLong = reference.findIndex(
                (lines) => lines.length > limit,
            );
            expect(firstTooLong).toBeGreaterThan(0);
            expect(reference[firstTooLong - 1]).toHaveLength(limit);
            expect(reference[firstTooLong]).toHaveLength(limit + 1);

            for (const [index, clipped] of [
                [firstTooLong - 1, false],
                [firstTooLong, true],
            ] as const) {
                film = { ...film, title: titles[index] };
                await page.reload();
                const card = await expectLeadStill(page, film.title);
                const label = card.getByText("Next up", { exact: true });
                const panel = ancestor(label);
                const heading = card.getByRole("heading", { name: film.title });
                const facts = card.getByText(baseFacts, { exact: true });
                await expectPanelPadding(
                    panel,
                    width === 390 ? 12 : 16,
                    width === 390 ? 16 : 24,
                );
                await expectTextInsidePadding(label, panel);
                await expectTextInsidePadding(facts, panel);
                const lines = await textLines(heading);
                expect(lines.shown).toEqual([
                    ...(clipped ? [false] : []),
                    ...Array.from({ length: limit }, () => true),
                ]);
                expect(lines.aboveBox).toEqual(
                    lines.shown.map((shown) => !shown),
                );
                if (clipped) expect(lines.overflow).toMatch(/^(hidden|clip)$/);
                await expect(card).toHaveAccessibleName(
                    `Next up ${film.title} ${baseFacts}`,
                );
                await scanPage(page, info);
            }

            if (width === 1280) {
                film = { ...film, release_date: null, runtime: null };
                await page.reload();
                const card = await expectLeadStill(page, film.title);
                const heading = card.getByRole("heading", { name: film.title });
                await expectWholeTitle(heading);
                expect((await textLines(heading)).widths).toHaveLength(
                    limit + 1,
                );
                await expect(card).toHaveAccessibleName(
                    `Next up ${film.title}`,
                );
                await scanPage(page, info);
            }
        });
    });
}
