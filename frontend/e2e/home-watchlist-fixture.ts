import type { Locator, Page, TestInfo } from "@playwright/test";
import type { MovieListItem } from "@/types/movie";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect } from "./fixtures";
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

export const id = 2000000020;
export const path = "/home-watchlist-still.svg";
export const overview =
    "A traveler crosses the sea and follows a trail through the mountains. Along the way, strangers share their stories and offer shelter for the night. In the morning the traveler leaves again, hoping to reach the coast before winter.";
export const still =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="gray"/></svg>';
export const baseFacts = "2024 · 120 min";
export const wideContent = 452;

export function watchlistFilm(title: string, nextUp: boolean, tmdbId = id) {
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

export async function supplyWatchlist(
    page: Page,
    films: () => MovieListItem[],
) {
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

export async function serveStill(page: Page) {
    await page.route(`https://image.tmdb.org/t/p/*${path}`, (route) =>
        route.fulfill({ contentType: "image/svg+xml", body: still }),
    );
}

export async function signIn(page: Page, info: TestInfo) {
    await page.goto("/login");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
}

function leadName(title: string) {
    const escapedTitle = title
        .replace(/\s+/g, " ")
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\s)${escapedTitle}(?:\\s|$)`);
}

export function lead(page: Page, title: string) {
    return page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("link", { name: leadName(title) });
}

export async function expectStill(image: Locator, size: "w1280" | "original") {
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
export async function expectStillBehindPanel(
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

export async function textLines(heading: Locator) {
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

export async function expectWholeTitle(heading: Locator) {
    const { shown } = await textLines(heading);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every(Boolean)).toBe(true);
}

export async function referenceLines(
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

export async function expectPanelPadding(
    panel: Locator,
    block: number,
    inline: number,
) {
    await expect(panel).toHaveCSS("padding-top", `${block}px`);
    await expect(panel).toHaveCSS("padding-bottom", `${block}px`);
    await expect(panel).toHaveCSS("padding-left", `${inline}px`);
    await expect(panel).toHaveCSS("padding-right", `${inline}px`);
}

export async function expectTextInsidePadding(text: Locator, panel: Locator) {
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

export async function expectLeadStill(page: Page, title: string) {
    const card = lead(page, title);
    await expectStill(decorativeImages(card), "w1280");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return card;
}

export async function expectedPanelWidth(full: number[], label: Locator) {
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

export async function panelLayout(card: Locator, title: string) {
    const panel = ancestor(card.getByText("Latest addition", { exact: true }));
    const heading = card.getByRole("heading", { name: title });
    return {
        width: (await boxOf(panel)).width,
        lines: await textLines(heading),
    };
}
