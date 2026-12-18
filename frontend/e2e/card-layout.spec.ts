import { test, expect } from "./fixtures";
import { moviePage } from "./catalogue";
import { scanPage } from "./axe";
import { ancestor, boxOf } from "./page-geometry";
import { target } from "./target";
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
    const catalogue = moviePage(1, 2, null);
    if (!catalogue.results)
        throw new Error("Card catalogue must contain its fixtures");
    const films = catalogue.results.map((film, index) => ({
        ...film,
        title: index === 0 ? "Film without a year" : "Film with a year",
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
            json: nextUp
                ? { ...catalogue, total_results: 0, results: [] }
                : { ...catalogue, results: films },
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
            const score = card.getByText("TMDB Rating: 10.0", { exact: true });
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
    catalogue.results = catalogue.results?.map((film) => ({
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
