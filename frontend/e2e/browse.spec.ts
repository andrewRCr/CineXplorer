import { reuseFilmLists } from "./browse-films";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { moviePage, type MoviePage } from "./catalogue";
import { boxOf, menuOpened } from "./page-geometry";
import { pageRoom } from "./phone-shell";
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
            page.getByRole(name === "Sort by" ? "combobox" : "button", {
                name,
                exact: true,
            }),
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

test.describe("a short touch window", () => {
    test.use({ viewport: { width: 1100, height: 320 }, hasTouch: true });

    test("sort fits the window and its last choice can be reached by touch", async ({
        page,
    }) => {
        await page.goto("/browse?language=fr");
        const sort = page.getByRole("combobox", {
            name: "Sort by",
            exact: true,
        });
        await sort.tap();
        const list = page.getByRole("listbox", { name: "Sort by" });
        await menuOpened(list);
        const options = list.getByRole("option");
        await expect(options).toHaveCount(5);
        expect(
            await options.evaluateAll((rows) =>
                rows.map((row) => row.getBoundingClientRect().height),
            ),
        ).toEqual([48, 48, 48, 48, 48]);

        const alphabetical = list.getByRole("option", { name: "Alphabetical" });
        await expect(alphabetical).not.toBeInViewport({ ratio: 1 });
        await alphabetical.scrollIntoViewIfNeeded();
        await expect(alphabetical).toBeInViewport({ ratio: 1 });
        await alphabetical.tap();
        await expect(sort).toHaveText("Alphabetical");
        await expect(list).toBeHidden();
    });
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
        const { top } = await pageRoom(page);
        const card = await boxOf(first);
        // leave 8px of the first row below where the open bar ends
        const position = Math.round(card.y + card.height - top - 8);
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

test("a corrected Explore address keeps one request and one history entry", async ({
    page,
}) => {
    test.skip(target.name !== "local", "Serves its own browse results");
    const requests: Record<string, string>[] = [];
    await page.route("**/api/movies/browse?*", (route) => {
        requests.push(
            Object.fromEntries(new URL(route.request().url()).searchParams),
        );
        return route.fulfill({ json: moviePage(1, 1, null) });
    });

    await page.goto("/privacy");
    await page.goto(
        "/browse?genres=28junk,27,27&minYear=no&maxYear=1999&minRating=4.35&source=link",
    );
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: "Popular horror films, through 1999",
        }),
    ).toBeVisible();
    await expect(page).toHaveURL(
        "/browse?source=link&genres=27&maxYear=1999&minRating=4.4",
    );
    await expect(
        page.getByRole("article", { name: "Movie 1", exact: true }),
    ).toBeVisible();
    expect(requests).toEqual([
        {
            page: "1",
            genres: "27",
            release_date_lte: "1999-12-31",
            sort_by: "popularity.desc",
            vote_average_gte: "4.4",
        },
    ]);

    await page.goBack();
    await expect(page).toHaveURL("/privacy");
});

for (const colorScheme of ["light", "dark"] as const) {
    test(`loading results stay readable in ${colorScheme} mode`, async ({
        page,
    }, info) => {
        await reuseFilmLists(page);
        await page.emulateMedia({ colorScheme });
        let releaseFilms: (() => void) | undefined;
        const filmsHeld = new Promise<void>((resolve) => {
            releaseFilms = resolve;
        });
        await page.route(
            (url) => url.pathname === "/api/movies/upcoming",
            async (route) => {
                await filmsHeld;
                await route.fallback();
            },
        );
        try {
            await page.goto("/browse/upcoming");
            await expect(page.locator("html")).toHaveClass(
                new RegExp(`\\b${colorScheme}\\b`),
            );
            const loading = page.getByText("Loading results...", {
                exact: true,
            });
            await expect(loading).toBeVisible();
            await scanPage(page, info);
            await expect(loading).toHaveCSS("opacity", "1");
        } finally {
            releaseFilms?.();
        }
    });
}
