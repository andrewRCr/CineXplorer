import type { Locator, Page, TestInfo } from "@playwright/test";
import { setTimeout as delay } from "node:timers/promises";
import { test, expect } from "./tracking-fixture";
import { signIn } from "./tracking-input";
import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";

function filmRating(page: Page, width: number, touch: boolean) {
    const panel = page.getByRole(width < 1024 ? "dialog" : "region", {
        name: "Your film",
        exact: true,
    });
    const group = panel.getByRole("radiogroup", { name: "Your rating" });
    return {
        panel,
        group,
        checked: group.getByRole("radio", { checked: true }),
        clear: panel.getByRole("button", { name: "Clear rating" }),
        async ready() {
            if (width < 1024) {
                const trigger = page.getByRole("button", {
                    name: /^(Your film:|Mark, rate or log$)/,
                });
                if (touch) await trigger.tap();
                else await trigger.click();
            }
            await expect(group).toBeVisible();
            await expect(group).not.toHaveAttribute("aria-disabled", "true");
        },
    };
}

function ratingSaves(page: Page, id: number) {
    const path = `/api/user-movie-data/${id}`;
    const requests: unknown[] = [];
    page.on("request", (request) => {
        if (
            new URL(request.url()).pathname === path &&
            request.method() === "PATCH"
        )
            requests.push(request.postDataJSON());
    });
    return {
        requests,
        async once(
            rating: number | null,
            press: () => Promise<void>,
            undo = false,
        ) {
            const start = requests.length;
            const response = page.waitForResponse(
                (result) =>
                    new URL(result.url()).pathname === path &&
                    result.request().method() === "PATCH",
            );
            await press();
            expect((await response).ok()).toBe(true);
            // observe any delayed keyboard save before the next press or reload
            if (rating === null || undo) await delay(600);
            expect(requests.slice(start)).toEqual([
                expect.objectContaining({
                    user_rating: rating,
                    ...(undo ? { undo: true } : { press: true }),
                }),
            ]);
        },
    };
}

function savePath(id: number) {
    return `**/api/user-movie-data/${id}`;
}

/** hold the film's next save until released, so the page can be read before the server answers */
async function holdNextSave(page: Page, id: number) {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(savePath(id), async (route) => {
        if (route.request().method() === "PATCH") await held;
        await route.fallback();
    });
    return release;
}

async function box(locator: Locator) {
    const bounds = await locator.boundingBox();
    if (!bounds) throw new Error("Expected a layout box");
    return bounds;
}

async function chooseFourth(group: Locator, half: boolean, touch: boolean) {
    const star = group.getByRole("radio").nth(3);
    const bounds = await box(star);
    const position = {
        x: bounds.width * (half ? 0.25 : 0.75),
        y: bounds.height / 2,
    };
    if (touch) await star.tap({ position });
    else await star.click({ position });
}

async function cancelTouch(page: Page, star: Locator) {
    await star.tap({ trial: true });
    const bounds = await box(star);
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
            { x: bounds.x + bounds.width / 4, y: bounds.y + bounds.height / 2 },
        ],
    });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await session.send("Input.dispatchTouchEvent", {
        type: "touchCancel",
        touchPoints: [],
    });
    await session.detach();
    await delay(600);
}

async function expectFourthFilled(checked: Locator) {
    await expect(checked).toHaveAccessibleName("4 stars");
    await expect(checked).toHaveAttribute("data-highlighted", "");
    await expect(checked).not.toHaveAttribute("data-half");
}

for (const width of [390, 1280]) {
    test.describe(`touch rating at ${width}px`, () => {
        test.use({
            viewport: { width, height: 900 },
            hasTouch: true,
            isMobile: width < 1024,
        });

        test("a completed tap selects a half or whole star and a second tap clears it", async ({
            page,
            tracking,
        }, info) => {
            test.setTimeout(150000);
            await signIn(
                page,
                "touch",
                tracking.username,
                tracking.password,
                info,
            );
            await page.goto(`/movie/${tracking.id}`);
            const { panel, group, checked, clear, ready } = filmRating(
                page,
                width,
                true,
            );
            const saves = ratingSaves(page, tracking.id);
            await ready();
            await scanPage(page, info);

            await cancelTouch(
                page,
                group.getByRole("radio", { name: "4 stars", exact: true }),
            );
            await expect(checked).toHaveCount(0);
            await expect(clear).toHaveCount(0);
            expect(saves.requests).toHaveLength(0);
            await page.reload();
            await ready();
            await expect(checked).toHaveCount(0);
            await scanPage(page, info);

            for (const half of [true, false]) {
                const tap = () => chooseFourth(group, half, true);
                await saves.once(half ? 7 : 8, tap);
                await expect(checked).toHaveAccessibleName(
                    half ? "3.5 stars" : "4 stars",
                );
                await expect.soft(clear).toHaveCount(0);
                await scanPage(page, info);
                await page.reload();
                await ready();
                await expect(checked).toHaveAccessibleName(
                    half ? "3.5 stars" : "4 stars",
                );
                await scanPage(page, info);

                const release = await holdNextSave(page, tracking.id);
                await saves.once(null, async () => {
                    await tap();
                    await expect(
                        checked,
                        "The stars clear before the save returns",
                    ).toHaveCount(0);
                    await expect
                        .poll(
                            () =>
                                group
                                    .getByRole("radio")
                                    .evaluateAll(
                                        (stars) =>
                                            stars.filter((star) =>
                                                star.hasAttribute(
                                                    "data-highlighted",
                                                ),
                                            ).length,
                                    ),
                            {
                                message:
                                    "No star stays filled while the save is held",
                            },
                        )
                        .toBe(0);
                    release();
                });
                await page.unroute(savePath(tracking.id));
                await expect(checked).toHaveCount(0);
                if (width === 390) {
                    await expect(panel).toBeVisible();
                    const live = page.getByRole("region", {
                        name: /^Notifications, bottom-end/,
                    });
                    await expect(live).toHaveAttribute("aria-live", "polite");
                    const notice = live.getByRole("status", {
                        name: "Rating cleared",
                    });
                    await expect(notice).toBeVisible();
                    const sheetTop = (await box(panel)).y;
                    await expect
                        .poll(
                            async () => {
                                const { y, height } = await box(notice);
                                return y + height;
                            },
                            { message: "The notice sits above the open sheet" },
                        )
                        .toBeLessThanOrEqual(sheetTop);
                }
                await page.reload();
                await ready();
                await expect(checked).toHaveCount(0);
            }
        });

        if (width === 1280) {
            test("Undo restores the whole star after clearing a replacement rating", async ({
                page,
                tracking,
            }, info) => {
                test.setTimeout(150000);
                await signIn(
                    page,
                    "touch",
                    tracking.username,
                    tracking.password,
                    info,
                );
                await page.goto(`/movie/${tracking.id}`);
                const { group, checked, ready } = filmRating(page, width, true);
                const saves = ratingSaves(page, tracking.id);
                await ready();
                const tapWhole = () => chooseFourth(group, false, true);
                await saves.once(7, () => chooseFourth(group, true, true));
                await expect(checked).toHaveAccessibleName("3.5 stars");
                await saves.once(8, tapWhole);
                await expectFourthFilled(checked);
                await saves.once(null, tapWhole);
                await expect(checked).toHaveCount(0);
                const notice = page.getByRole("status", {
                    name: "Rating cleared",
                });
                const undo = notice.getByRole("button", { name: "Undo" });
                await saves.once(8, () => undo.tap(), true);
                await expectFourthFilled(checked);
                await page.reload();
                await ready();
                await expectFourthFilled(checked);
            });
        }
    });
}

async function expectClearSize(clear: Locator, panel: Locator, width: number) {
    const button = await box(clear);
    const container = await box(panel);
    if (width === 1280) {
        expect.soft(button.width, "Clear rating width").toBe(24);
        expect.soft(button.height, "Clear rating height").toBe(24);
    } else {
        expect
            .soft(button.width, "Clear rating width")
            .toBeGreaterThanOrEqual(48);
        expect
            .soft(button.height, "Clear rating height")
            .toBeGreaterThanOrEqual(48);
    }
    expect
        .soft(button.x, "Clear rating left edge")
        .toBeGreaterThanOrEqual(container.x);
    expect
        .soft(button.y, "Clear rating top edge")
        .toBeGreaterThanOrEqual(container.y);
    expect
        .soft(button.x + button.width, "Clear rating right edge")
        .toBeLessThanOrEqual(container.x + container.width);
    expect
        .soft(button.y + button.height, "Clear rating bottom edge")
        .toBeLessThanOrEqual(container.y + container.height);
}

for (const width of [1280, 360, 800]) {
    test.describe(`mouse rating at ${width}px`, () => {
        test.use({ viewport: { width, height: 900 } });

        test("Tab reveals Clear rating and Enter clears it once", async ({
            page,
            tracking,
        }, info) => {
            test.setTimeout(150000);
            await signIn(
                page,
                "mouse",
                tracking.username,
                tracking.password,
                info,
            );
            await page.goto(`/movie/${tracking.id}`);
            const { panel, group, checked, clear, ready } = filmRating(
                page,
                width,
                false,
            );
            const saves = ratingSaves(page, tracking.id);
            await ready();
            await expect(clear).toHaveCount(0);
            await scanPage(page, info);

            const stars = await box(group);
            await saves.once(7, () => chooseFourth(group, true, false));
            await expect(checked).toHaveAccessibleName("3.5 stars");
            if (width === 1280) {
                expect
                    .soft(
                        await box(group),
                        "stars keep their box when Clear rating appears",
                    )
                    .toEqual(stars);
                await expectClearSize(clear, panel, width);
            }
            await scanPage(page, info);
            await page.reload();
            await ready();
            await expect(checked).toHaveAccessibleName("3.5 stars");
            await scanPage(page, info);

            if (width === 1280) {
                await saves.once(8, () => chooseFourth(group, false, false));
                await expect(checked).toHaveAccessibleName("4 stars");
                await scanPage(page, info);
                // leave the stars, so the reloaded page meets Tab before any hover
                await page.mouse.move(0, 0);
                await page.reload();
                await ready();
                await expect(checked).toHaveAccessibleName("4 stars");
                await scanPage(page, info);
            }

            const beforeStars = panel.getByRole("button", {
                name: width === 1280 ? "Watchlist" : "Review or log",
                exact: true,
            });
            await beforeStars.focus();
            await page.mouse.move(0, 0);
            await expect(beforeStars).toBeFocused();
            await expect
                .soft(clear)
                .toHaveCSS("opacity", "0", { timeout: 2000 });
            await page.keyboard.press("Tab");
            await expect(checked).toBeFocused();
            await expect(clear).toHaveCSS("opacity", "1");
            await page.keyboard.press("Tab");
            await expect(clear).toBeFocused();
            await expect(clear).toHaveCSS("opacity", "1");
            await expect(clear).toHaveCSS("outline-style", "solid");
            await expect(clear).toHaveCSS("outline-width", "2px");
            if (width === 1280) {
                await beforeStars.focus();
                await expect
                    .soft(clear)
                    .toHaveCSS("opacity", "0", { timeout: 2000 });
                await group.hover();
                await expect(clear).toHaveCSS("opacity", "1");
                await page.mouse.move(0, 0);
                await expect
                    .soft(clear)
                    .toHaveCSS("opacity", "0", { timeout: 2000 });
                await clear.focus();
            }
            if (width < 1024) await expectClearSize(clear, panel, width);
            await saves.once(null, () => page.keyboard.press("Enter"));
            await expect(checked).toHaveCount(0);
            await expect(clear).toHaveCount(0);
        });
    });
}

/** rests the pointer on the notice, which holds it while the pointer stays, so the page scrolls under it */
async function holdNotice(page: Page, notice: Locator) {
    const { x, y, width, height } = await box(notice);
    await page.mouse.move(x + width / 2, y + height / 2);
}

/** a box's top and foot in the window */
function span({ y, height }: { y: number; height: number }) {
    return { top: y, bottom: y + height };
}

/** the window's usual notice inset at its foot, the footer's height and one gap */
function noticeFootInset(page: Page) {
    return page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        const pixels = (name: string) => {
            const value = style.getPropertyValue(name).trim();
            const size = parseFloat(value);
            return value.endsWith("rem")
                ? size * parseFloat(style.fontSize)
                : size;
        };
        return {
            gap: pixels("--chakra-spacing-4"),
            foot:
                pixels("--chakra-sizes-layout-footer") +
                pixels("--chakra-spacing-4"),
        };
    });
}

/** opens the menu with its button moved to the given height in the window, and raises a notice from its Watchlist */
async function menuNotice(
    page: Page,
    tracking: { id: number; title: string; username: string; password: string },
    info: TestInfo,
    buttonAt: number | null,
) {
    await signIn(page, "mouse", tracking.username, tracking.password, info);
    // serve the full film, with its credits and texts, under the tracking film's ID and title
    await page.route(`**/api/movies/${tracking.id}`, (route) =>
        route.fulfill({
            json: { ...fullMovieDetail(tracking.id), title: tracking.title },
        }),
    );
    await page.goto(`/movie/${tracking.id}`);
    const width = page.viewportSize()?.width ?? 800;
    const { panel, group, ready } = filmRating(page, width, false);
    const trigger = page.getByRole("button", {
        name: /^(Your film:|Mark, rate or log$)/,
    });
    await expect(trigger).toBeVisible();
    if (buttonAt !== null) {
        const start = await page.evaluate(() => window.scrollY);
        const { top } = span(await box(trigger));
        await page.mouse.move(20, 300);
        await page.mouse.wheel(0, top - buttonAt);
        await expect
            .poll(() => page.evaluate(() => window.scrollY))
            .not.toBe(start);
    }
    await ready();
    // the menu opens with an animation and is placed beside its button; press its tiles once it is, as a visitor does
    await panel.evaluate((menu) =>
        Promise.all(menu.getAnimations().map(({ finished }) => finished)),
    );
    await expect
        .poll(
            async () => {
                const menu = span(await box(panel));
                const button = span(await box(trigger));
                const beside = Math.max(
                    menu.top - button.bottom,
                    button.top - menu.bottom,
                );
                return beside >= 0 && beside <= 16;
            },
            { message: "The menu sits beside its button" },
        )
        .toBe(true);
    await panel.getByRole("button", { name: "Watchlist", exact: true }).click();
    const notice = page.getByRole("status", {
        name: /^(Added to|Removed from) watchlist/,
    });
    await expect(notice).toBeVisible();
    // the notice slides in, so read it once it holds still
    let previous = "";
    await expect
        .poll(
            async () => {
                const reading = JSON.stringify(await box(notice));
                const still = reading === previous;
                previous = reading;
                return still;
            },
            { message: "The notice comes to rest" },
        )
        .toBe(true);
    return { panel, group, notice, trigger };
}

test.describe("a notice from the tablet's menu", () => {
    test.use({ viewport: { width: 800, height: 884 } });

    test("rests just above a menu and its button low in the window, clear of the stars, as the page scrolls", async ({
        page,
        tracking,
    }, info) => {
        test.setTimeout(150000);
        const saves = ratingSaves(page, tracking.id);
        const { panel, group, notice, trigger } = await menuNotice(
            page,
            tracking,
            info,
            null,
        );
        const gap = async () => {
            const [shown, menu, button] = await Promise.all([
                box(notice),
                box(panel),
                box(trigger),
            ]);
            return Math.round(Math.min(menu.y, button.y) - span(shown).bottom);
        };
        await expect
            .poll(gap, {
                message: "The notice rests just above the menu and its button",
            })
            .toBe(16);

        const top = await page.evaluate(() => window.scrollY);
        await holdNotice(page, notice);
        await page.mouse.wheel(0, 120);
        await expect
            .poll(() => page.evaluate(() => window.scrollY), {
                message: "The page scrolls under the open menu",
            })
            .toBeGreaterThan(top + 40);
        await expect
            .poll(gap, {
                message: "The notice follows the menu as the page scrolls",
            })
            .toBe(16);
        // press the star where it shows, as a visitor does: a notice over it would take the press
        await expect(notice).toBeVisible();
        const star = await box(group.getByRole("radio").nth(3));
        await saves.once(7, () =>
            page.mouse.click(
                star.x + star.width * 0.25,
                star.y + star.height / 2,
            ),
        );
    });

    test("rests at the window's usual foot below a menu open high in the window, and its Undo takes a press", async ({
        page,
        tracking,
    }, info) => {
        test.setTimeout(150000);
        const { panel, notice, trigger } = await menuNotice(
            page,
            tracking,
            info,
            80,
        );
        const { foot } = await noticeFootInset(page);
        const placed = async () => {
            const [shown, menu, button, bar] = await Promise.all([
                box(notice),
                box(panel),
                box(trigger),
                box(page.getByRole("banner")),
            ]);
            return {
                belowTheMenu: shown.y >= span(menu).bottom,
                belowTheButton: shown.y >= span(button).bottom,
                belowTheBar: shown.y >= span(bar).bottom,
                atTheUsualFoot: Math.round(884 - span(shown).bottom),
            };
        };
        await expect
            .poll(placed, {
                message:
                    "The notice rests at the usual foot, clear of the menu",
            })
            .toEqual({
                belowTheMenu: true,
                belowTheButton: true,
                belowTheBar: true,
                atTheUsualFoot: Math.round(foot),
            });
        const undo = page.waitForRequest(
            (request) =>
                new URL(request.url()).pathname ===
                    `/api/user-movie-data/${tracking.id}` &&
                request.method() === "PATCH" &&
                JSON.stringify(request.postDataJSON()).includes('"undo":true'),
        );
        await notice.getByRole("button", { name: "Undo", exact: true }).click();
        await undo;
    });
});

for (const [width, height] of [
    [800, 460],
    [844, 390],
]) {
    test.describe(`a notice from the menu in a ${width}×${height} window`, () => {
        test.use({ viewport: { width, height } });

        test("never covers the menu as the page scrolls, and covers the bar or the button only where nothing clear of them fits", async ({
            page,
            tracking,
        }, info) => {
            test.setTimeout(150000);
            const { panel, notice, trigger } = await menuNotice(
                page,
                tracking,
                info,
                height - 140,
            );
            const { gap } = await noticeFootInset(page);
            const readings = [];
            for (let step = 0; step < 8; step += 1) {
                if (step > 0) {
                    await holdNotice(page, notice);
                    await page.mouse.wheel(0, 24);
                }
                // read once the notice has followed the menu and holds still
                let previous = "";
                let reading = {
                    shown: span({ y: 0, height: 0 }),
                    menu: span({ y: 0, height: 0 }),
                    button: span({ y: 0, height: 0 }),
                    bar: span({ y: 0, height: 0 }),
                };
                await expect
                    .poll(async () => {
                        const [shown, menu, button, bar] = await Promise.all([
                            box(notice),
                            box(panel),
                            box(trigger),
                            box(page.getByRole("banner")),
                        ]);
                        reading = {
                            shown: span(shown),
                            menu: span(menu),
                            button: span(button),
                            bar: span(bar),
                        };
                        const now = JSON.stringify(reading);
                        const still = now === previous;
                        previous = now;
                        return still;
                    })
                    .toBe(true);
                const { shown, menu, button, bar } = reading;
                const covers = (part: { top: number; bottom: number }) =>
                    shown.top < part.bottom && shown.bottom > part.top;
                const tall = shown.bottom - shown.top;
                const top = Math.min(menu.top, button.top);
                const bottom = Math.max(menu.bottom, button.bottom);
                readings.push({
                    step,
                    clearOfTheMenu: !covers(menu),
                    inTheWindow: shown.top >= 0 && shown.bottom <= height,
                    // the bar only where the notice fits neither above clear of it nor whole below
                    barOnlyWithoutRoom:
                        !covers(bar) ||
                        (top - gap - tall < bar.bottom &&
                            height - (bottom + gap) - tall < 0),
                    // the button only where the window holds the notice whole on neither side of the two
                    buttonOnlyWithoutRoom:
                        !covers(button) ||
                        (top - gap - tall < 0 &&
                            height - (bottom + gap) - tall < 0),
                });
            }
            expect(readings).toEqual(
                readings.map(({ step }) => ({
                    step,
                    clearOfTheMenu: true,
                    inTheWindow: true,
                    barOnlyWithoutRoom: true,
                    buttonOnlyWithoutRoom: true,
                })),
            );
        });
    });
}
