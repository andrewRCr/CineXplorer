import { setTimeout as delay } from "node:timers/promises";
import type { Page, Route } from "@playwright/test";
import { moviePage } from "./catalogue";
import { expect, test } from "./fixtures";
import { boxOf, scrollExtent } from "./page-geometry";
import { target } from "./target";

test.use({ viewport: { width: 1280, height: 800 } });

async function serveBrowse(
    page: Page,
    respond: (route: Route, cursor: number) => Promise<void>,
) {
    await page.route(
        (url) =>
            url.origin === new URL(target.baseURL).origin &&
            url.pathname === "/api/movies/browse",
        (route) => {
            if (route.request().method() !== "GET") return route.fallback();
            return respond(
                route,
                Number(
                    new URL(route.request().url()).searchParams.get(
                        "tmdb_page_start",
                    ) ?? 1,
                ),
            );
        },
    );
}

function refusePage(route: Route) {
    return route.fulfill({ status: 400, json: { detail: "Page refused" } });
}

async function scrollToBottom(page: Page) {
    await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
    );
}

test("stops automatically requesting a refused page without any input", async ({
    page,
}) => {
    let refused = 0;
    await serveBrowse(page, async (route, cursor) => {
        if (cursor === 1) {
            await route.fulfill({
                json: moviePage(1, 3, 7, 140),
            });
        } else {
            expect(cursor).toBe(7);
            refused += 1;
            await refusePage(route);
        }
    });

    await page.goto("/browse");
    const firstMovie = page.getByRole("article", {
        name: "Movie 1",
        exact: true,
    });
    await expect(firstMovie).toBeVisible();
    await expect(
        page.getByRole("button", { name: "Try again", exact: true }),
    ).toBeVisible();
    await delay(2000);

    expect(refused).toBe(1);
    await expect(firstMovie).toBeVisible();
});

test("keeps a deep scroll position and puts Try again below the loaded films", async ({
    page,
}) => {
    const pageSize = 39;
    let refused = 0;
    let releaseRefusal = () => {};
    const refusalReady = new Promise<void>((resolve) => {
        releaseRefusal = resolve;
    });
    // a request without a cursor starts over; every later one asks for the page the response before it advertised
    let advertised = 1;
    await serveBrowse(page, async (route, cursor) => {
        if (cursor === 1) advertised = 1;
        expect(cursor).toBe(advertised);
        if (cursor < 7) {
            advertised = cursor + 2;
            await route.fulfill({
                json: moviePage(
                    ((cursor - 1) / 2) * pageSize + 1,
                    pageSize,
                    cursor + 2,
                    160,
                ),
            });
        } else {
            refused += 1;
            await refusalReady;
            await refusePage(route);
        }
    });

    try {
        await page.goto("/browse");
        await expect(
            page.getByRole("article", { name: "Movie 1", exact: true }),
        ).toBeVisible();
        for (const _cursor of [3, 5]) {
            const before = await scrollExtent(page);
            await scrollToBottom(page);
            await expect.poll(() => scrollExtent(page)).toBeGreaterThan(before);
        }

        await scrollToBottom(page);
        await expect.poll(() => refused).toBe(1);
        const before = await page.evaluate(() => window.scrollY);
        expect(before).toBeGreaterThan(1600);
        releaseRefusal();

        const retry = page.getByRole("button", {
            name: "Try again",
            exact: true,
        });
        await expect(retry).toBeVisible();
        await expect
            .poll(async () =>
                Math.abs((await page.evaluate(() => window.scrollY)) - before),
            )
            .toBeLessThanOrEqual(2);

        await scrollToBottom(page);
        await expect(retry).toBeInViewport();
        const lastMovie = page.getByRole("article", {
            name: "Movie 117",
            exact: true,
        });
        const lastMovieBox = await boxOf(lastMovie);
        expect((await boxOf(retry)).y).toBeGreaterThan(
            lastMovieBox.y + lastMovieBox.height,
        );
    } finally {
        releaseRefusal();
    }
});
