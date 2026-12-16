import type { Locator, Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { moviePage } from "./catalogue";
import { scanPage } from "./axe";
import { submitLogin } from "./login";
import {
    ancestor,
    boxOf,
    compositeOpacity,
    letters,
    overlaps,
    paintedBoxes,
    placeholderText,
    textLines,
} from "./page-geometry";
import { target } from "./target";

// on touch, Firefox draws its own handles under a focused field's selected text, and they take the taps meant for the
// field; these checks measure the page's own targets, so the handles stay off
test.use({
    launchOptions: {
        firefoxUserPrefs: {
            "layout.accessiblecaret.enabled": false,
            "layout.accessiblecaret.enabled_on_touch": false,
        },
    },
});

async function signInForWatchlist(page: Page, info: TestInfo) {
    await page.goto("/login?next=%2Fwatchlist");
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
    await expect(
        page.getByRole("heading", { name: "Watchlist", level: 1 }),
    ).toBeVisible();
}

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

// titles as long as a stored one can be, 255 characters, or wide enough to fill the placeholder sooner
const longestTitle =
    "The Lighthouse at the Edge of the Northern Sea and the Letters Its Keeper Wrote to the People Who Had Left the Island Before the First Winter Storm, and the Ships That Never Came Back for Them Through the Long Dark Months of Ice and Wind After the Beacons";
const placeholderTitles = [
    longestTitle,
    "Whispering Winds, Winding Waterways, Wandering Wraiths and the Wilderness Beyond the Mountains Where the Watchmen Waited Through Winter for the Wayward Wanderers Returning With Their Wounded and Weary Warriors Before the Wicked Winter Storm Swallowed Them",
    `When the Wind Blows: ${"WATER, WILDFIRE AND THE WARRIORS OF THE WINDWARD WILDERNESS WHERE THE WILD WINTER WINDS WANDER".repeat(3).slice(0, 234)}`,
    "Whispering Whirlwinds Wuthering Wilderness: Wandering Watchmen, Whispering Waterfalls, Weathering Winter, Remembering Whirlpools",
    "WmWmWmWmWm ".repeat(24).slice(0, 255),
    "東京の謎を追いかけ、忘れ去られた伝説の秘密を解き明かす旅に出た若者たちの物語。"
        .repeat(7)
        .slice(0, 255),
];

// the title fits by measuring, so it stays whole at the browser's usual default text and at twice that
for (const defaultText of [16, 32]) {
    test(`prints each title whole on a 138px card's placeholder with ${defaultText}px default text`, async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled titles use local catalogue fixtures",
        );
        await page.addInitScript((size) => {
            document.addEventListener(
                "DOMContentLoaded",
                () => {
                    document.documentElement.style.fontSize = `${size}px`;
                },
                { once: true },
            );
        }, defaultText);
        const catalogue = moviePage(1, placeholderTitles.length, null);
        if (!catalogue.results)
            throw new Error("Card catalogue must contain its fixtures");
        catalogue.results = catalogue.results.map((film, index) => ({
            ...film,
            title: placeholderTitles[index] ?? film.title,
        }));
        await page.route("**/api/movies/browse**", (route) =>
            route.fulfill({ json: catalogue }),
        );
        await page.goto("/browse");
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        const overflowing = [];
        for (const title of placeholderTitles) {
            const card = page.getByRole("article", {
                name: title,
                exact: true,
            });
            await expect(card).toBeVisible();
            await card.evaluate((element) => {
                element.style.transition = "none";
                element.style.width = "138px";
            });
            const placeholder = card.getByRole("img", {
                name: title,
                exact: true,
            });
            await expect(placeholder).toHaveText(title);
            const [frame, lines] = await Promise.all([
                boxOf(placeholder),
                textLines(placeholderText(placeholder)),
            ]);
            expect(frame.width).toBe(138);
            expect(lines.length).toBeGreaterThan(0);
            for (const line of lines) {
                const margins = {
                    top: line.top - frame.y,
                    bottom: frame.y + frame.height - line.bottom,
                    left: line.left - frame.x,
                    right: frame.x + frame.width - line.right,
                };
                if (Math.min(...Object.values(margins)) <= 0)
                    overflowing.push({ title: title.slice(0, 24), ...margins });
            }
        }
        expect(overflowing).toEqual([]);
        await scanPage(page, info);
    });
}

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

async function visibleBox(control: Locator) {
    await expect(control).toBeVisible();
    await expect.poll(() => compositeOpacity(control)).toBeGreaterThan(0);
    return boxOf(control);
}

async function tapTargetEdges(page: Page, control: Locator) {
    await control.scrollIntoViewIfNeeded();
    const box = await visibleBox(control);
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
    for (const [dx, dy] of [
        [-22, 0],
        [22, 0],
        [0, -22],
        [0, 22],
    ] as const) {
        await control.evaluate((element) => {
            element.removeAttribute("data-touch-hit");
            // record the actual click target without changing the card for the next tap
            window.addEventListener(
                "click",
                (event) => {
                    element.setAttribute(
                        "data-touch-hit",
                        String(
                            event.isTrusted &&
                                event.composedPath().includes(element),
                        ),
                    );
                    event.preventDefault();
                    event.stopImmediatePropagation();
                },
                { capture: true, once: true },
            );
        });
        await page.touchscreen.tap(
            box.x + box.width / 2 + dx,
            box.y + box.height / 2 + dy,
        );
        await expect(control).toHaveAttribute("data-touch-hit", "true");
    }
}

async function serveWatchlistCards(
    page: Page,
    [poolTitle, nextUpTitle] = ["Pool film", "Next Up film"],
    poolHasEntries = false,
) {
    const catalogue = moviePage(1, 2, null);
    if (!catalogue.results) throw new Error("Watchlist fixtures are missing");
    const films = catalogue.results.map((film, index) => ({
        ...film,
        title: index === 0 ? poolTitle : nextUpTitle,
        user_movie_data: {
            tmdb_id: film.tmdb_id,
            user_on_watchlist: true,
            user_next_up: index === 1,
            user_watched: index === 0 && poolHasEntries,
            user_liked: false,
            user_favorite: false,
            user_rating: null,
            has_entries: index === 0 && poolHasEntries,
            last_logged_on: null,
        },
    }));
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const nextUp =
            new URL(route.request().url()).searchParams.get("next_up") ===
            "true";
        return route.fulfill({
            json: {
                ...catalogue,
                total_results: 1,
                results: films.filter(
                    (film) => film.user_movie_data.user_next_up === nextUp,
                ),
            },
        });
    });
}

test.describe("touch targets", () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 900 } });

    test("answers edge taps on the card menu button and each menu item", async ({
        page,
        browserName,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        // the menu cancels each pointerdown and opens on the click that follows, which iOS Safari fires
        test.skip(
            browserName === "webkit",
            "Playwright's WebKit fires no click after a tap whose pointerdown was cancelled",
        );
        await serveWatchlistCards(page, undefined, true);
        await signInForWatchlist(page, info);
        const trigger = page.getByRole("button", {
            name: "Actions for Pool film",
            exact: true,
        });
        await tapTargetEdges(page, trigger);
        await trigger.tap();
        const menu = page.getByRole("menu");
        await expect(menu).toBeVisible();
        await scanPage(page, info);
        for (const [role, name] of [
            ["menuitemcheckbox", "Watched"],
            ["menuitemcheckbox", "Like"],
            ["menuitemcheckbox", "Watchlist"],
            ["menuitem", "Review or log"],
            ["menuitem", "Add to Next Up"],
        ] as const) {
            await test.step(name, () =>
                tapTargetEdges(
                    page,
                    menu.getByRole(role, { name, exact: true }),
                ),
            );
        }
        const watched = menu.getByRole("menuitemcheckbox", {
            name: "Watched",
            exact: true,
            checked: true,
        });
        await expect(watched).toHaveAttribute("aria-disabled", "true");
        const explanation =
            "Watched stays on while this film has your rating or any entries.";
        await expect(menu.getByText(explanation, { exact: true })).toBeHidden();
        await watched.tap({ force: true });
        await expect(
            menu.getByText(explanation, { exact: true }),
        ).toBeVisible();
        await expect(watched).toHaveAccessibleDescription(explanation);
        await scanPage(page, info);
    });

    test("fits the long-title touch menu and its action row on a 320px phone", async ({
        page,
        browserName,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        test.skip(
            browserName === "webkit",
            "Playwright's WebKit fires no click after a tap whose pointerdown was cancelled",
        );
        await page.setViewportSize({ width: 320, height: 900 });
        await serveWatchlistCards(page, [longestTitle, "Next Up film"]);
        await signInForWatchlist(page, info);
        await page
            .getByRole("button", {
                name: `Actions for ${longestTitle}`,
                exact: true,
            })
            .tap();
        const menu = page.getByRole("menu");
        await expect(
            menu.getByText(longestTitle, { exact: true }),
        ).toBeVisible();
        await expect(menu).toBeInViewport({ ratio: 1 });
        await scanPage(page, info);

        const row = menu.getByRole("group");
        const rowBox = await boxOf(row);
        const marks = ["Watched", "Like", "Watchlist"].map((name) =>
            row.getByRole("menuitemcheckbox", { name, exact: true }),
        );
        const log = row.getByRole("menuitem", {
            name: "Review or log",
            exact: true,
        });
        for (const item of [...marks, log]) {
            const box = await boxOf(item);
            expect(box.width).toBeGreaterThanOrEqual(48);
            expect(box.height).toBeGreaterThanOrEqual(48);
            expect(box.y + box.height / 2).toBeCloseTo(
                rowBox.y + rowBox.height / 2,
            );
            await expect(item).toBeInViewport({ ratio: 1 });
        }
    });

    test("answers edge taps on the place badge and field and focuses within one tap", async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        await serveWatchlistCards(page);
        await signInForWatchlist(page, info);
        const card = page.getByRole("article", {
            name: "Next Up film",
            exact: true,
        });
        const badge = card.getByRole("button", {
            name: "Place of Next Up film in Next Up: 1",
            exact: true,
        });
        const field = card.getByRole("textbox", {
            name: "Place of Next Up film in Next Up",
            exact: true,
        });
        const poster = card.getByRole("link", {
            name: "Next Up film",
            exact: true,
        });
        await badge.scrollIntoViewIfNeeded();
        const posterBox = await visibleBox(poster);
        const badgeBox = await visibleBox(badge);
        expect(badgeBox.x - posterBox.x).toBeCloseTo(6);
        expect(badgeBox.y - posterBox.y).toBeCloseTo(6);
        await tapTargetEdges(page, badge);

        await badge.evaluate(() => {
            window.addEventListener(
                "click",
                () => {
                    const input = document.activeElement;
                    if (input instanceof HTMLInputElement) {
                        input.setAttribute(
                            "data-selection-on-tap",
                            `${input.selectionStart},${input.selectionEnd}`,
                        );
                    }
                },
                { once: true },
            );
        });
        await badge.tap();
        await expect(field).toBeFocused();
        await expect(field).toHaveAttribute("data-selection-on-tap", "0,1");
        const fieldBox = await visibleBox(field);
        expect(fieldBox.x).toBeCloseTo(badgeBox.x);
        expect(fieldBox.y).toBeCloseTo(badgeBox.y);
        await tapTargetEdges(page, field);
        await expect(page).toHaveURL(/\/watchlist$/);
    });

    test("keeps a long placeholder title clear of the card's corner controls", async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        // as long as a stored title can be, so each fills its placeholder up to the corners
        const poolTitle = placeholderTitles[1];
        const nextUpTitle = `Next Up ${poolTitle.slice(0, 247)}`;
        await serveWatchlistCards(page, [poolTitle, nextUpTitle]);
        await signInForWatchlist(page, info);
        for (const title of [poolTitle, nextUpTitle]) {
            const card = page.getByRole("article", {
                name: title,
                exact: true,
            });
            await card.scrollIntoViewIfNeeded();
            const placeholder = card.getByRole("img", {
                name: title,
                exact: true,
            });
            await expect(placeholder).toHaveText(title);
            const drawnLetters = await letters(placeholderText(placeholder));
            const menuButton = card.getByRole("button", {
                name: `Actions for ${title}`,
                exact: true,
            });
            const controls = [menuButton];
            if (title === nextUpTitle)
                controls.push(
                    card.getByRole("button", {
                        name: `Place of ${title} in Next Up: 1`,
                        exact: true,
                    }),
                );
            for (const control of controls) {
                const painted = await paintedBoxes(control);
                expect(painted.length).toBeGreaterThan(0);
                expect(
                    drawnLetters.filter((letter) =>
                        painted.some((box) => overlaps(box, letter)),
                    ),
                ).toEqual([]);
            }
        }
    });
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
