import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import type { MoviePage } from "./catalogue";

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
