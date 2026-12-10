import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { fullMovieDetail, type MoviePage } from "./catalogue";
import { filmStill, serveFilmImages } from "./film-images";
import { test, expect } from "./fixtures";
import { target } from "./target";

test("movie detail returns to the same browse filters", async ({
    page,
}, info) => {
    const response = page.waitForResponse(
        (response) => new URL(response.url()).pathname === "/api/movies/browse",
    );
    await page.goto("/browse?minYear=1980&maxYear=1983");
    const movies: MoviePage = await (await response).json();
    const movie = movies.results?.[0];
    if (!movie) throw new Error("Filtered browse returned no movies");
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    await scanPage(page, info);
    await page
        .getByRole("link", { name: movie.title, exact: true })
        .first()
        .click();
    await expect(
        page.getByRole("heading", { name: movie.title, exact: true }),
    ).toBeVisible();
    await scanPage(page, info);
    await page
        .getByRole("link", { name: "Back to Results", exact: true })
        .click();
    await expect(page).toHaveURL(
        (url) =>
            url.pathname === "/browse" &&
            url.searchParams.get("minYear") === "1980" &&
            url.searchParams.get("maxYear") === "1983",
    );
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
});

const film = fullMovieDetail(1);

async function openFilm(page: Page) {
    if (!film.backdrop_path) throw new Error("The film must have a still");
    await page.goto(`/movie/${film.tmdb_id}`, {
        waitUntil: "domcontentloaded",
    });
    await expect(
        page.getByRole("heading", { level: 1, name: film.title, exact: true }),
    ).toBeVisible();
    return {
        still: filmStill(page, film.backdrop_path),
        poster: page.getByRole("img", {
            name: `Poster for ${film.title}`,
            exact: true,
        }),
        back: page.getByRole("link", { name: "Back to Results", exact: true }),
        banner: page.getByRole("banner"),
    };
}

function bounds(locator: Locator) {
    return locator.evaluate((element) => {
        const { left, right, top, bottom, width, height } =
            element.getBoundingClientRect();
        return { left, right, top, bottom, width, height };
    });
}

function moreOnTmdbLink(page: Page) {
    return page.getByRole("link", {
        name: "More on TMDB, opens TMDB in a new tab",
        exact: true,
    });
}

function filmBarButtons(bar: Locator) {
    return {
        Watched: bar.getByRole("button", { name: "Watched", exact: true }),
        Like: bar.getByRole("button", { name: "Like", exact: true }),
        Watchlist: bar.getByRole("button", { name: "Watchlist", exact: true }),
        "Review or log": bar.getByRole("button", {
            name: "Review or log",
            exact: true,
        }),
    };
}

async function expectTouchTargets(controls: Record<string, Locator>) {
    for (const [name, control] of Object.entries(controls)) {
        const { width, height } = await bounds(control);
        expect.soft(width, `${name} touch width`).toBeGreaterThanOrEqual(48);
        expect.soft(height, `${name} touch height`).toBeGreaterThanOrEqual(48);
    }
}

async function waitForArtwork(page: Page, ...images: Locator[]) {
    await Promise.all(
        images.map((image) =>
            image.evaluate((element: HTMLImageElement) => element.decode()),
        ),
    );
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function loadHeldStill(
    page: Page,
    expectedHeight: (bodyWidth: number) => number,
) {
    const image = await serveFilmImages(page, { still: "hold" });
    const frame = await openFilm(page);
    try {
        await image.requested;
        const { height } = await bounds(frame.still);
        const bodyWidth = await page.evaluate(
            () => document.body.getBoundingClientRect().width,
        );
        const expected = expectedHeight(bodyWidth);
        expect
            .soft(
                Math.abs(height - expected),
                `Held still height was ${height}px, expected ${expected}px`,
            )
            .toBeLessThanOrEqual(1);
    } finally {
        image.release();
    }
    await image.answered;
    await waitForArtwork(page, frame.still, frame.poster);
    return frame;
}

async function expectFullWidthStill(page: Page, still: Locator) {
    const { left, right, width, scrollWidth } = await page.evaluate(() => {
        const { left, right, width } = document.body.getBoundingClientRect();
        return {
            left,
            right,
            width,
            scrollWidth: document.documentElement.scrollWidth,
        };
    });
    const box = await bounds(still);
    expect
        .soft(
            { left: box.left, right: box.right },
            "Still edges match the body's edges",
        )
        .toEqual({ left, right });
    expect
        .soft(scrollWidth, "The page fits its body")
        .toBeLessThanOrEqual(width);
}

async function expectWordmarkAlignment(
    { banner, back, poster }: Awaited<ReturnType<typeof openFilm>>,
    viewportWidth: number,
) {
    const wordmark = banner.getByRole("link", {
        name: "CineXplorer",
        exact: true,
    });
    const { left } = await bounds(wordmark);
    expect
        .soft(
            (await bounds(back)).left,
            `Back link aligns with the wordmark at ${viewportWidth}px`,
        )
        .toBe(left);
    expect
        .soft(
            (await bounds(poster)).left,
            `Poster aligns with the wordmark at ${viewportWidth}px`,
        )
        .toBe(left);
}

test.describe("film artwork", () => {
    test.skip(target.name !== "local", "Uses the local film catalogue");

    test("desktop reserves and grows the still behind the poster", async ({
        page,
    }, info) => {
        await page.emulateMedia({ colorScheme: "dark" });
        const frame = await loadHeldStill(page, () => 300);
        await expectFullWidthStill(page, frame.still);
        await expect(
            page.getByRole("button", { name: "Read more" }),
        ).toHaveCount(0);
        const still = await bounds(frame.still);
        const poster = await bounds(frame.poster);
        expect.soft(still.height, "Still height at 1280px").toBe(300);
        expect.soft(poster.width, "Desktop poster width").toBe(220);
        expect
            .soft(still.bottom - poster.top, "Desktop poster overlap")
            .toBe(132);
        expect
            .soft(
                (await bounds(moreOnTmdbLink(page))).height,
                "Desktop TMDB link height",
            )
            .toBeGreaterThanOrEqual(24);
        const bar = page.getByRole("region", { name: "Your film" });
        for (const [name, button] of Object.entries(filmBarButtons(bar))) {
            expect
                .soft((await bounds(button)).height, `${name} mouse height`)
                .toBe(40);
        }
        await expectWordmarkAlignment(frame, 1280);
        await scanPage(page, info);
        await page
            .getByRole("button", { name: "Toggle color mode", exact: true })
            .click();
        await expect
            .poll(() => page.evaluate(() => localStorage.getItem("theme")))
            .toBe("light");
        await scanPage(page, info);

        for (const [width, height] of [
            [1600, 375],
            [2560, 440],
        ]) {
            await page.setViewportSize({ width, height: 800 });
            await waitForArtwork(page, frame.still, frame.poster);
            expect
                .soft(
                    (await bounds(frame.still)).height,
                    `Still height at ${width}px`,
                )
                .toBe(height);
            if (width === 1600) await expectWordmarkAlignment(frame, width);
        }
    });

    test("desktop starts with the back link after a still fails", async ({
        page,
    }) => {
        const image = await serveFilmImages(page, { still: "fail" });
        const { banner, back, still, poster } = await openFilm(page);
        await image.answered;
        await expect(still).toHaveCount(0);
        await waitForArtwork(page, poster);

        const backBox = await bounds(back);
        expect
            .soft(
                backBox.top - (await bounds(banner)).bottom,
                "Only the page's top padding separates the top bar and back link",
            )
            .toBe(16);
        expect
            .soft(
                (await bounds(poster)).top,
                "The poster starts below the back link",
            )
            .toBeGreaterThanOrEqual(backBox.bottom);
    });

    test.describe("phone", () => {
        test.use({
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
        });

        test("shows the whole still above the back link and poster", async ({
            page,
        }, info) => {
            const { still, poster, back } = await loadHeldStill(
                page,
                (bodyWidth) => (bodyWidth * 9) / 16,
            );
            await expectFullWidthStill(page, still);
            const artwork = await still.evaluate(
                (element: HTMLImageElement) => ({
                    fit: getComputedStyle(element).objectFit,
                    source: element.currentSrc,
                }),
            );
            expect
                .soft(artwork.fit, "Phone still is contained")
                .toBe("contain");
            expect
                .soft(artwork.source, "Phone still uses w1280")
                .toBe(`https://image.tmdb.org/t/p/w1280${film.backdrop_path}`);

            const stillBox = await bounds(still);
            const posterBox = await bounds(poster);
            expect.soft(posterBox.width, "Phone poster width").toBe(92);
            expect
                .soft(posterBox.top, "The phone poster starts below the still")
                .toBeGreaterThanOrEqual(stillBox.bottom);
            expect
                .soft(
                    (await bounds(back)).top,
                    "The phone back link starts below the still",
                )
                .toBeGreaterThanOrEqual(stillBox.bottom);

            const titleBlock = page
                .getByRole("heading", {
                    level: 1,
                    name: film.title,
                    exact: true,
                })
                .locator("..");
            const genres = film.genres ?? [];
            const genreBoxes = await Promise.all(
                genres.map(({ name }, index) =>
                    bounds(
                        titleBlock.getByText(
                            index < genres.length - 1 ? `${name},` : name,
                            { exact: true },
                        ),
                    ),
                ),
            );
            const genreTops = genreBoxes.map(({ top }) => top);
            expect
                .soft(
                    Math.max(...genreTops),
                    "Phone genres wrap to a second line",
                )
                .toBeGreaterThan(Math.min(...genreTops));
            expect
                .soft(
                    Math.max(...genreBoxes.map(({ right }) => right)),
                    "Phone genres fit inside the title block",
                )
                .toBeLessThanOrEqual((await bounds(titleBlock)).right);

            const bar = page.getByRole("region", { name: "Your film" });
            const barButtons = filmBarButtons(bar);
            const rateButton = bar.getByRole("button", {
                name: "Rate",
                exact: true,
            });
            const marks = await Promise.all(
                [barButtons.Watched, barButtons.Like, barButtons.Watchlist].map(
                    bounds,
                ),
            );
            const [rate, review] = await Promise.all([
                bounds(rateButton),
                bounds(barButtons["Review or log"]),
            ]);
            const markTops = marks.map(({ top }) => top);
            expect
                .soft(
                    Math.max(...markTops) - Math.min(...markTops),
                    "The three marks share a row",
                )
                .toBeLessThanOrEqual(1);
            expect
                .soft(rate.top, "Rate and Review or log share a row")
                .toBe(review.top);
            expect
                .soft(
                    Math.min(rate.top, review.top),
                    "The rating and review row starts below the marks",
                )
                .toBeGreaterThan(
                    Math.max(...marks.map(({ bottom }) => bottom)),
                );
            const tagline = page.getByText(film.tagline ?? "", { exact: true });
            expect
                .soft(
                    (await bounds(bar)).bottom,
                    "The bar ends above the tagline",
                )
                .toBeLessThan((await bounds(tagline)).top);

            const overview = page.getByText(film.overview ?? "", {
                exact: true,
            });
            const readMore = page.getByRole("button", { name: "Read more" });
            const showLess = page.getByRole("button", { name: "Show less" });
            await expect(readMore).toBeVisible();
            await expectTouchTargets({
                "Back to Results": back,
                "Read more": readMore,
                "More on TMDB": moreOnTmdbLink(page),
                ...barButtons,
                Rate: rateButton,
            });

            await readMore.click();
            await expect(showLess).toHaveAttribute("aria-expanded", "true");
            await expect
                .poll(
                    () =>
                        overview.evaluate(
                            (text) => text.scrollHeight - text.clientHeight,
                        ),
                    { message: "The open overview shows all its text" },
                )
                .toBe(0);

            await showLess.click();
            await expect(readMore).toBeVisible();
            await expect
                .poll(() =>
                    overview.evaluate((text) => {
                        const lineHeight = parseFloat(
                            getComputedStyle(text).lineHeight,
                        );
                        return Math.abs(
                            text.getBoundingClientRect().height -
                                4 * lineHeight,
                        );
                    }),
                )
                .toBeLessThanOrEqual(1);
            await scanPage(page, info);

            await page.setViewportSize({ width: 800, height: 844 });
            await page.evaluate(() =>
                document.fonts.ready.then(() => undefined),
            );
            await expect(readMore).toHaveCount(0);
        });
    });

    test.describe("wide touch input", () => {
        test.use({ hasTouch: true });

        test("sizes the film controls for touch at 1280px", async ({
            page,
        }) => {
            await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
                route.fulfill({
                    json: { ...film, overview: `${film.overview} `.repeat(3) },
                }),
            );
            await serveFilmImages(page);
            const { back, still, poster } = await openFilm(page);
            await waitForArtwork(page, still, poster);

            const bar = page.getByRole("region", { name: "Your film" });
            await expect(
                bar.getByText("Your rating", { exact: true }),
            ).toBeVisible();
            await expect(
                bar.getByRole("button", { name: "Rate", exact: true }),
            ).toHaveCount(0);
            const readMore = page.getByRole("button", { name: "Read more" });
            await expect(readMore).toBeVisible();
            await expectTouchTargets({
                "Back to Results": back,
                "Read more": readMore,
                "More on TMDB": moreOnTmdbLink(page),
                ...filmBarButtons(bar),
            });
        });
    });
});
