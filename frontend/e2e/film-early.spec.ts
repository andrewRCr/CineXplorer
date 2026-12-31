import type { Locator, Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { waitForFilmReady } from "./film-ready";
import { expect, test } from "./fixtures";
import { boxesAtOnce, boxOf, underPointer } from "./page-geometry";
import { readScroll } from "./phone-shell";
import { target } from "./target";

test.skip(
    target.name !== "local",
    "Early film requests use held local responses",
);

type Read = { film: number; early: boolean };
const marked = (film: number): Read => ({ film, early: true });
const ordinary = (film: number): Read => ({ film, early: false });

function poster(page: Page, film: number) {
    return page.getByRole("link", { name: `Movie ${film}`, exact: true });
}

function title(page: Page, film: number) {
    return page.getByRole("tooltip", { name: `Movie ${film}`, exact: true });
}

async function catalogue(page: Page) {
    await serveFilmImages(page);
    await page.route("**/_allauth/browser/v1/auth/session", (route) =>
        route.fulfill({ status: 401, json: { status: 401 } }),
    );
    await page.goto("/browse");
    await expect(poster(page, 1)).toBeVisible({ timeout: 15_000 });
    await expect(poster(page, 1)).toBeInViewport();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function moveOn(page: Page, link: Locator, offset = 0) {
    const { x, y, width, height } = await boxOf(link);
    await page.mouse.move(x + width / 2 + offset - 3, y + height / 2);
    await page.mouse.move(x + width / 2 + offset, y + height / 2);
    expect(await underPointer(link)).toBe(true);
}

async function filmServer(
    page: Page,
    {
        held,
        refusal,
    }: { held?: ReturnType<typeof gate>; refusal?: number } = {},
) {
    const reads: Read[] = [];
    const order: string[] = [];
    await page.route(
        (url) => /^\/api\/movies\/\d+$/.test(url.pathname),
        async (route) => {
            const url = new URL(route.request().url());
            const film = Number(url.pathname.split("/").at(-1));
            const early = url.searchParams.get("early") === "true";
            reads.push({ film, early });
            order.push(early ? "early read" : "page read");
            if (film === 1 && early) {
                await held?.wait;
                if (refusal) {
                    order.push(`answered ${refusal}`);
                    await route.fulfill({
                        status: refusal,
                        json: { detail: "Read refused." },
                    });
                    return;
                }
            }
            // the server puts a film's genres in `genres` in its details, and leaves `genre_ids` empty
            await route.fulfill({
                json: { ...fullMovieDetail(film), genre_ids: [] },
            });
        },
    );
    return { reads, order };
}

test("a rest asks once even if the pointer moves within the poster", async ({
    page,
}, info) => {
    const { reads } = await filmServer(page, { refusal: 429 });
    await catalogue(page);
    const link = poster(page, 1);
    const refused = page.waitForResponse(
        (response) =>
            response.url().includes("/api/movies/1?early=true") &&
            response.status() === 429,
    );
    await moveOn(page, link);
    await refused;
    await moveOn(page, link, 10);
    await expect(title(page, 1)).toBeVisible();
    await scanPage(page, info);
    expect(reads).toEqual([marked(1)]);
});

test("a pointer passing over one poster asks only for the next poster it rests on", async ({
    page,
}, info) => {
    const { reads } = await filmServer(page);
    await catalogue(page);
    const link = poster(page, 1);
    const first = await boxOf(link);
    const crossed = await link.evaluateHandle((element) => {
        let moved = false;
        element.addEventListener("pointermove", () => (moved = true), {
            once: true,
        });
        return () => moved;
    });
    const x = first.x + first.width / 2;
    await page.mouse.move(x, first.y - 2);
    // one intermediate move lands in the poster; the next lands past it
    await page.mouse.move(x, first.y + first.height + 2, { steps: 2 });
    expect(await crossed.evaluate((read) => read())).toBe(true);
    await crossed.dispose();
    await moveOn(page, poster(page, 2));
    await expect.poll(() => reads).toEqual([marked(2)]);
    await expect(title(page, 2)).toBeVisible();
    await scanPage(page, info);
    expect(reads).toEqual([marked(2)]);
});

test("the next resting poster waits for the first early request", async ({
    page,
}, info) => {
    const held = gate();
    const { reads } = await filmServer(page, { held });
    await catalogue(page);
    try {
        await moveOn(page, poster(page, 1));
        await expect.poll(() => reads).toEqual([marked(1)]);
        await moveOn(page, poster(page, 2));
        await expect(title(page, 2)).toBeVisible();
        await scanPage(page, info);
        expect(reads).toEqual([marked(1)]);
    } finally {
        held.release();
    }
    await expect.poll(() => reads).toEqual([marked(1), marked(2)]);
});

test("a film pressed during an early read asks for itself after the early read fails", async ({
    page,
}, info) => {
    const held = gate();
    const { reads, order } = await filmServer(page, { held, refusal: 503 });
    await catalogue(page);
    try {
        const link = poster(page, 1);
        await moveOn(page, link);
        await expect.poll(() => reads).toEqual([marked(1)]);
        await link.click();
        await expect(page).toHaveURL(/\/movie\/1(?:\?|$)/);
        await expect(
            page.getByRole("heading", { name: "Movie 1", level: 1 }),
        ).toBeVisible();
        await expect(
            page.getByText(fullMovieDetail(1).tagline ?? "", { exact: true }),
        ).toBeHidden();
        expect(order).toEqual(["early read"]);
    } finally {
        held.release();
    }

    await waitForFilmReady(page);
    await scanPage(page, info);
    await expect(
        page.getByText("Something went wrong.", { exact: true }),
    ).toBeHidden();
    expect(reads).toEqual([marked(1), ordinary(1)]);
    expect(order).toEqual(["early read", "answered 503", "page read"]);
});

test("a refused early request leaves the catalogue in place and the film still opens", async ({
    page,
}, info) => {
    const { reads } = await filmServer(page, { refusal: 503 });
    await catalogue(page);
    const link = poster(page, 1);
    const parts = [
        page.getByRole("heading", { level: 1 }),
        link,
        poster(page, 2),
    ];
    const before = await boxesAtOnce(page, parts);
    const scroll = await readScroll(page);
    const address = page.url();
    const navigations: string[] = [];
    page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) navigations.push(frame.url());
    });
    const refused = page.waitForResponse(
        (response) =>
            response.url().includes("/api/movies/1?early=true") &&
            response.status() === 503,
    );

    await moveOn(page, link);
    await refused;
    await expect(title(page, 1)).toBeVisible();
    await scanPage(page, info);
    await expect(
        page.getByText("Something went wrong.", { exact: true }),
    ).toBeHidden();
    expect(await boxesAtOnce(page, parts)).toEqual(before);
    expect(await readScroll(page)).toBe(scroll);
    expect(page.url()).toBe(address);
    expect(navigations).toEqual([]);
    expect(reads).toEqual([marked(1)]);

    await link.click();
    await waitForFilmReady(page);
    await scanPage(page, info);
    expect(reads).toEqual([marked(1), ordinary(1)]);
});
