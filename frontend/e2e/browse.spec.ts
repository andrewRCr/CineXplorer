import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { moviePage, type MoviePage } from "./catalogue";
import { boxOf } from "./page-geometry";
import { target } from "./target";

// long enough to wrap Search's heading over several lines at 320px, which puts the grid's first row far down the page
const longQuery =
    "The Lord of the Rings The Fellowship of the Ring Extended Edition Collector Box Set Special Anniversary Cut";

test("browse loads another page as the user scrolls", async ({
    page,
}, info) => {
    const firstResponse = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
            url.pathname === "/api/movies/browse" &&
            !url.searchParams.has("tmdb_page_start")
        );
    });
    const nextResponse = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
            url.pathname === "/api/movies/browse" &&
            url.searchParams.has("tmdb_page_start")
        );
    });
    // scrolling stops once the next page is asked for, so the page doesn't pass where its films land
    let nextRequested = false;
    page.on("request", (request) => {
        const url = new URL(request.url());
        if (
            url.pathname === "/api/movies/browse" &&
            url.searchParams.has("tmdb_page_start")
        )
            nextRequested = true;
    });
    await page.goto("/browse");
    const first: MoviePage = await (await firstResponse).json();
    const initial = first.results ?? [];
    const movie = initial[0];
    if (!movie) throw new Error("Browse returned no movies");
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    await expect(
        page.getByRole("heading", { level: 1, name: "Popular films" }),
    ).toBeVisible();
    const windows = page.getByRole("navigation", { name: "Release windows" });
    await expect(windows.getByRole("link")).toHaveText([
        "All films",
        "In theaters",
        "Coming soon",
    ]);
    await expect(
        windows.getByRole("link", { name: "All films" }),
    ).toHaveAttribute("aria-current", "page");
    for (const name of ["Genre", "Year", "Sort by"]) {
        await expect(
            page.getByRole("combobox", { name, exact: true }),
        ).toBeVisible();
    }
    await scanPage(page, info);
    await expect(
        page.getByRole("link", { name: movie.title, exact: true }).first(),
    ).toBeVisible();
    await expect
        .poll(
            async () => {
                if (nextRequested) return true;
                await page.mouse.wheel(0, 600);
                return nextRequested;
            },
            { timeout: 15000 },
        )
        .toBe(true);
    const next: MoviePage = await (await nextResponse).json();
    const previousTitles = new Set(initial.map((item) => item.title));
    const added = next.results?.find((item) => !previousTitles.has(item.title));
    if (!added)
        throw new Error("The next browse page added no new movie title");
    const card = page
        .getByRole("link", { name: added.title, exact: true })
        .first();
    await expect
        .poll(
            async () => {
                // the grid draws a card only once its row comes near the window
                if (!(await card.count())) {
                    await page.mouse.wheel(0, 400);
                    return false;
                }
                const box = await card.boundingBox();
                const height = await page.evaluate(() => window.innerHeight);
                if (box && box.y >= 0 && box.y < height) return true;
                await page.mouse.wheel(0, box && box.y < 0 ? -400 : 400);
                return false;
            },
            { timeout: 15000 },
        )
        .toBe(true);
    await expect(card).toBeInViewport();
});

test.describe("a phone", () => {
    test.skip(target.name !== "local", "Serves its own search results");
    test.use({
        viewport: { width: 320, height: 800 },
        isMobile: true,
        hasTouch: true,
    });

    test("Search keeps its first row drawn while any of it shows below a tall heading", async ({
        page,
    }, info) => {
        await page.route("**/api/movies/search?*", (route) => {
            const url = new URL(route.request().url());
            if (url.searchParams.has("tmdb_page_start"))
                return route.fallback();
            return route.fulfill({ json: moviePage(1, 18, null) });
        });
        await page.goto(`/search?query=${encodeURIComponent(longQuery)}`);
        await expect(
            page.getByText("18 results", { exact: true }),
        ).toBeVisible();
        const first = page.getByRole("article", {
            name: "Movie 1",
            exact: true,
        });
        await expect(first).toBeVisible();
        await scanPage(page, info);
        const bar = await boxOf(page.getByRole("banner"));
        const card = await boxOf(first);
        // 8px of the first row left showing below the sticky bar
        const position = Math.round(
            card.y + card.height - (bar.y + bar.height) - 8,
        );
        await page.evaluate((y) => window.scrollTo(0, y), position);
        await expect
            .poll(() => page.evaluate(() => window.scrollY))
            .toBe(position);
        // two frames, so the grid has drawn its rows for the new position
        await page.evaluate(
            () =>
                new Promise((resolve) =>
                    requestAnimationFrame(() => requestAnimationFrame(resolve)),
                ),
        );
        await expect(first).toBeInViewport();
    });
});
