import type { Locator, Page } from "@playwright/test";
import { setTimeout as delay } from "node:timers/promises";
import { test, expect } from "./tracking-fixture";
import { signIn } from "./tracking-input";
import { scanPage } from "./axe";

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
