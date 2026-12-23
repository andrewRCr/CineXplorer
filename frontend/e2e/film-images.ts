import type { Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";

const imageBase = "https://image.tmdb.org/t/p/";

function standIn(width: number, height: number) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#333"/></svg>`;
}

const images = {
    w1280: standIn(1280, 720),
    original: standIn(1920, 1080),
    w342: standIn(342, 513),
    w500: standIn(500, 750),
    w185: standIn(185, 277.5),
    h632: standIn(421, 632),
};

/** intercept stills, posters and portraits with decodable stand-ins */
export async function serveFilmImages(
    page: Page,
    { still = "load" }: { still?: "load" | "hold" | "fail" } = {},
) {
    const held = gate();
    const requested = gate();
    const answered = gate();
    for (const [size, body] of Object.entries(images)) {
        await page.route(`${imageBase}${size}/**`, async (route) => {
            const isStill = size === "w1280" || size === "original";
            if (isStill) {
                requested.release();
                if (still === "hold") await held.wait;
            }
            await route.fulfill(
                isStill && still === "fail"
                    ? { status: 404 }
                    : { contentType: "image/svg+xml", body },
            );
            if (isStill) answered.release();
        });
    }
    return {
        requested: requested.wait,
        answered: answered.wait,
        release: held.release,
    };
}

/** the decorative still has no accessible name or image role */
export function filmStill(page: Page, path: string) {
    return page.locator(`picture img[src$="${path}"]`);
}
