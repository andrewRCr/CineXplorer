import type { Page } from "@playwright/test";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { expect, test } from "./fixtures";
import { target } from "./target";

// headless Chromium hides scrollbars; these pages must fit the window beside one
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const widths = async (page: Page) => {
    const footer = page.getByRole("contentinfo");
    const [body, bounds] = await Promise.all([
        page.evaluate(() => {
            const root = document.documentElement;
            return {
                scrolls: root.scrollHeight > root.clientHeight,
                scrollbar: window.innerWidth - root.clientWidth,
                overflow: root.scrollWidth - root.clientWidth,
            };
        }),
        footer.boundingBox(),
    ]);
    if (!bounds) throw new Error("The footer must have a box");
    return { ...body, footerRight: bounds.x + bounds.width };
};

for (const width of [800, 1280]) {
    test(`pages fit beside the scrollbar and share an edge at ${width}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 800 });

        await page.goto("/privacy");
        await expect(
            page.getByRole("heading", { level: 1, name: "Privacy Policy" }),
        ).toBeVisible();
        const long = await widths(page);
        expect(long.scrolls).toBe(true);
        expect(long.scrollbar).toBeGreaterThan(0);
        expect(long.overflow).toBe(0);
        expect(long.footerRight).toBe(width - long.scrollbar);

        await page.goto("/no-such-page");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const short = await widths(page);
        expect(short.scrolls).toBe(false);
        expect(short.footerRight).toBe(long.footerRight);
    });
}

test("film cast scrolls without a scrollbar", async ({ page }) => {
    test.skip(target.name !== "local", "Uses the local film catalogue");
    const film = fullMovieDetail(1);
    await page.setViewportSize({ width: 1280, height: 800 });
    await serveFilmImages(page);
    await page.goto(`/movie/${film.tmdb_id}`);
    await expect(
        page.getByRole("heading", { level: 1, name: film.title, exact: true }),
    ).toBeVisible();

    const cast = page.getByRole("region", { name: "Cast", exact: true });
    const list = cast.getByRole("list");
    const { scrollWidth, clientWidth, offsetHeight, clientHeight } =
        await list.evaluate((element: HTMLUListElement) => ({
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            offsetHeight: element.offsetHeight,
            clientHeight: element.clientHeight,
        }));
    expect(scrollWidth).toBeGreaterThan(clientWidth);
    expect(offsetHeight).toBe(clientHeight);
});
