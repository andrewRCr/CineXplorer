import { waitForFilmReady } from "./film-ready";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import {
    deepRestorePageSize,
    useDeepRestoreCatalogue,
    useRestoreCatalogue,
} from "./catalogue";
import { scrollExtent } from "./page-geometry";
import { target } from "./target";
import type { Page } from "@playwright/test";

/** waits out the app's 200 ms scroll-save debounce, so the position is saved before leaving the collection */
async function expectSavedPosition(page: Page, position: number) {
    await expect
        .poll(() =>
            page.evaluate((expected) => {
                for (let index = 0; index < sessionStorage.length; index++) {
                    const key = sessionStorage.key(index);
                    if (key?.startsWith("scroll-")) {
                        const saved: { position?: number } = JSON.parse(
                            sessionStorage.getItem(key) ?? "{}",
                        );
                        if (saved.position === expected) return true;
                    }
                }
                return false;
            }, position),
        )
        .toBe(true);
}

/** opens a fully visible card, so opening it doesn't move the saved position */
async function openVisibleCard(page: Page) {
    const posters = page
        .getByRole("article", { name: /^Movie \d+$/, exact: true })
        .getByRole("link", { name: /^Movie \d+$/, exact: true });
    let opened = false;
    for (let index = 0; index < (await posters.count()); index++) {
        const poster = posters.nth(index);
        const box = await poster.boundingBox();
        if (box && box.y > 100 && box.y + box.height < 800) {
            await poster.click();
            opened = true;
            break;
        }
    }
    expect(
        opened,
        "A fully visible movie card can be opened without moving the saved position",
    ).toBe(true);
    const heading = page.getByRole("heading", {
        name: /^Movie \d+$/,
        exact: true,
    });
    await expect(heading).toBeVisible();
    await waitForFilmReady(page);
    return heading.innerText();
}

/** reloads the film's page, so the results start over from their first page, then goes back to them */
async function reloadAndReturn(page: Page) {
    await page.reload();
    await expect(
        page.getByRole("heading", { name: /^Movie \d+$/, exact: true }),
    ).toBeVisible();
    await waitForFilmReady(page);
    await page
        .getByRole("link", { name: "Back to Results", exact: true })
        .click();
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
}

async function expectScrolledTo(page: Page, position: number) {
    await expect
        .poll(async () =>
            Math.abs((await page.evaluate(() => window.scrollY)) - position),
        )
        .toBeLessThanOrEqual(20);
}

async function drawnRows(page: Page) {
    const cards = page.getByRole("article", {
        name: /^Movie \d+$/,
        exact: true,
    });
    await expect(cards.first()).toBeVisible();
    const [rows, scrollLimit] = await Promise.all([
        cards.evaluateAll((elements) => {
            const boxes = elements.map((element) =>
                element.getBoundingClientRect(),
            );
            const first = boxes[0];
            const nextRow = first && boxes.find((box) => box.top > first.top);
            if (!first || !nextRow)
                throw new Error("Expected two drawn rows of films");
            return {
                top: first.top + window.scrollY,
                pitch: nextRow.top - first.top,
                columns: boxes.filter((box) => box.top === first.top).length,
            };
        }),
        scrollExtent(page),
    ]);
    return { ...rows, scrollLimit };
}

async function scrollAndSave(page: Page, position: number) {
    await page.evaluate((y) => window.scrollTo(0, y), position);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(position);
    await expectSavedPosition(page, position);
}

test("Back to Results restores the position after reloading detail", async ({
    page,
}, info) => {
    let releaseResults: () => void = () => {};
    const ready = new Promise<void>((resolve) => {
        releaseResults = resolve;
    });
    await useRestoreCatalogue(page, target.baseURL, ready);
    let loadingLimit: number;
    try {
        await page.goto("/browse");
        await expect(
            page.getByRole("article", {
                name: "Loading film title",
                exact: true,
                includeHidden: true,
            }),
        ).toHaveCount(20);
        loadingLimit = Math.max(0, await scrollExtent(page));
    } finally {
        releaseResults();
    }

    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    await scanPage(page, info);
    const { top, pitch, scrollLimit } = await drawnRows(page);
    const nextRowTop =
        top + (Math.floor((loadingLimit - top) / pitch) + 1) * pitch;
    const position = Math.min(Math.ceil(nextRowTop), scrollLimit);
    expect(position).toBeGreaterThan(loadingLimit);
    await scrollAndSave(page, position);
    await openVisibleCard(page);
    await scanPage(page, info);
    await reloadAndReturn(page);
    await expectScrolledTo(page, position);
});

test("Back to Results returns past the first page after reloading detail", async ({
    page,
}, info) => {
    await useDeepRestoreCatalogue(page, target.baseURL);
    await page.goto("/browse");
    await expect(page.getByText("120 results")).toBeVisible();
    const { top, pitch, columns } = await drawnRows(page);
    const firstResponseRows = Math.ceil(deepRestorePageSize / columns);
    const position = Math.ceil(top + (firstResponseRows + 3) * pitch);

    // load more rows by scrolling to the end, leaving room below the saved position
    await expect
        .poll(
            async () => {
                const end = await scrollExtent(page);
                await page.evaluate((y) => window.scrollTo(0, y), end);
                return scrollExtent(page);
            },
            { timeout: 15_000 },
        )
        .toBeGreaterThan(position + 2 * pitch);
    await scanPage(page, info);
    await scrollAndSave(page, position);
    const title = await openVisibleCard(page);
    await scanPage(page, info);
    // after the reload only the first page loads; the return follows the later pages in
    await reloadAndReturn(page);
    await expectScrolledTo(page, position);
    await expect(
        page.getByRole("article", { name: title, exact: true }),
    ).toBeInViewport();
});
