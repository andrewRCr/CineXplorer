import type { Locator, Page, TestInfo } from "@playwright/test";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { submitLogin } from "./login";
import { boxOf, hasFocus, menuOpened } from "./page-geometry";
import { pageRoom } from "./phone-shell";
import { target } from "./target";
import {
    serveWatchlistCards,
    signInForWatchlist,
} from "./watchlist-cards-fixture";

test.use({ hasTouch: true, viewport: { width: 390, height: 500 } });
test.skip(
    target.name !== "local",
    "Controlled card geometry uses local catalogue fixtures",
);

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const scrollBy = (page: Page, distance: number) =>
    page.evaluate((top) => window.scrollBy(0, top), distance);

/** a phone's Watchlist, scrolled down a little so it can move either way */
async function openWatchlist(page: Page, info: TestInfo) {
    await serveWatchlistCards(page);
    await signInForWatchlist(page, info);
    await page.evaluate(() => window.scrollTo(0, 30));
    await expect.poll(() => scrollY(page)).toBe(30);
    return page.getByRole("button", {
        name: "Actions for Next Up film",
        exact: true,
    });
}

async function openMenu(page: Page, trigger: Locator, browserName: string) {
    // Playwright's WebKit fires no click after a tap whose pointerdown was cancelled, as the menu's button does
    if (browserName === "webkit") await trigger.click();
    else await trigger.tap();
    const menu = page.getByRole("menu");
    await menuOpened(menu);
    return menu;
}

test("a card's open menu closes once the page scrolls, with focus on its button and the page left alone", async ({
    page,
    browserName,
}, info) => {
    const trigger = await openWatchlist(page, info);
    const menu = await openMenu(page, trigger, browserName);
    await scanPage(page, info);

    // a nudge either way leaves it open, however many there are
    for (const nudge of [5, -10, 10]) {
        await scrollBy(page, nudge);
        await page.waitForTimeout(150);
        await expect(menu).toBeVisible();
    }
    await scrollBy(page, 4);
    await expect(menu).toBeHidden();
    await expect.poll(() => hasFocus(trigger)).toBe(true);

    // far enough that the button is off screen
    await openMenu(page, trigger, browserName);
    const before = await scrollY(page);
    await scrollBy(page, 400);
    await expect(menu).toBeHidden();
    await expect(trigger).not.toBeInViewport();
    await expect.poll(() => hasFocus(trigger)).toBe(true);
    await page.waitForTimeout(200);
    expect(await scrollY(page)).toBe(before + 400);
    await scanPage(page, info);
});

test("a card's open menu closes once its row is swiped, with focus on its button", async ({
    page,
    browserName,
}, info) => {
    await page.goto("/login?next=%2F");
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
    const trigger = page
        .getByRole("region", { name: "Popular in theaters", exact: true })
        .getByRole("button", { name: /^Actions for / })
        .nth(1);
    await trigger.evaluate((element) =>
        window.scrollBy(0, element.getBoundingClientRect().top - 200),
    );
    // the row, unsnapped so it rests wherever it is moved, as under a finger, and a little way along
    const row = await trigger.evaluateHandle((element) => {
        let row = element.parentElement;
        while (row && getComputedStyle(row).overflowX !== "auto")
            row = row.parentElement;
        if (!row) throw new Error("Expected the card in a row");
        row.style.scrollSnapType = "none";
        row.scrollLeft = 30;
        return row;
    });
    const swipe = (distance: number) =>
        row.evaluate((element, left) => {
            element.scrollLeft += left;
            return element.scrollLeft;
        }, distance);
    const menu = await openMenu(page, trigger, browserName);
    const before = await scrollY(page);

    for (const nudge of [5, -10, 10]) {
        await swipe(nudge);
        await page.waitForTimeout(150);
        await expect(menu).toBeVisible();
    }
    expect(await swipe(4)).toBe(39);
    await expect(menu).toBeHidden();
    await expect.poll(() => hasFocus(trigger)).toBe(true);
    await page.waitForTimeout(200);
    expect(await row.evaluate((element) => element.scrollLeft)).toBe(39);
    expect(await scrollY(page)).toBe(before);
    await scanPage(page, info);
});

test("a card's open menu stays through its own scroll and the window's resize", async ({
    page,
    browserName,
}, info) => {
    const trigger = await openWatchlist(page, info);
    const menu = await openMenu(page, trigger, browserName);
    const before = await scrollY(page);

    // too short for the whole menu, as beside a phone's keyboard
    await page.setViewportSize({ width: 390, height: 140 });
    await expect
        .poll(() =>
            menu.evaluate(
                (element) => element.scrollHeight - element.clientHeight,
            ),
        )
        .toBeGreaterThan(20);
    await expect(menu).toBeVisible();
    const scrolled = await menu.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
        return element.scrollTop;
    });
    expect(scrolled).toBeGreaterThan(20);
    await page.waitForTimeout(200);
    await expect(menu).toBeVisible();

    await page.setViewportSize({ width: 390, height: 560 });
    await page.waitForTimeout(200);
    await expect(menu).toBeVisible();
    expect(await scrollY(page)).toBe(before);
    await scanPage(page, info);
});

test("a finger scrolls the page on past the menu it closes", async ({
    page,
    browserName,
}, info) => {
    test.skip(browserName !== "chromium", "Drags a finger through Chromium");
    const trigger = await openWatchlist(page, info);
    const menu = await openMenu(page, trigger, browserName);
    const before = await scrollY(page);
    const session = await page.context().newCDPSession(page);
    const box = await boxOf(menu);
    const x = box.x + box.width / 2;
    const room = await pageRoom(page);
    const menuBottom = box.y + box.height;
    const from = Math.min(menuBottom + 60, room.bottom - 1);
    expect(from).toBeGreaterThan(Math.max(menuBottom, room.top));
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
        session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: y === undefined ? [] : [{ x, y }],
        });
    await touch("touchStart", from);
    for (let moved = 10; moved <= 60; moved += 10)
        await touch("touchMove", from - moved);
    await expect(menu).toBeHidden();
    const closedAt = await scrollY(page);
    expect(closedAt).toBeGreaterThan(before);
    for (let moved = 70; moved <= 160; moved += 10)
        await touch("touchMove", from - moved);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(closedAt + 60);
    await touch("touchEnd");
    await expect.poll(() => hasFocus(trigger)).toBe(true);
    await scanPage(page, info);
});
