import type { Locator, Page, TestInfo } from "@playwright/test";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { movieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import {
    film as filmId,
    openFilmControls,
    openLoggedFilm,
    openRatedFilm,
    signInAt,
} from "./film-log-fixture";
import { expect } from "./fixtures";
import {
    ancestor,
    boxOf,
    dragHandle,
    drawnStar,
    hiddenSideways,
    menuOpened,
    paintsAt,
    textLines,
} from "./page-geometry";
import { atTextSizes } from "./text-size";
import { signInForWatchlist, watchlistCard } from "./watchlist-cards-fixture";

type Point = { x: number; y: number };

// a browser rounds a press to whole pixels, so a press this far inside an edge is surely on that side of it
const inside = 1.5;

async function centerOf(element: Locator): Promise<Point> {
    const { x, y, width, height } = await boxOf(element);
    return { x: x + width / 2, y: y + height / 2 };
}

/** checks that a press just inside each side of an area around the control's center lands on the control */
async function expectPressArea(
    control: Locator,
    name: string,
    { across, down }: { across: number; down: number },
) {
    const { x, y } = await centerOf(control);
    const right = across / 2 - inside;
    const below = down / 2 - inside;
    for (const [side, point] of Object.entries({
        left: { x: x - right, y },
        right: { x: x + right, y },
        above: { x, y: y - below },
        below: { x, y: y + below },
    }))
        expect
            .soft(await paintsAt(control, point), `${name}: pressed ${side}`)
            .toBe(true);
}

async function dragByFinger(page: Page, from: Point, to: Point) {
    const session = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: Point) =>
        session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: at ? [at] : [],
        });
    const steps = 8;
    await touch("touchStart", from);
    for (let step = 1; step <= steps; step++)
        await touch("touchMove", {
            x: from.x + ((to.x - from.x) * step) / steps,
            y: from.y + ((to.y - from.y) * step) / steps,
        });
    await touch("touchEnd");
    await session.detach();
}

/** serves a ranked Next Up, and keeps each move */
async function serveNextUp(page: Page) {
    const films = ["Heat", "Ran", "Alien"].map((title, index) =>
        watchlistCard(title, index + 1, true),
    );
    const moves: { title: string; position: number }[] = [];
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const { searchParams } = new URL(route.request().url());
        return route.fulfill({
            json: createMockMoviePage(
                searchParams.get("sort") === "place" ? films : [],
            ),
        });
    });
    await page.route("**/api/user-movie-data/*/place", (route) => {
        const id = Number(
            new URL(route.request().url()).pathname.split("/").at(-2),
        );
        const { position } = route.request().postDataJSON() as {
            position: number;
        };
        const from = films.findIndex((film) => film.tmdb_id === id);
        const [film] = films.splice(from, 1);
        films.splice(position - 1, 0, film);
        moves.push({ title: film.title, position });
        return route.fulfill({ json: film.user_movie_data });
    });
    return { films, moves };
}

for (const { size, test: sized } of atTextSizes(12, 16)) {
    // a touch screen's pointer can't hover, at any width
    const test = sized.extend({ hasTouch: true });

    test(`a finger beside Arrange's remove button or drag handle still reaches it at ${size}px default text`, async ({
        page,
    }, info) => {
        const { films, moves } = await serveNextUp(page);
        await signInForWatchlist(page, info);
        await page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("button", { name: "Arrange", exact: true })
            .tap();
        const rows = page
            .getByRole("dialog", { name: "Arrange Next Up", exact: true })
            .getByRole("listitem");

        for (const width of [390, 320, 1600])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expect(rows).toHaveCount(films.length);
                // the scan waits until the dialog has finished opening
                await scanPage(page, info);

                const [film] = films;
                const remove = rows.first().getByRole("button", {
                    name: `Move ${film.title} out of Next Up`,
                    exact: true,
                });
                const handle = dragHandle(rows.first());
                const area = { across: 40, down: 48 };
                await expectPressArea(remove, "remove", area);
                await expectPressArea(handle, "handle", area);

                const from = await centerOf(remove);
                const to = await centerOf(handle);
                expect
                    .soft(to.x - from.x, "between the centers")
                    .toBeGreaterThanOrEqual(39.9);
                const halfway = (from.x + to.x) / 2;
                expect
                    .soft(
                        await paintsAt(remove, {
                            ...from,
                            x: halfway - inside,
                        }),
                        "nearer the remove button",
                    )
                    .toBe(true);
                expect
                    .soft(
                        await paintsAt(handle, { ...to, x: halfway + inside }),
                        "nearer the handle",
                    )
                    .toBe(true);

                // a drag from the corner of the handle's area, outside what is drawn of it
                const grip = { x: to.x + 20 - inside, y: to.y + 24 - inside };
                const stride =
                    (await boxOf(rows.nth(1))).y -
                    (await boxOf(rows.first())).y;
                await dragByFinger(page, grip, { ...grip, y: grip.y + stride });
                await expect.soft
                    .poll(() => moves.at(-1), "the dragged film")
                    .toEqual({ title: film.title, position: 2 });
                await expect(
                    rows.first().getByRole("textbox", {
                        name: `Place of ${films[0].title} in Next Up`,
                        exact: true,
                    }),
                ).toHaveValue("1");
            });
    });

    test(`a finger just under "Forgot password?" follows it, and one above it reaches the field at ${size}px default text`, async ({
        page,
    }, info) => {
        for (const width of [390, 320, 1600])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await page.goto("/login");
                const link = page.getByRole("link", {
                    name: "Forgot password?",
                    exact: true,
                });
                const password = page.getByLabel("Password", { exact: true });
                await expect(link).toBeVisible();
                await scanPage(page, info);

                const { x, y } = await centerOf(link);
                const field = await boxOf(password);
                const foot = field.y + field.height;
                expect
                    .soft(
                        await paintsAt(password, { x, y: foot - inside }),
                        "the field's foot",
                    )
                    .toBe(true);
                // Chromium gives a tap nearer the foot than this to whichever control it judges closest
                await page.touchscreen.tap(x, foot - 5);
                await expect.soft(password).toBeFocused();

                await page.touchscreen.tap(x, y + 24 - inside);
                await expect.soft(page).toHaveURL(/\/forgot-password$/);
            });
    });

    test(`the log dialog's stars, checkboxes and switch take a finger on a narrow phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 844 });
        await openLoggedFilm(page);
        await page
            .getByRole("button", { name: "Edit entry 1, May 4, 2024" })
            .tap();
        const log = page.getByRole("dialog", { name: "Edit entry" });
        const review = log.getByRole("textbox", { name: "Review" });
        await expect(review).toBeEnabled();
        await scanPage(page, info);

        const clear = log.getByRole("button", { name: "Clear", exact: true });
        const { y, height } = await boxOf(clear);
        const stars = await log.getByRole("radio").all();
        expect(stars).toHaveLength(5);
        const places = [];
        for (const [index, star] of stars.entries()) {
            const name = `star ${index + 1}`;
            const drawn = await boxOf(drawnStar(star));
            expect.soft(drawn.width, `${name}: width`).toBe(40);
            expect.soft(drawn.height, `${name}: height`).toBe(40);
            const place = await boxOf(star);
            places.push(place);
            expect
                .soft(place.y, `${name}: under Clear`)
                .toBeGreaterThanOrEqual(y + height);
            await expectPressArea(star, name, { across: 48, down: 48 });

            const middle = await centerOf(star);
            for (const [x, value] of [
                [middle.x - 12, index + 0.5],
                [middle.x + 12, index + 1],
            ]) {
                await page.touchscreen.tap(x, middle.y);
                await expect
                    .soft(log.getByRole("radio", { checked: true }))
                    .toHaveAccessibleName(
                        `${value} ${value === 1 ? "star" : "stars"}`,
                    );
            }
        }
        expect
            .soft(places[4].x + places[4].width - places[0].x, "the five stars")
            .toBeCloseTo(240, 0);
        expect.soft((await boxOf(review)).width, "the form").toBe(256);

        const centers = [];
        for (const [role, name] of [
            ["switch", "Watched on"],
            ["checkbox", "Rewatch"],
            ["checkbox", "Liked"],
        ] as const) {
            const label = ancestor(log.getByText(name, { exact: true }));
            const { x, width } = await boxOf(label);
            const middle = (await centerOf(label)).y;
            centers.push(middle);
            for (const across of [
                x + inside,
                x + width / 2,
                x + width - inside,
            ])
                for (const down of [inside - 18, 18 - inside])
                    expect
                        .soft(
                            await paintsAt(label, {
                                x: across,
                                y: middle + down,
                            }),
                            `${name}: pressed at ${across - x}, ${down}`,
                        )
                        .toBe(true);

            const control = log.getByRole(role, { name, exact: true });
            const checked = await control.isChecked();
            await page.touchscreen.tap(x + width / 2, middle + 18 - inside);
            await expect.soft(control).toBeChecked({ checked: !checked });
            // turning the date off takes its row away, and Rewatch with it
            if (role === "switch") await control.press("Space");
        }
        for (const [index, center] of centers.slice(1).entries())
            expect
                .soft(center - centers[index], "between the centers")
                .toBeGreaterThanOrEqual(36);
    });
}

for (const { size, test } of atTextSizes(16)) {
    test(`a mouse gets the larger press only where the top bar is narrow at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.goto("/login");
        const link = page.getByRole("link", {
            name: "Forgot password?",
            exact: true,
        });
        for (const [width, larger] of [
            [1024, false],
            [1023, true],
        ] as const) {
            await page.setViewportSize({ width, height: 844 });
            await expect(link).toBeVisible();
            expect(
                await page.evaluate(() => matchMedia("(hover: hover)").matches),
            ).toBe(true);
            await scanPage(page, info);
            const { x, y } = await centerOf(link);
            expect
                .soft(
                    await paintsAt(link, { x, y: y + 24 - inside }),
                    `under the link at ${width}px`,
                )
                .toBe(larger);
        }
    });
}

for (const { size, test: sized } of atTextSizes(12, 16)) {
    const test = sized.extend({ hasTouch: true });

    test(`the film pop-up's stars are smaller than the place each is pressed in at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openRatedFilm(page);
        const popUp = await openFilmControls(page, "pop-up");
        await scanPage(page, info);
        for (const width of [390, 320])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                const stars = await popUp.getByRole("radio").all();
                expect(stars).toHaveLength(5);
                for (const [index, star] of stars.entries()) {
                    const name = `star ${index + 1}`;
                    await expect(async () => {
                        const place = await centerOf(star);
                        const drawn = await boxOf(drawnStar(star));
                        expect(drawn.width, `${name}: width`).toBe(40);
                        expect(drawn.height, `${name}: height`).toBe(40);
                        expect(
                            drawn.x + drawn.width / 2,
                            `${name}: in the middle of its place`,
                        ).toBeCloseTo(place.x, 0);
                    }).toPass();
                    await expectPressArea(star, name, { across: 48, down: 48 });
                }
            });
    });
}

for (const { size, test: sized } of atTextSizes(12, 16)) {
    const test = sized.extend({ hasTouch: true });

    test(`both halves of each star in the film's panel take a finger on a wide window at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1600, height: 900 });
        await openRatedFilm(page);
        const panel = await openFilmControls(page, "panel");
        await scanPage(page, info);
        const stars = await panel.getByRole("radio").all();
        expect(stars).toHaveLength(5);
        const { x: middle } = await centerOf(panel);
        expect
            .soft((await centerOf(stars[2])).x, "the row's middle")
            .toBeCloseTo(middle, 0);
        for (const [index, star] of stars.entries()) {
            const name = `star ${index + 1}`;
            const place = await boxOf(star);
            expect.soft(place.width, `${name}: across`).toBe(40);
            expect.soft(place.height, `${name}: down`).toBe(48);
            const drawn = await boxOf(drawnStar(star));
            expect.soft(drawn.width, `${name}: drawn width`).toBe(32);
            expect.soft(drawn.height, `${name}: drawn height`).toBe(32);
            await expectPressArea(star, name, { across: 40, down: 48 });

            const { x, y } = await centerOf(star);
            for (const [offset, value] of [
                [inside - 20, index + 0.5],
                [20 - inside, index + 1],
            ]) {
                await page.touchscreen.tap(x + offset, y);
                await expect
                    .soft(panel.getByRole("radio", { checked: true }))
                    .toHaveAccessibleName(
                        `${value} ${value === 1 ? "star" : "stars"}`,
                    );
            }
        }
    });
}

for (const { size, test } of atTextSizes(12, 16)) {
    test(`"Clear rating" stays inside the film pop-up on a narrow window at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 844 });
        await openRatedFilm(page);
        const popUp = await openFilmControls(page, "pop-up");
        const stars = popUp.getByRole("radiogroup", {
            name: "Your rating",
            exact: true,
        });
        // the scan waits until the pop-up has finished opening
        await scanPage(page, info);
        await stars.hover();
        const clear = popUp.getByRole("button", {
            name: "Clear rating",
            exact: true,
        });
        await expect(clear).toHaveCSS("opacity", "1");

        const edges = await boxOf(popUp);
        const row = await boxOf(stars);
        const area = await boxOf(clear);
        expect
            .soft(area.x, "beside the stars")
            .toBeGreaterThanOrEqual(row.x + row.width);
        const room = edges.x + edges.width - area.x;
        expect
            .soft(area.width, "as wide as a touch target, or up to the edge")
            .toBeCloseTo(Math.min(48, room), 0);
        expect.soft(area.width, "inside the edge").toBeLessThanOrEqual(room);
        expect.soft(area.height).toBeGreaterThanOrEqual(48);
        expect
            .soft(await hiddenSideways(popUp), "what would scroll sideways")
            .toBe(0);

        await clear.click();
        await expect(popUp.getByRole("radio", { checked: true })).toHaveCount(
            0,
        );
        await expect(clear).toHaveCount(0);
    });
}

for (const { size, test: sized } of atTextSizes(12, 16)) {
    const test = sized.extend({ hasTouch: true });

    test(`"Sign out" is 48px tall for a finger at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.route("**/api/user-movie-data/movies?*", (route) =>
            route.fulfill({ json: createMockMoviePage([]) }),
        );
        await signInAt(page, "/watchlist");
        // the shell is drawn anew after a sign-in
        await expect(
            page.getByRole("link", { name: "Explore films", exact: true }),
        ).toBeVisible();
        const menu = page.getByRole("menu");
        for (const width of [390, 320])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await page
                    .getByRole("banner")
                    .getByRole("button", {
                        name: "browser-viewer",
                        exact: true,
                    })
                    .tap();
                await menuOpened(menu);
                await scanPage(page, info);

                const signOut = menu.getByRole("menuitem", {
                    name: "Sign out",
                    exact: true,
                });
                expect
                    .soft((await boxOf(signOut)).height, "Sign out's height")
                    .toBeCloseTo(48, 1);
                await expectPressArea(signOut, "Sign out", {
                    across: 48,
                    down: 48,
                });

                await page.keyboard.press("Escape");
                await expect(menu).toBeHidden();
            });
    });
}

for (const { size, test: sized } of atTextSizes(12, 24)) {
    const test = sized.extend({ hasTouch: true });

    /** checks a control's size at a phone's widths, once the page is drawn, and that a press on its edges reaches it */
    async function expect48pxOnPhones(
        page: Page,
        info: TestInfo,
        control: Locator,
        name: string,
    ) {
        for (const width of [390, 320])
            await test.step(`${name}, ${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expect(control).toBeVisible();
                await scanPage(page, info);
                const box = await boxOf(control);
                expect.soft(box.width, `${name}: across`).toBeCloseTo(48, 1);
                expect.soft(box.height, `${name}: down`).toBeCloseTo(48, 1);
                await expectPressArea(control, name, { across: 48, down: 48 });
            });
    }

    test(`the round back arrow is 48px each way for a finger at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveFilmImages(page);
        for (const path of ["/movie/1", "/person/1"]) {
            await page.goto(path);
            const back = page.getByRole("link", {
                name: "Back to Results",
                exact: true,
            });
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            await expect48pxOnPhones(page, info, back, `back on ${path}`);
        }
    });

    test(`a ranked card's place number is 48px each way for a finger at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveNextUp(page);
        await signInForWatchlist(page, info);
        const number = page.getByRole("button", {
            name: "Place of Heat in Next Up: 1",
            exact: true,
        });
        await expect48pxOnPhones(page, info, number, "place number");
    });

    // the button stands at the window's edge, where a desktop window keeps a strip for its scrollbar and a phone doesn't
    const onPhone = test.extend({ isMobile: true });

    onPhone(
        `the film pop-up's close button takes a finger level with the title at ${size}px default text`,
        async ({ page }, info) => {
            await page.setViewportSize({ width: 390, height: 844 });
            await openRatedFilm(page);
            const popUp = await openFilmControls(page, "pop-up");
            const close = popUp.getByRole("button", {
                name: "Close",
                exact: true,
            });
            for (const width of [390, 320])
                await test.step(`${width}px wide`, async () => {
                    await page.setViewportSize({ width, height: 844 });
                    // the scan waits until the pop-up has finished opening
                    await scanPage(page, info);
                    await expectPressArea(close, "close", {
                        across: 48,
                        down: 48,
                    });
                    const [line] = await textLines(
                        popUp.getByText(movieDetail(filmId).title, {
                            exact: true,
                        }),
                    );
                    const middle = (line.top + line.bottom) / 2;
                    expect
                        .soft(
                            Math.abs((await centerOf(close)).y - middle),
                            "from the title's middle",
                        )
                        .toBeLessThanOrEqual(1);
                    const button = await boxOf(close);
                    expect
                        .soft(button.y, "inside the pop-up")
                        .toBeGreaterThanOrEqual((await boxOf(popUp)).y);
                    expect
                        .soft(line.right, "the title ends before it")
                        .toBeLessThanOrEqual(button.x);
                });
        },
    );
}

// the forms, the dialogs, the 404 and forbidden pages and the notices

for (const { size, test: sized } of atTextSizes(12, 16)) {
    // a dialog's corner on a narrow phone lies in the strip a desktop window keeps for its scrollbar
    const test = sized.extend({ hasTouch: true, isMobile: true });

    const button = (scope: Page | Locator, name: string) =>
        scope.getByRole("button", { name, exact: true });

    /**
     * checks at a phone's widths that each control takes a press 48px each way, that none takes one on the text given,
     * and that the dialog given has nothing to scroll sideways
     */
    async function expect48pxPresses(
        page: Page,
        controls: Record<string, Locator>,
        { text, dialog }: { text?: Locator; dialog?: Locator } = {},
    ) {
        for (const width of [390, 320])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                for (const [name, control] of Object.entries(controls)) {
                    await expect(control).toBeVisible();
                    await control.evaluate((element) =>
                        element.scrollIntoView({
                            block: "center",
                            behavior: "instant",
                        }),
                    );
                    // a list or a notice is placed again a moment after the window changes
                    await expect(async () => {
                        const before = await boxOf(control);
                        await page.evaluate(
                            () =>
                                new Promise((resolve) =>
                                    requestAnimationFrame(() =>
                                        requestAnimationFrame(resolve),
                                    ),
                                ),
                        );
                        expect(await boxOf(control)).toEqual(before);
                    }).toPass();
                    await expectPressArea(control, `${name} at ${width}px`, {
                        across: 48,
                        down: 48,
                    });
                    if (!text) continue;
                    const words = await boxOf(text);
                    const right = words.x + words.width;
                    const foot = words.y + words.height;
                    for (const x of [
                        words.x + 2,
                        words.x / 2 + right / 2,
                        right - 2,
                    ])
                        for (const y of [words.y + 1, foot - 1])
                            expect
                                .soft(
                                    await paintsAt(control, { x, y }),
                                    `${name} at ${width}px: over the text at ${x}, ${y}`,
                                )
                                .toBe(false);
                }
                // a corner's area may pass the dialog's own edge, but gives the box around it nothing to scroll to
                if (dialog)
                    expect
                        .soft(
                            await hiddenSideways(ancestor(dialog)),
                            "to scroll to sideways",
                        )
                        .toBe(0);
            });
    }

    test(`the forms' and the error pages' controls take a finger at ${size}px default text`, async ({
        page,
    }, info) => {
        const main = page.getByRole("main");
        for (const [path, names] of [
            ["/login", ["Sign in", "Google", "GitHub"]],
            ["/register", ["Create account"]],
            ["/forgot-password", ["Send reset link"]],
            ["/no-such-page", ["Go to Home", "Go back"]],
            ["/forbidden", ["Go to Home", "Sign in"]],
        ] as const)
            await test.step(path, async () => {
                await page.goto(path);
                const controls: Record<string, Locator> = Object.fromEntries(
                    names.map((name) => [name, button(main, name)]),
                );
                if (path === "/login")
                    controls["Remember me"] = ancestor(
                        main.getByText("Remember me", { exact: true }),
                    );
                await expect(button(main, names[0])).toBeVisible();
                await scanPage(page, info);
                await expect48pxPresses(page, controls);
            });
    });

    test(`an alert's buttons take a finger and leave its message alone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.route("**/api/token/", (route) =>
            route.fulfill({
                status: 403,
                json: {
                    error: "Please verify your email address before logging in.",
                    email: "v***@example.com",
                    resend_token: "a".repeat(64),
                },
            }),
        );
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/login");
        const main = page.getByRole("main");
        await main
            .getByLabel("Username or email address", { exact: true })
            .fill("visitor");
        await main
            .getByLabel("Password", { exact: true })
            .fill("Not-a-real-password!");
        await button(main, "Sign in").tap();
        const resend = button(main, "Resend verification");
        await expect(resend).toBeVisible();
        await scanPage(page, info);
        await expect48pxPresses(
            page,
            { Dismiss: button(main, "Dismiss"), Resend: resend },
            { text: main.getByText(/^We've sent a verification link/) },
        );
    });

    test(`the email and password dialogs' buttons take a finger at ${size}px default text`, async ({
        page,
    }, info) => {
        const dialog = page.getByRole("dialog");
        await page.route("**/api/verify-email/", (route) =>
            route.fulfill({
                status: 400,
                json: { error: "This verification link is invalid." },
            }),
        );
        await page.route(
            "**/_allauth/browser/v1/auth/password/reset",
            (route) => route.fulfill({ status: 400, json: {} }),
        );
        await page.setViewportSize({ width: 390, height: 844 });

        await page.goto("/login?verify=a-key");
        const verify = button(dialog, "Complete verification");
        await expect(verify).toBeVisible();
        await scanPage(page, info);
        await expect48pxPresses(
            page,
            { verify, Cancel: button(dialog, "Cancel") },
            { dialog },
        );
        await verify.tap();
        await expect(dialog).toHaveAccessibleName("Verification failed");
        await scanPage(page, info);
        await expect48pxPresses(
            page,
            { Close: button(dialog, "Close") },
            { dialog },
        );

        await page.goto("/login?reset=a-key");
        const reset = button(dialog, "Reset password");
        await reset.tap();
        const message = dialog.getByText("Please confirm your password");
        await expect(message).toBeVisible();
        await scanPage(page, info);
        await expect48pxPresses(
            page,
            { reset, Cancel: button(dialog, "Cancel") },
            { dialog, text: message },
        );
        for (const label of ["New password", "Confirm password"])
            await dialog
                .getByLabel(label, { exact: true })
                .fill("Not-a-real-password!");
        await reset.tap();
        await expect(dialog).toHaveAccessibleName("Reset failed");
        await scanPage(page, info);
        await expect48pxPresses(
            page,
            {
                Cancel: button(dialog, "Cancel"),
                Close: button(dialog, "Close"),
            },
            { dialog, text: dialog.getByRole("heading") },
        );
    });

    test(`the log dialog's buttons and its questions' take a finger at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openLoggedFilm(page);
        const expectButtons = async (dialog: Locator, ...names: string[]) => {
            await expect(button(dialog, names[0])).toBeVisible();
            await scanPage(page, info);
            await expect48pxPresses(
                page,
                Object.fromEntries(
                    names.map((name) => [name, button(dialog, name)]),
                ),
                { dialog, text: dialog.getByRole("heading") },
            );
        };

        const question = page.getByRole("alertdialog");
        await button(page, "Delete entry 1, May 4, 2024").tap();
        await expectButtons(question, "Cancel", "Delete");
        await button(question, "Cancel").tap();
        await expect(question).toBeHidden();

        // on a film's page the dialog opens with that film chosen
        await button(page.getByRole("banner"), "Log a film").tap();
        const log = page.getByRole("dialog", { name: "Review or log" });
        await expectButtons(log, "Change", "Cancel", "Close");
        await button(log, "Close").tap();
        await expect(log).toBeHidden();

        // the save is never answered
        await page.route(
            `**/api/user-movie-data/${filmId}/entries/*`,
            () => {},
        );
        await button(page, "Edit entry 1, May 4, 2024").tap();
        const edit = page.getByRole("dialog", { name: "Edit entry" });
        const review = edit.getByRole("textbox", { name: "Review" });
        await expect(review).toBeEnabled();
        await review.fill("Better than I remembered.");
        await expectButtons(edit, "Save", "Cancel");
        await button(edit, "Cancel").tap();
        await expect(question).toHaveAccessibleName("Discard your review?");
        await expectButtons(question, "Keep editing", "Discard");
        await button(question, "Keep editing").tap();
        await button(edit, "Save").tap();
        await button(edit, "Close").tap();
        await expect(question).toHaveAccessibleName("Still saving your review");
        await expectButtons(question, "Keep open", "Close");
    });

    test(`Arrange's "Done" and number fields and the picker's "Retry" take a finger at ${size}px default text`, async ({
        page,
    }, info) => {
        const { films } = await serveNextUp(page);
        // the picker's own read asks for ten films
        await page.route("**/api/user-movie-data/movies?*", (route) =>
            new URL(route.request().url()).searchParams.get("page_size") ===
            "10"
                ? route.fulfill({ status: 400, json: { detail: "Refused" } })
                : route.fallback(),
        );
        await page.setViewportSize({ width: 390, height: 844 });
        await signInForWatchlist(page, info);
        await button(
            page.getByRole("region", { name: "Next Up", exact: true }),
            "Arrange",
        ).tap();
        const dialog = page.getByRole("dialog", { name: "Arrange Next Up" });
        const field = dialog.getByRole("textbox", {
            name: `Place of ${films[1].title} in Next Up`,
            exact: true,
        });
        await expect(field).toBeVisible();
        await scanPage(page, info);
        await expect48pxPresses(
            page,
            // a press beside the field lands on its label
            { Done: button(dialog, "Done"), "a place": ancestor(field) },
            { dialog, text: dialog.getByText(films[1].title, { exact: true }) },
        );
        expect
            .soft(await paintsAt(field, await centerOf(field)), "the field")
            .toBe(true);
        // just left of the field as drawn. near a row's top or foot Chromium may give the tap to the next row's field.
        const { x, y } = await centerOf(field);
        await page.touchscreen.tap(x - 24 + inside, y);
        await expect.soft(field).toBeFocused();

        await button(dialog, "Done").tap();
        await expect(dialog).toBeHidden();
        await button(page, "Add a film to Next Up").tap();
        const retry = page.getByRole("option", {
            name: "Retry loading films",
            exact: true,
        });
        await menuOpened(page.getByRole("listbox"));
        // axe refuses a status inside a listbox, as this list's message is, so the open list goes without a scan
        await expect48pxPresses(page, { retry });
        expect
            .soft((await boxOf(retry)).height, "Retry's height")
            .toBeCloseTo(48, 1);
    });

    test(`a notice's buttons take a finger and leave its text alone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openRatedFilm(page);
        const popUp = await openFilmControls(page, "pop-up");
        // a notice that has settled is scanned last, since it leaves by itself
        const expectButtons = async (words: string, ...names: string[]) => {
            const notice = page.getByRole("status", { name: words });
            await expect(notice).toBeVisible();
            await menuOpened(notice);
            await expect48pxPresses(
                page,
                Object.fromEntries(
                    names.map((name) => [name, button(notice, name)]),
                ),
                { text: ancestor(notice.getByText(words, { exact: true })) },
            );
            await scanPage(page, info);
            return notice;
        };
        await button(popUp, "Watchlist").tap();
        await button(popUp, "Close").tap();
        await expect(popUp).toBeHidden();
        const undoName = `Undo, ${movieDetail(filmId).title}`;
        const done = await expectButtons("Added to watchlist.", undoName);
        await page.route(`**/api/user-movie-data/${filmId}`, (route) =>
            route.fulfill({ status: 409, json: { detail: "Refused" } }),
        );
        await button(done, undoName).tap();
        await expectButtons(
            "Couldn't update your watchlist.",
            "Try again",
            "Dismiss notification",
        );
    });
}
