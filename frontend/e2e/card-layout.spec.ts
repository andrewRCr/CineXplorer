import type { Locator, Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { test, expect } from "./fixtures";
import { moviePage } from "./catalogue";
import { scanPage } from "./axe";
import { id, watchlistFilm } from "./home-watchlist-fixture";
import { ancestor, boxOf, iconOf } from "./page-geometry";
import { expectSettledBelowTheBar } from "./settled-focus";
import { target } from "./target";
import { color } from "./tracking-input";
import {
    serveWatchlistCards,
    signInForWatchlist,
    visibleBox,
} from "./watchlist-cards-fixture";

test("signed-in cards fit the year, five stars and 10.0 on one line at supported widths", async ({
    page,
}, info) => {
    test.skip(
        target.name !== "local",
        "Controlled card geometry uses local catalogue fixtures",
    );
    const films = moviePage(1, 2).results.map((film, index) => ({
        ...film,
        title: index === 0 ? "Film without a year" : "Film with a year",
        poster_path: null,
        runtime: 100,
        release_date: index === 0 ? null : "1981-01-01",
        vote_average: 10,
        user_movie_data: {
            tmdb_id: film.tmdb_id,
            user_watched: true,
            user_on_watchlist: true,
            user_liked: false,
            user_next_up: false,
            user_favorite: false,
            user_rating: 10,
            has_entries: true,
            last_logged_on: null,
        },
    }));
    // the watchlist can hold a saved film with no date
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const nextUp =
            new URL(route.request().url()).searchParams.get("next_up") ===
            "true";
        return route.fulfill({
            json: createMockMoviePage(nextUp ? [] : films),
        });
    });
    await signInForWatchlist(page, info);

    const grid = page.getByRole("grid", { name: "Films", exact: true });
    const unknown = grid.getByRole("article", {
        name: "Film without a year",
        exact: true,
    });
    const known = grid.getByRole("article", {
        name: "Film with a year",
        exact: true,
    });
    await expect(unknown).toBeVisible();
    await expect(known).toBeVisible();
    for (const width of [194, 138]) {
        for (const card of [unknown, known])
            await card.evaluate((element, width) => {
                element.style.transition = "none";
                element.style.width = `${width}px`;
            }, width);

        const measurements = [];
        for (const [card, yearLabel, year] of [
            [
                unknown,
                unknown.getByRole("img", { name: "Year unknown", exact: true }),
                "–",
            ],
            [known, known.getByText("1981", { exact: true }), "1981"],
        ] as const) {
            const stars = card.getByRole("img", {
                name: "Rated 5 out of 5 stars",
                exact: true,
            });
            // the score's chip reads its label to assistive technology before the number
            const score = card.getByText("TMDB rating: 10.0", { exact: true });
            const poster = card.getByRole("link");
            await expect(yearLabel).toHaveText(year);
            await expect(
                card.getByRole("img", { name: "Watched", exact: true }),
            ).toHaveCount(0);
            await expect(stars).toHaveCSS("font-size", "12px");
            const [cardBox, posterBox, yearBox, starsBox, scoreBox] =
                await Promise.all(
                    [card, poster, yearLabel, stars, score].map(visibleBox),
                );
            if (!cardBox || !posterBox || !yearBox || !starsBox || !scoreBox)
                throw new Error(
                    "Card, poster, year, rating and score must have layout boxes",
                );
            expect(cardBox.width).toBe(width);
            expect(posterBox.height).toBe(width * 1.5);
            expect(cardBox.height).toBe(width * 1.5 + 28);

            const lineTop = posterBox.y + posterBox.height + 8;
            for (const box of [yearBox, starsBox, scoreBox]) {
                expect(box.y).toBeGreaterThanOrEqual(lineTop);
                expect(box.y + box.height).toBeLessThanOrEqual(lineTop + 20);
                expect(box.x).toBeGreaterThanOrEqual(cardBox.x);
                expect(box.x + box.width).toBeLessThanOrEqual(
                    cardBox.x + cardBox.width,
                );
            }

            const yearRight = yearBox.x + yearBox.width;
            expect(yearRight).toBeLessThanOrEqual(starsBox.x);
            expect(starsBox.x + starsBox.width).toBeLessThanOrEqual(scoreBox.x);
            expect(
                Math.abs(
                    starsBox.x +
                        starsBox.width / 2 -
                        (yearRight + scoreBox.x) / 2,
                ),
            ).toBeLessThanOrEqual(1);
            measurements.push({
                yearHeight: yearBox.height,
                ratingOffset: starsBox.y - cardBox.y,
            });
        }
        const [unknownLayout, knownLayout] = measurements;
        if (!unknownLayout || !knownLayout)
            throw new Error("Both card layouts must be measured");
        expect(unknownLayout.yearHeight).toBe(knownLayout.yearHeight);
        expect(unknownLayout.ratingOffset).toBeCloseTo(
            knownLayout.ratingOffset,
            1,
        );
    }
    await scanPage(page, info);
});

test("shows an inset poster outline on hover and zooms only when motion is allowed", async ({
    page,
}) => {
    test.skip(
        target.name !== "local",
        "Controlled poster geometry uses local catalogue fixtures",
    );
    const catalogue = moviePage(1, 1, null);
    catalogue.results = catalogue.results.map((film) => ({
        ...film,
        poster_path: "/layout-poster.svg",
    }));
    await page.route("**/api/movies/browse?*", (route) =>
        route.fulfill({ json: catalogue }),
    );
    await page.route(
        "https://image.tmdb.org/t/p/w342/layout-poster.svg",
        (route) =>
            route.fulfill({
                contentType: "image/svg+xml",
                body: '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="342" height="513" fill="gray"/></svg>',
            }),
    );

    for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await test.step(reducedMotion, async () => {
            await page.emulateMedia({ reducedMotion });
            await page.mouse.move(0, 0);
            await page.goto("/browse");
            const card = page.getByRole("article", {
                name: "Movie 1",
                exact: true,
            });
            const poster = card.getByRole("img", {
                name: "Movie 1",
                exact: true,
            });
            await expect(poster).toBeVisible();
            await poster.evaluate((img: HTMLImageElement) => img.decode());

            const artwork = ancestor(poster);
            const frame = ancestor(poster, 2);
            const measure = async () => {
                const details = await frame.evaluate((frame) => {
                    const { x, y, width, height } =
                        frame.getBoundingClientRect();
                    const frameStyle = getComputedStyle(frame);
                    const reference = document.createElement("span");
                    reference.style.color = "var(--chakra-colors-tertiary)";
                    reference.style.boxShadow =
                        "inset 0 0 0 2px var(--chakra-colors-tertiary)";
                    frame.after(reference);
                    const { color: tertiary, boxShadow: insetShadow } =
                        getComputedStyle(reference);
                    reference.remove();

                    const outlined = ["::before", "::after"].some((pseudo) => {
                        const style = getComputedStyle(frame, pseudo);
                        const inset = [
                            style.top,
                            style.right,
                            style.bottom,
                            style.left,
                        ].every((side) => side === "0px");
                        const border =
                            style.borderWidth === "2px" &&
                            style.borderStyle === "solid" &&
                            style.borderColor === tertiary;
                        const outline =
                            style.outlineWidth === "2px" &&
                            style.outlineStyle === "solid" &&
                            style.outlineColor === tertiary &&
                            style.outlineOffset === "-2px";
                        return (
                            style.content !== "none" &&
                            style.content !== "normal" &&
                            style.display !== "none" &&
                            style.visibility === "visible" &&
                            Number(style.opacity) > 0 &&
                            style.position === "absolute" &&
                            inset &&
                            (border ||
                                outline ||
                                style.boxShadow === insetShadow)
                        );
                    });

                    return {
                        frame: { x, y, width, height },
                        radius: frameStyle.borderRadius,
                        overflow: frameStyle.overflow,
                        outlined,
                    };
                });
                const artworkBox = await boxOf(artwork);
                return {
                    ...details,
                    scaleX: artworkBox.width / details.frame.width,
                    scaleY: artworkBox.height / details.frame.height,
                };
            };

            const before = await measure();
            expect(before.frame.height).toBeCloseTo(
                before.frame.width * 1.5,
                2,
            );
            expect(before.radius).toBe("8px");
            expect(before.overflow).toMatch(/^(hidden|clip)$/);
            expect(before.scaleX).toBeCloseTo(1, 3);
            expect(before.scaleY).toBeCloseTo(1, 3);
            expect(before.outlined).toBe(false);

            // hover the metadata line to exercise the card's group hover
            await card.getByText("1981", { exact: true }).hover();
            await expect
                .poll(async () => (await measure()).outlined)
                .toBe(true);
            await artwork.evaluate(async (element) => {
                // an outline can appear before a transform transition has finished
                await Promise.allSettled(
                    element
                        .getAnimations()
                        .map((animation) => animation.finished),
                );
            });
            const after = await measure();
            const scale = reducedMotion === "reduce" ? 1 : 1.05;
            expect(after.scaleX).toBeCloseTo(scale, 3);
            expect(after.scaleY).toBeCloseTo(scale, 3);
            expect(after.frame).toEqual(before.frame);
            await expect(card).toHaveCSS(
                "background-color",
                "rgba(0, 0, 0, 0)",
            );
            await expect(card).toHaveCSS("box-shadow", "none");
        });
    }
});

test("keeps hovered and focused Watchlist card targets separate at 138px", async ({
    page,
}, info) => {
    test.skip(
        target.name !== "local",
        "Controlled card geometry uses local catalogue fixtures",
    );
    await serveWatchlistCards(page);
    await signInForWatchlist(page, info);

    for (const [title, action] of [
        ["Pool film", "Add Pool film to Next Up"],
        ["Next Up film", "Move Next Up film out of Next Up"],
    ]) {
        const card = page.getByRole("article", { name: title, exact: true });
        await expect(card).toBeVisible();
        await card.evaluate((element) => {
            element.style.transition = "none";
            element.style.width = "138px";
        });
        const place = card.getByRole("button", {
            name: `Place of ${title} in Next Up: 1`,
            exact: true,
        });
        const poster = card.getByRole("link", { name: title, exact: true });
        const hasPlace = title === "Next Up film";
        await expect(place).toHaveCount(hasPlace ? 1 : 0);
        const listAction = card.getByRole("button", {
            name: action,
            exact: true,
        });
        const bar = card.getByRole("group", {
            name: `Your actions for ${title}`,
        });
        const marks = ["Watched", "Like", "Watchlist", "Review or log"].map(
            (name) => card.getByRole("button", { name, exact: true }),
        );
        for (const interaction of ["hover", "focus"]) {
            await test.step(`${title} on ${interaction}`, async () => {
                if (interaction === "hover") {
                    await card.hover();
                } else {
                    await page.mouse.move(0, 0);
                    await poster.focus();
                    await page.keyboard.press("Tab");
                    if (hasPlace) {
                        await expect(place).toBeFocused();
                        await expect(bar).toHaveCSS("opacity", "0");
                        await expect(listAction).toHaveCSS("opacity", "0");
                        await page.keyboard.press("Tab");
                    }
                    await expect(listAction).toBeFocused();
                }
                const frame = await visibleBox(poster);
                expect(frame.width).toBe(138);
                const corner = await visibleBox(listAction);
                expect(corner.width).toBe(28);
                expect(corner.height).toBe(28);
                expect(corner.y - frame.y).toBeCloseTo(6);
                expect(
                    frame.x + frame.width - corner.x - corner.width,
                ).toBeCloseTo(6);
                const surface = await bar.evaluate(
                    (element) => getComputedStyle(element).backgroundColor,
                );
                await expect(listAction).toHaveCSS("background-color", surface);
                const barBox = await visibleBox(bar);
                const badge = hasPlace ? await visibleBox(place) : null;
                if (badge) {
                    expect(badge.height).toBe(24);
                    expect(badge.x - frame.x).toBeCloseTo(6);
                    expect(badge.y - frame.y).toBeCloseTo(6);
                }
                const markBoxes = await Promise.all(marks.map(visibleBox));
                for (const box of markBoxes) {
                    expect(box.x).toBeGreaterThanOrEqual(barBox.x);
                    expect(box.y).toBeGreaterThanOrEqual(barBox.y);
                    expect(box.x + box.width).toBeLessThanOrEqual(
                        barBox.x + barBox.width,
                    );
                    expect(box.y + box.height).toBeLessThanOrEqual(
                        barBox.y + barBox.height,
                    );
                }
                const boxes = [
                    corner,
                    ...(badge ? [badge] : []),
                    ...markBoxes,
                    barBox,
                ];
                for (const [index, box] of boxes.entries()) {
                    expect(box.width).toBeGreaterThanOrEqual(24);
                    expect(box.height).toBeGreaterThanOrEqual(24);
                    expect(box.x).toBeGreaterThanOrEqual(frame.x);
                    expect(box.y).toBeGreaterThanOrEqual(frame.y);
                    expect(box.x + box.width).toBeLessThanOrEqual(
                        frame.x + frame.width,
                    );
                    expect(box.y + box.height).toBeLessThanOrEqual(
                        frame.y + frame.height,
                    );
                    for (const other of boxes.slice(index + 1)) {
                        if (other === barBox && markBoxes.includes(box))
                            continue;
                        const overlapX =
                            Math.min(box.x + box.width, other.x + other.width) -
                            Math.max(box.x, other.x);
                        const overlapY =
                            Math.min(
                                box.y + box.height,
                                other.y + other.height,
                            ) - Math.max(box.y, other.y);
                        expect(
                            Math.min(overlapX, overlapY),
                        ).toBeLessThanOrEqual(0);
                    }
                }
            });
        }
    }
    await scanPage(page, info);
});

test.describe("Watchlist cards by keyboard and mouse", () => {
    test.skip(target.name !== "local", "Uses a controlled Watchlist");

    /** serves twelve films in Next Up, kept in the order each move leaves them, over a pool of twelve more */
    async function serveOrderedWatchlist(page: Page) {
        const ranked = Array.from({ length: 12 }, (_, index) =>
            watchlistFilm(`Card ${index + 1}`, true, id + index),
        );
        const pool = Array.from({ length: 12 }, (_, index) =>
            watchlistFilm(`Pool ${index + 1}`, false, id + 100 + index),
        );
        await page.route("**/api/user-movie-data/movies?*", (route) => {
            const query = new URL(route.request().url()).searchParams;
            return route.fulfill({
                json: createMockMoviePage(
                    query.get("next_up") === "true" ? ranked : pool,
                ),
            });
        });
        await page.route("**/api/user-movie-data/*/place", (route) => {
            // the app always sends the place as a number
            const { position } = route.request().postDataJSON() as {
                position: number;
            };
            const tmdbId = Number(
                new URL(route.request().url()).pathname.split("/").at(-2),
            );
            const from = ranked.findIndex((film) => film.tmdb_id === tmdbId);
            if (from < 0) {
                return route.fulfill({
                    status: 409,
                    json: { detail: "This film is not in Next Up." },
                });
            }
            const [film] = ranked.splice(from, 1);
            ranked.splice(position - 1, 0, film);
            return route.fulfill({ json: film.user_movie_data });
        });
    }
    const nextUp = (page: Page) =>
        page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("list");
    const cardOf = (scope: Page | Locator, title: string) =>
        scope.getByRole("article", { name: title, exact: true });
    const placeBadge = (page: Page, title: string) =>
        cardOf(nextUp(page), title).getByRole("button", {
            name: new RegExp(`^Place of ${title} in Next Up: `),
        });

    test("shows each control Tab reaches clear of the header on cards it half covers", async ({
        page,
        browserName,
    }, info) => {
        // short enough for the page to scroll either list's cards up behind the header
        const height = 500;
        await page.setViewportSize({ width: 1280, height });
        await serveOrderedWatchlist(page);
        await signInForWatchlist(page, info);
        for (const { scope, from, to, controls } of [
            {
                scope: nextUp(page),
                from: "Card 1",
                to: "Card 2",
                controls: [/^Place of Card 2/, /^Move Card 2 out of/],
            },
            {
                scope: page.getByRole("grid", { name: "Films", exact: true }),
                from: "Pool 1",
                to: "Pool 2",
                controls: [/^Add Pool 2 to Next Up/],
            },
        ]) {
            const card = cardOf(scope, to);
            await expect(card).toBeVisible();
            await page.keyboard.press("Tab");
            await cardOf(scope, from)
                .getByRole("button", { name: "Review or log", exact: true })
                .focus();
            const link = card.getByRole("link", { name: to, exact: true });
            for (const control of [
                link,
                ...controls.map((name) => card.getByRole("button", { name })),
            ]) {
                // each stop starts with the card's top behind the header
                await page.evaluate(
                    (by) => window.scrollBy(0, by),
                    (await boxOf(card)).y - 5,
                );
                // within the pixel that scrolling rounds to
                expect(Math.abs((await boxOf(card)).y - 5)).toBeLessThan(1);
                await page.keyboard.press("Tab");
                await expect(control).toBeFocused();
                // Firefox leaves a focused poster where it is while much of it shows
                if (browserName === "firefox" && control === link) continue;
                await expectSettledBelowTheBar(
                    page,
                    control,
                    height,
                    "the focused control and its ring show whole, below the bar",
                );
            }
        }
        await scanPage(page, info);
    });

    test("rings a focused place badge on the page's color, whatever its poster shows", async ({
        page,
    }, info) => {
        await serveOrderedWatchlist(page);
        await signInForWatchlist(page, info);
        const badge = placeBadge(page, "Card 1");
        await expect(badge).toBeVisible();
        await page.keyboard.press("Tab");
        await badge.focus();
        await expect(badge).toHaveCSS("outline-style", "solid");
        const background = await badge.evaluate((element) => {
            const reference = document.createElement("span");
            reference.style.color = "var(--chakra-colors-background)";
            element.after(reference);
            const { color } = getComputedStyle(reference);
            reference.remove();
            return color;
        });
        // the halo reaches as far as the ring, 2px wide and 2px out
        await expect(badge).toHaveCSS("outline-width", "2px");
        await expect(badge).toHaveCSS("outline-offset", "2px");
        await expect(badge).toHaveCSS(
            "box-shadow",
            `${background} 0px 0px 0px 4px`,
        );
    });

    for (const { edited, place, moved } of [
        { edited: "Card 1", place: "10", moved: "1" },
        { edited: "Card 6", place: "1", moved: "3" },
    ])
        test(`opens the badge a mouse presses to end an edit that moves ${edited} to ${place}`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width: 1800, height: 800 });
            await serveOrderedWatchlist(page);
            await signInForWatchlist(page, info);
            await placeBadge(page, edited).click();
            await page.keyboard.type(place);
            const pressed = await boxOf(placeBadge(page, "Card 2"));
            await page.mouse.move(pressed.x + 12, pressed.y + 12);
            await page.mouse.down();
            const field = cardOf(nextUp(page), "Card 2").getByRole("textbox", {
                name: "Place of Card 2 in Next Up",
                exact: true,
            });
            await expect(field).toHaveValue(moved);
            await page.mouse.up();
            await expect(field).toBeFocused();
            await expect(field).toHaveJSProperty("selectionStart", 0);
            await expect(field).toHaveJSProperty("selectionEnd", 1);
            await page.keyboard.type("5");
            await page.keyboard.press("Enter");
            await expect(placeBadge(page, "Card 2")).toHaveAccessibleName(
                "Place of Card 2 in Next Up: 5",
            );
            await expect(placeBadge(page, "Card 2")).toBeFocused();
        });
});

test("shows a card's marks that are on in gold, under the pointer too", async ({
    page,
}, info) => {
    test.skip(
        target.name !== "local",
        "Controlled card geometry uses local catalogue fixtures",
    );
    // the film is on the watchlist and logged, so its Watched can't be turned off, and it isn't liked
    await serveWatchlistCards(page, undefined, true);
    await signInForWatchlist(page, info);
    const card = page.getByRole("article", { name: "Pool film", exact: true });
    const poster = card.getByRole("img", { name: "Pool film", exact: true });
    // on the card, clear of its controls
    const restPointer = () => poster.hover({ position: { x: 8, y: 60 } });
    await restPointer();
    const bar = card.getByRole("group", {
        name: "Your actions for Pool film",
        exact: true,
    });
    await expect(bar).toBeVisible();
    await scanPage(page, info);

    const clear = "rgba(0, 0, 0, 0)";
    for (const { name, rest, hovered } of [
        { name: "Watched", rest: "imdb-gold", hovered: "imdb-gold" },
        { name: "Like", rest: "foreground", hovered: "tertiary" },
        { name: "Watchlist", rest: "imdb-gold", hovered: "imdb-gold" },
        { name: "Review or log", rest: "foreground", hovered: "tertiary" },
    ])
        await test.step(name, async () => {
            await restPointer();
            const button = bar.getByRole("button", { name, exact: true });
            const icon = iconOf(button);
            await expect
                .soft(icon)
                .toHaveCSS("color", await color(button, rest));
            await expect.soft(button).toHaveCSS("background-color", clear);
            await button.hover();
            // the color fades, so wait until it has before reading what it settles on
            await button.evaluate((element) =>
                Promise.allSettled(
                    element
                        .getAnimations({ subtree: true })
                        .map(({ finished }) => finished),
                ),
            );
            await expect
                .soft(icon, "under the pointer")
                .toHaveCSS("color", await color(button, hovered));
            await expect
                .soft(button, "under the pointer")
                .toHaveCSS("background-color", clear);
        });
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`holds the poster box until its image loads with motion ${reducedMotion}`, async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled poster loading uses local catalogue fixtures",
        );
        const imageResponse = gate();
        await page.emulateMedia({ reducedMotion });
        await page.route("**/api/movies/browse?*", (route) =>
            route.fulfill({ json: moviePage(1, 1) }),
        );
        await page.route(
            "https://image.tmdb.org/t/p/w342/poster-1.jpg",
            async (route) => {
                await imageResponse.wait;
                await route.fulfill({
                    contentType: "image/svg+xml",
                    body: '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="342" height="513" fill="gray"/></svg>',
                });
            },
        );
        await page.goto("/browse", { waitUntil: "domcontentloaded" });
        const poster = page
            .getByRole("article", { name: "Movie 1", exact: true })
            .getByRole("img", { name: "Movie 1", exact: true });
        try {
            await expect(poster).toHaveCSS("opacity", "0");
            const box = ancestor(poster);
            await expect(box).toHaveCSS(
                "background-color",
                await color(box, "layer-02"),
            );
            const before = await boxOf(box);
            const atLoad = await poster.evaluateHandle((image) => ({
                fades: new Promise((resolve) => {
                    image.addEventListener(
                        "load",
                        () =>
                            resolve(
                                image
                                    .getAnimations()
                                    .flatMap(({ effect }) =>
                                        effect instanceof KeyframeEffect
                                            ? [effect.getTiming()]
                                            : [],
                                    ),
                            ),
                        { once: true },
                    );
                }),
            }));
            imageResponse.release();

            expect(await atLoad.evaluate(({ fades }) => fades)).toEqual(
                reducedMotion === "reduce"
                    ? []
                    : [
                          expect.objectContaining({
                              duration: 400,
                              easing: "ease-out",
                          }),
                      ],
            );
            await expect(poster).toHaveCSS("opacity", "1");
            expect(await boxOf(box)).toEqual(before);
            expect(
                await poster.evaluate((image) => image.getAnimations().length),
            ).toBe(0);
        } finally {
            imageResponse.release();
        }
        await scanPage(page, info);
    });
}
