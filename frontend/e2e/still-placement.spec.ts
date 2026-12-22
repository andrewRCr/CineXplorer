import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { filmStill } from "./film-images";
import { expect, test } from "./fixtures";
import {
    lead,
    path,
    signIn,
    supplyWatchlist,
    watchlistFilm,
} from "./home-watchlist-fixture";
import { boxOf, centerInWindow, decorativeImages } from "./page-geometry";
import { target } from "./target";

test.skip(target.name !== "local", "Uses a controlled still and aim");

const still = { width: 1280, height: 720 };
// off the middle on both axes, so the crop of a still without an aim would leave the mark several pixels away
const aim = { x: 0.45, y: 0.36, aspect: still.width / still.height };
const mark = 24;
const markedStill = `<svg xmlns="http://www.w3.org/2000/svg" width="${still.width}" height="${still.height}">
    <rect width="100%" height="100%" fill="#808080"/>
    <rect x="${aim.x * still.width - mark / 2}" y="${aim.y * still.height - mark / 2}" width="${mark}" height="${mark}" fill="#ff00ff"/>
</svg>`;

async function serveMarkedStill(page: Page) {
    await page.route(`https://image.tmdb.org/t/p/*${path}`, (route) =>
        route.fulfill({ contentType: "image/svg+xml", body: markedStill }),
    );
}

/**
 * the middle and size of the magenta painted in the window. Gray, black and white hold no magenta, and a pixel the
 * mark covers in part holds that part, so the middle is found to a fraction of a pixel
 */
async function findMark(page: Page) {
    const shot = (await page.screenshot({ scale: "css" })).toString("base64");
    return page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Expected a canvas to read the window");
        context.drawImage(image, 0, 0);
        const { data: pixels } = context.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
        );
        let total = 0;
        let across = 0;
        let down = 0;
        const columns = new Set<number>();
        const rows = new Set<number>();
        for (let index = 0; index < pixels.length; index += 4) {
            const [red, green, blue] = pixels.subarray(index, index + 3);
            const magenta = Math.min(red, blue) - green;
            // the page's own colors hold a little magenta, far less than the mark
            if (magenta < 128) continue;
            const column = (index / 4) % canvas.width;
            const row = Math.floor(index / 4 / canvas.width);
            total += magenta;
            across += magenta * (column + 0.5);
            down += magenta * (row + 0.5);
            columns.add(column);
            rows.add(row);
        }
        return {
            x: across / total,
            y: down / total,
            width: columns.size,
            height: rows.size,
        };
    }, shot);
}

/** where a frame shows the aim: halfway across and a third of the way down, as far as the still can move */
function expectedMark(frame: { width: number; height: number }) {
    const scale = Math.max(
        frame.width / still.width,
        frame.height / still.height,
    );
    const place = (space: number, length: number, at: number, goal: number) => {
        const offset = Math.min(
            0,
            Math.max(space - length, goal - at * length),
        );
        return offset + at * length;
    };
    return {
        x: place(frame.width, still.width * scale, aim.x, frame.width / 2),
        y: place(frame.height, still.height * scale, aim.y, frame.height / 3),
        size: mark * scale,
    };
}

async function expectAimed(page: Page, frame: Locator, image: Locator) {
    // a resize can change the still's source and the frame's height, and both settle a few frames later
    await expect(async () => {
        await image.evaluate((element: HTMLImageElement) => element.decode());
        const box = await boxOf(frame);
        const found = await findMark(page);
        const expected = expectedMark(box);
        const off = (actual: number, wanted: number) =>
            Math.abs(actual - wanted);
        const places = `Mark at ${found.x - box.x}, ${found.y - box.y} of the ${box.width}×${box.height} frame, expected at ${expected.x}, ${expected.y}`;
        expect(off(found.x, box.x + expected.x), places).toBeLessThanOrEqual(1);
        expect(off(found.y, box.y + expected.y), places).toBeLessThanOrEqual(1);
        // the whole mark shows, at the still's own shape, and nothing else is magenta
        expect(off(found.width, expected.size)).toBeLessThanOrEqual(1.5);
        expect(off(found.height, expected.size)).toBeLessThanOrEqual(1.5);
    }).toPass({ timeout: 5000 });
}

for (const { width, resized } of [
    { width: 390, resized: 480 },
    { width: 800, resized: 960 },
    { width: 1280, resized: 1440 },
    { width: 1920, resized: 1600 },
]) {
    test.describe(`the film page at ${width}px`, () => {
        test.use({ viewport: { width, height: 800 } });

        test(`places the still by its aim, and again at ${resized}px`, async ({
            page,
        }, info) => {
            const film = {
                ...fullMovieDetail(1),
                backdrop_path: path,
                backdrop_aim: aim,
            };
            await serveMarkedStill(page);
            await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
                route.fulfill({ json: film }),
            );
            await page.goto(`/movie/${film.tmdb_id}`);
            await expect(
                page.getByRole("heading", {
                    level: 1,
                    name: film.title,
                    exact: true,
                }),
            ).toBeVisible();
            const image = filmStill(page, path);

            await expectAimed(page, image, image);
            await scanPage(page, info);

            await page.setViewportSize({ width: resized, height: 800 });
            await expectAimed(page, image, image);
        });
    });
}

for (const { width, resized } of [
    // the still can move only across at the first width, and only up and down at the second
    { width: 390, resized: 700 },
    { width: 1280, resized: 1100 },
]) {
    test.describe(`Home's large card at ${width}px`, () => {
        test.use({ viewport: { width, height: 800 } });

        test(`places the still by its aim, and again at ${resized}px`, async ({
            page,
        }, info) => {
            const title = "Across the sea";
            await serveMarkedStill(page);
            await supplyWatchlist(page, () => [
                { ...watchlistFilm(title, true), backdrop_aim: aim },
            ]);
            await signIn(page, info);
            const card = lead(page, title);
            const image = decorativeImages(card);
            await expect(card).toBeVisible();

            await centerInWindow(card);
            await expectAimed(page, card, image);
            await scanPage(page, info);

            await page.setViewportSize({ width: resized, height: 800 });
            await centerInWindow(card);
            await expectAimed(page, card, image);
        });
    });
}
