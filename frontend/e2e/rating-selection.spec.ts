import type { Locator, Page, TestInfo } from "@playwright/test";
import { setTimeout as delay } from "node:timers/promises";
import { test, expect } from "./tracking-fixture";
import { color, signIn } from "./tracking-input";
import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { pageRoom } from "./phone-shell";
import { barsFoot, expectSettledBelowTheBar, withRing } from "./settled-focus";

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

/** hold the next notice where its slide into place starts */
async function holdNoticeAtArrival(notice: Locator) {
    await expect
        .poll(
            () =>
                notice.evaluate((element) => {
                    const animations = element.getAnimations();
                    const isSliding = animations.some(
                        (animation) =>
                            animation instanceof CSSTransition &&
                            animation.transitionProperty === "translate",
                    );
                    if (!isSliding) return false;
                    for (const animation of animations) {
                        animation.pause();
                        animation.currentTime = 0;
                    }
                    return true;
                }),
            { message: "The notice's arrival transition can be paused" },
        )
        .toBe(true);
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
            browserName,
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

            // a held touch can only be cancelled through Chromium's DevTools Protocol
            if (browserName === "chromium")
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

            // this Playwright WebKit build omits click after the star cancels pointerdown
            const touch = browserName !== "webkit";
            for (const half of [true, false]) {
                const press = () => chooseFourth(group, half, touch);
                await saves.once(half ? 7 : 8, press);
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
                    await press();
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
                        name: "Rating cleared.",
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

        if (width === 390) {
            test("a tap on the sheet's Close lands while a notice slides over it", async ({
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
                const { panel, ready } = filmRating(page, width, true);
                await ready();
                const mark = panel.getByRole("button", {
                    name: "Watchlist",
                    exact: true,
                });
                // leave enough time to pause this notice's arrival on a busy runner
                await page.addStyleTag({
                    content: `[role="status"][data-scope="toast"] {
                        transition-duration: 10s !important;
                        animation-duration: 10s !important;
                    }`,
                });
                await mark.tap();
                const notice = page.getByRole("status", {
                    name: "Added to watchlist.",
                });
                await holdNoticeAtArrival(notice);
                const close = panel.getByRole("button", {
                    name: "Close",
                    exact: true,
                });
                // aim at Close's middle once the sheet rests and the notice, held where its slide starts, covers it
                let aim = { x: 0, y: 0 };
                await expect
                    .poll(async () => {
                        const over = await box(notice);
                        const { x, y, width, height } = await box(close);
                        aim = { x: x + width / 2, y: y + height / 2 };
                        return over.y < aim.y && aim.y < over.y + over.height;
                    })
                    .toBe(true);
                await page.touchscreen.tap(aim.x, aim.y);
                await expect(panel).toBeHidden();
            });
        }

        if (width === 1280) {
            test("Undo restores the whole star after clearing a replacement rating", async ({
                browserName,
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
                const touch = browserName !== "webkit";
                const pressWhole = () => chooseFourth(group, false, touch);
                await saves.once(7, () => chooseFourth(group, true, touch));
                await expect(checked).toHaveAccessibleName("3.5 stars");
                await saves.once(8, pressWhole);
                await expectFourthFilled(checked);
                await saves.once(null, pressWhole);
                await expect(checked).toHaveCount(0);
                const notice = page.getByRole("status", {
                    name: "Rating cleared.",
                });
                const undo = notice.getByRole("button", {
                    name: `Undo, ${tracking.title}`,
                });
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

/** a focused star draws the keyboard ring, 2px wide and 2px clear of it */
async function expectStarRing(star: Locator) {
    await expect(star).toHaveCSS("outline-style", "solid");
    await expect(star).toHaveCSS("outline-width", "2px");
    await expect(star).toHaveCSS("outline-offset", "2px");
    await expect(star).toHaveCSS("outline-color", await color(star, "ring"));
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
                name: "Add to Next Up",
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
            await expectStarRing(checked);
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
            // focus moves from the removed Clear to the first star, and on with the controls across a breakpoint
            const first = group.getByRole("radio").first();
            await expect(first).toBeFocused();
            await expectStarRing(first);
            const crossed = width === 800 ? 1280 : 800;
            await page.setViewportSize({ width: crossed, height: 900 });
            const focusTarget =
                crossed === 1280
                    ? page
                          .getByRole("region", { name: "Your film" })
                          .getByRole("button", { name: "Watched", exact: true })
                    : page.getByRole("button", {
                          name: /^(Your film:|Mark, rate or log$)/,
                      });
            await expect(focusTarget).toBeFocused();
            await expectSettledBelowTheBar(
                page,
                focusTarget,
                900,
                "Focus handed on across the breakpoint settles below the bar",
            );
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

/**
 * the notices' usual inset at the window's foot, with the gap they keep from a menu and the top of the floating bar,
 * or the window's foot where there is none: 12px above that bar, and in a wide window 24px
 */
async function noticeFootInset(page: Page) {
    const { bottom: pill } = await pageRoom(page);
    const inset = await page.evaluate(() => {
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
            foot: 24,
            height: window.innerHeight,
        };
    });
    const { gap, height } = inset;
    return {
        gap,
        pill,
        foot: pill < height ? height - pill + 12 : inset.foot,
    };
}

type Span = { top: number; bottom: number };

/** what a notice keeps clear of: the menu, its button, the foot of the top bar and the top of the floating one */
type Around = {
    menu: Span;
    button: Span;
    bar: number;
    pill: number;
    gap: number;
};

/**
 * what a notice gives up at a place, worst first: the menu it covers, the button, how many of the bars, how much of its gap
 * from the two; a measured place takes the given slack, in pixels, on the button, the bars and the gap, and `givesUpMore`
 * on the menu
 */
function givenUp(
    shown: Span,
    { menu, button, bar, pill, gap }: Around,
    slack = 0,
) {
    const overlap = (part: Span) =>
        Math.max(
            0,
            Math.min(shown.bottom, part.bottom) - Math.max(shown.top, part.top),
        );
    const clear = [menu, button].filter((part) => overlap(part) === 0);
    const nearest = Math.min(
        ...clear.map((part) =>
            Math.max(part.top - shown.bottom, shown.top - part.bottom),
        ),
    );
    return [
        overlap(menu),
        overlap(button) > slack ? 1 : 0,
        (shown.top < bar - slack ? 1 : 0) +
            (shown.bottom > pill + slack ? 1 : 0),
        Math.max(0, gap - slack - nearest),
    ];
}

/**
 * the least any place in the window gives up: at every whole pixel, and at the window's foot and each top where what
 * a notice gives up changes, which a fractional height or edge puts between whole pixels
 */
function leastGivenUp(tall: number, around: Around, height: number) {
    const { menu, button, bar, pill, gap } = around;
    const tops = [
        height - tall,
        pill - tall,
        bar,
        ...[menu, button].flatMap((part) => [
            part.top - tall,
            part.bottom,
            part.top - gap - tall,
            part.bottom + gap,
        ]),
    ];
    for (let top = 0; top + tall <= height; top += 1) tops.push(top);
    return tops
        .filter((top) => top >= 0 && top + tall <= height)
        .map((top) => givenUp({ top, bottom: top + tall }, around))
        .reduce((least, place) => (givesUpMore(least, place) ? place : least));
}

/** whether one place gives up more than another; menus covered within the slack, in pixels, count as covered alike */
function givesUpMore(one: number[], other: number[], slack = 0) {
    const at = one.findIndex((value, index) =>
        index === 0
            ? Math.abs(value - (other[0] ?? 0)) > slack
            : value !== other[index],
    );
    return at >= 0 && (one[at] ?? 0) > (other[at] ?? 0);
}

type Tracking = {
    id: number;
    title: string;
    username: string;
    password: string;
};

/** a title long enough to lengthen the pop-up by several lines */
const longTitle =
    "Another Chapter in the Extraordinary Adventures of the Filmmaker ".repeat(
        3,
    );

/** signs in with a mouse and opens the film's page, served in full under the given title */
async function openFilm(
    page: Page,
    tracking: Tracking,
    info: TestInfo,
    title: string,
) {
    await signIn(page, "mouse", tracking.username, tracking.password, info);
    // serve the full film, with its credits and texts, under the tracking film's ID and the given title
    await page.route(`**/api/movies/${tracking.id}`, (route) =>
        route.fulfill({
            json: { ...fullMovieDetail(tracking.id), title },
        }),
    );
    await page.goto(`/movie/${tracking.id}`);
}

/** raises a notice from the open pop-up's Watchlist and reads it once it holds still */
async function raiseNotice(page: Page, panel: Locator) {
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
    return notice;
}

/** opens the menu with its button moved to the given height in the window, and raises a notice from its Watchlist */
async function menuNotice(
    page: Page,
    tracking: Tracking,
    info: TestInfo,
    buttonAt: number | null,
    title = tracking.title,
) {
    await openFilm(page, tracking, info, title);
    const width = page.viewportSize()?.width ?? 800;
    const { panel, group, ready } = filmRating(page, width, false);
    const trigger = page.getByRole("button", {
        name: /^(Your film:|Mark, rate or log$)/,
    });
    await expect(trigger).toBeVisible();
    if (buttonAt !== null) {
        await trigger.evaluate((button, top) => {
            window.scrollBy({
                top: button.getBoundingClientRect().top - top,
                behavior: "instant",
            });
        }, buttonAt);
        await expect
            .poll(async () => Math.abs((await box(trigger)).y - buttonAt), {
                message: "The trigger sits at the planned height",
            })
            .toBeLessThan(1);
    }
    await ready();
    await expect(panel.getByText(title, { exact: true })).toBeVisible();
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
    const notice = await raiseNotice(page, panel);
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
        await notice
            .getByRole("button", {
                name: `Undo, ${tracking.title}`,
                exact: true,
            })
            .click();
        await undo;
    });
});

for (const { width, height, title } of [
    { width: 800, height: 460, title: undefined },
    { width: 844, height: 390, title: undefined },
    { width: 844, height: 390, title: longTitle },
    { width: 800, height: 300, title: undefined },
]) {
    test.describe(`a notice from the menu in a ${width}×${height} window${title ? ", under a long title" : ""}`, () => {
        test.use({ viewport: { width, height } });

        test("gives up no more than any place in the window would, as the page scrolls", async ({
            page,
            tracking,
        }, info) => {
            test.setTimeout(150000);
            const { panel, notice, trigger } = await menuNotice(
                page,
                tracking,
                info,
                height - 140,
                title,
            );
            const { gap, foot, pill } = await noticeFootInset(page);
            const bar = await barsFoot(page);
            // steps from the button low in the window to the button under the bar
            const by = Math.round((height - 120) / 9);
            const readings = [];
            let before = {
                scrolled: -1,
                menu: "",
                shown: span({ y: 0, height: 0 }),
            };
            let lastButton = span({ y: 0, height: 0 });
            let held = { x: 0, y: 0 };
            for (let step = 0; step < 10; step += 1) {
                if (step > 0) {
                    // rest the pointer where the notice last held still; its time to close stands while the pointer is over it
                    await page.mouse.move(held.x, held.y);
                    await page.mouse.wheel(0, by);
                }
                // read once the notice has followed the menu and holds still
                let previous = "";
                let raised = false;
                let reading = {
                    shown: span({ y: 0, height: 0 }),
                    menu: span({ y: 0, height: 0 }),
                    button: span({ y: 0, height: 0 }),
                };
                await expect
                    .poll(
                        async () => {
                            // a notice closes once it has shown long enough with the pointer off it, as it can
                            // when the page scrolls it out from under the pointer on a slow machine; the sweep
                            // then raises another to read
                            if ((await notice.count()) === 0) {
                                raised = true;
                                await panel
                                    .getByRole("button", {
                                        name: "Watchlist",
                                        exact: true,
                                    })
                                    .click();
                                await notice.waitFor({
                                    state: "attached",
                                    timeout: 5000,
                                });
                                previous = "";
                                return false;
                            }
                            // a closing notice, or one gone between reads, gives no reading
                            const read = await Promise.all([
                                notice.getAttribute("data-state", {
                                    timeout: 500,
                                }),
                                notice.boundingBox({ timeout: 500 }),
                                box(panel),
                                box(trigger),
                            ]).catch(() => null);
                            if (!read || read[0] !== "open" || !read[1]) {
                                previous = "";
                                return false;
                            }
                            const [, shown, menu, button] = read;
                            held = {
                                x: shown.x + shown.width / 2,
                                y: shown.y + shown.height / 2,
                            };
                            reading = {
                                shown: span(shown),
                                menu: span(menu),
                                button: span(button),
                            };
                            const now = JSON.stringify(reading);
                            const still = now === previous;
                            previous = now;
                            return still;
                        },
                        {
                            message: "The notice holds still beside the menu",
                            timeout: 15000,
                        },
                    )
                    .toBe(true);
                const scrolled = await page.evaluate(() => window.scrollY);
                const { shown, menu, button } = reading;
                const tall = shown.bottom - shown.top;
                const around = { menu, button, bar, pill, gap };
                // the notice as measured, against every place in the window
                const given = givenUp(shown, around, 1);
                const least = leastGivenUp(tall, around, height);
                const top = Math.min(menu.top, button.top);
                const bottom = Math.max(menu.bottom, button.bottom);
                readings.push({
                    step,
                    moved:
                        step === 0 ||
                        (scrolled > before.scrolled &&
                            JSON.stringify(menu) !== before.menu),
                    inTheWindow: shown.top >= 0 && shown.bottom <= height,
                    coversOnlyWhatItMust: !givesUpMore(given, least, 1),
                    // the notice that showed before this step's scroll, not one raised to replace it, left a place that
                    // no longer does for one that does
                    relocated:
                        step > 0 &&
                        !raised &&
                        givesUpMore(givenUp(before.shown, around, 1), least, 1),
                    // neither usual side holds the notice clear of the two and the bars
                    pastTheUsualSides:
                        top - gap - bar < tall &&
                        height - foot - Math.max(bottom + gap, bar) < tall,
                });
                before = { scrolled, menu: JSON.stringify(menu), shown };
                lastButton = button;
            }
            expect(readings).toEqual(
                readings.map(({ step, relocated, pastTheUsualSides }) => ({
                    step,
                    moved: true,
                    inTheWindow: true,
                    coversOnlyWhatItMust: true,
                    relocated,
                    pastTheUsualSides,
                })),
            );
            expect(
                readings.some(({ relocated }) => relocated),
                "A notice moves with the menu as the page scrolls",
            ).toBe(true);
            expect(
                readings.some(({ pastTheUsualSides }) => pastTheUsualSides),
                "The sweep reaches places past the notices' usual sides",
            ).toBe(true);
            expect(
                lastButton.top,
                "The sweep ends with the button under the bar",
            ).toBeLessThan(bar);
        });
    });
}

test.describe("keyboard focus in the film controls under a long title", () => {
    const controlsButton = (page: Page) =>
        page.getByRole("button", { name: /^(Your film:|Mark, rate or log$)/ });

    test("the menu opened from the keyboard in an 800×300 window shows the focused Watched and its ring", async ({
        page,
        tracking,
    }, info) => {
        await page.setViewportSize({ width: 800, height: 300 });
        await openFilm(page, tracking, info, longTitle);
        await controlsButton(page).focus();
        await page.keyboard.press("Enter");
        const menu = page.getByRole("dialog", {
            name: "Your film",
            exact: true,
        });
        const watched = menu.getByRole("button", {
            name: "Watched",
            exact: true,
        });
        await expect(watched).toBeFocused();
        await expect(watched).toHaveCSS("outline-style", "solid");

        let previous = "";
        await expect
            .poll(
                async () => {
                    const [shown, mark] = await Promise.all([
                        // the part of the menu its scrolling leaves in view
                        menu.evaluate((element) => {
                            const { top } = element.getBoundingClientRect();
                            return {
                                top: top + element.clientTop,
                                bottom:
                                    top +
                                    element.clientTop +
                                    element.clientHeight,
                            };
                        }),
                        withRing(watched),
                    ]);
                    const reading = JSON.stringify([shown, mark]);
                    const still = reading === previous;
                    previous = reading;
                    return (
                        still &&
                        // whole-pixel scrolling can leave a fractional shortfall
                        shown.top - mark.top < 1 &&
                        mark.bottom - shown.bottom < 1
                    );
                },
                { message: "Watched and its ring settle inside the menu" },
            )
            .toBe(true);
        await expect(watched).toHaveAttribute("aria-pressed", "false");
    });

    test("focus Log returns after narrowing from 1280px to 390px settles in view below the bar", async ({
        page,
        tracking,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 680 });
        await openFilm(page, tracking, info, longTitle);
        const review = page
            .getByRole("region", { name: "Your film" })
            .getByRole("button", { name: "Review or log", exact: true });
        await review.focus();
        await page.keyboard.press("Enter");
        const log = page.getByRole("dialog", { name: "Review or log" });
        await expect(log).toBeVisible();

        await page.setViewportSize({ width: 390, height: 680 });
        await page.keyboard.press("Escape");
        await expect(log).toHaveCount(0);
        await expect(controlsButton(page)).toBeFocused();
        await expectSettledBelowTheBar(
            page,
            controlsButton(page),
            680,
            "The focused controls button settles below the bar",
        );
    });
});

test.describe("a notice from the phone's sheet where it fills a 390×205 window, under a long title", () => {
    test.use({ viewport: { width: 390, height: 205 } });

    test("leaves the stars free to take a press while it shows", async ({
        page,
        tracking,
    }, info) => {
        test.setTimeout(150000);
        await openFilm(page, tracking, info, longTitle);
        const { panel, group, checked, ready } = filmRating(page, 390, false);
        await ready();
        await expect(panel.getByText(longTitle, { exact: true })).toBeVisible();
        // the sheet rises with an animation; read it once it has
        await panel.evaluate((sheet) =>
            Promise.all(sheet.getAnimations().map(({ finished }) => finished)),
        );
        const sheet = span(await box(panel));
        expect(sheet.top, "The sheet fills the window").toBeLessThanOrEqual(
            0.5,
        );
        expect(
            sheet.bottom,
            "The sheet fills the window",
        ).toBeGreaterThanOrEqual(204.5);
        const notice = await raiseNotice(page, panel);
        const star = group.getByRole("radio").nth(3);
        await star.scrollIntoViewIfNeeded();
        await holdNotice(page, notice);
        // the notice shows wholly in the window, at its top, where the sheet that fills the window leaves it no room
        await expect(notice).toBeInViewport({ ratio: 1 });
        expect(
            span(await box(notice)).top,
            "The notice sits at the window's top",
        ).toBeLessThanOrEqual(0.5);
        // a press well within the notice's life, which it takes only if the notice leaves the star free
        const bounds = await box(star);
        await star.click({
            position: { x: bounds.width * 0.75, y: bounds.height / 2 },
            timeout: 1800,
        });
        await expect(notice).toBeInViewport({ ratio: 1 });
        await expectFourthFilled(checked);
    });
});

test.describe("the phone's film pop-up", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("has its close button level with the title", async ({
        page,
        tracking,
    }, info) => {
        await page.goto(`/movie/${tracking.id}`);
        await page
            .getByRole("button", { name: "Mark, rate or log", exact: true })
            .click();
        const sheet = page.getByRole("dialog", {
            name: "Your film",
            exact: true,
        });
        const title = sheet.getByText(tracking.title, { exact: true });
        const close = sheet.getByRole("button", { name: "Close", exact: true });
        await expect(title).toBeVisible();
        // the scan waits until the sheet has finished opening
        await scanPage(page, info);
        const middle = ({ y, height }: { y: number; height: number }) =>
            y + height / 2;
        const button = await box(close);
        expect
            .soft(Math.abs(middle(button) - middle(await box(title))))
            .toBeLessThanOrEqual(1);
        expect
            .soft(button.y, "the button stays in the sheet")
            .toBeGreaterThanOrEqual((await box(sheet)).y);
    });
});
