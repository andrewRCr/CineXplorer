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
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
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

for (const reducedMotion of ["no-preference", "reduce"] as const)
    test(`a mark shows in the menu, which closes, and then on the poster, with ${reducedMotion === "reduce" ? "reduced" : "full"} motion`, async ({
        page,
        browserName,
    }, info) => {
        await page.emulateMedia({ reducedMotion });
        const trigger = await openWatchlist(page, info);
        // the save is held, so no notice can say what the press did
        let release = () => {};
        const held = new Promise<void>((resolve) => (release = resolve));
        await page.route("**/api/user-movie-data/*", async (route) => {
            if (route.request().method() !== "PATCH") return route.fallback();
            await held;
            await route.abort();
        });
        const menu = await openMenu(page, trigger, browserName);
        const menuAnimation = await menu.evaluate(
            (element) => getComputedStyle(element).animationName,
        );
        if (reducedMotion === "reduce") expect(menuAnimation).toBe("none");
        else expect(menuAnimation).not.toBe("none");
        const like = menu.getByRole("menuitemcheckbox", { name: "Like" });
        await expect(like).not.toBeChecked();
        // by the finger's own events where WebKit's tap sends no click
        if (browserName === "webkit") await like.click();
        else await like.tap();
        await expect(like).toBeChecked();
        await expect(menu).toBeHidden();
        await expect.poll(() => hasFocus(trigger)).toBe(true);
        const badge = page
            .getByRole("article", { name: "Next Up film", exact: true })
            .getByText("Liked", { exact: true })
            .locator("..");
        await expect(badge).toBeVisible();
        const poster = page
            .getByRole("article", { name: "Next Up film", exact: true })
            .getByRole("link", { name: "Next Up film", exact: true });
        const [badgeBox, posterBox] = [await boxOf(badge), await boxOf(poster)];
        expect(badgeBox.x + badgeBox.width / 2).toBeCloseTo(
            posterBox.x + posterBox.width / 2,
            0,
        );
        expect(badgeBox.x).toBeGreaterThanOrEqual(posterBox.x);
        expect(
            await badge.evaluate((element) => element.getAnimations().length),
        ).toBe(reducedMotion === "reduce" ? 0 : 1);
        await expect(badge).toBeHidden();
        release();
    });

test("the keyboard's place in a card's menu shows, on a mark that is on too", async ({
    page,
}, info) => {
    const trigger = await openWatchlist(page, info);
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await menuOpened(menu);
    for (const name of ["Watched", "Like", "Watchlist"]) {
        const item = menu.getByRole("menuitemcheckbox", { name });
        if (name !== "Watched") await page.keyboard.press("ArrowDown");
        await expect(item).toHaveAttribute("data-highlighted", "");
        await expect(item).not.toHaveCSS(
            "background-color",
            "rgba(0, 0, 0, 0)",
        );
    }
    await scanPage(page, info);

    // the save is held, so the mark stays as it was pressed
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/user-movie-data/*", async (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        await held;
        await route.abort();
    });
    const background = (item: Locator) =>
        item.evaluate((element) => getComputedStyle(element).backgroundColor);
    const like = menu.getByRole("menuitemcheckbox", { name: "Like" });
    await page.keyboard.press("ArrowUp");
    await expect(like).toHaveAttribute("data-highlighted", "");
    const highlight = await background(like);
    await page.keyboard.press("Enter");
    await expect(like).toBeChecked();
    expect(await background(like)).toBe(highlight);
    await expect(menu).toBeHidden();
    release();
});

for (const [what, under] of [
    ["presses a second mark", "Watchlist"],
    ["follows no link outside it", "CineXplorer"],
] as const)
    test(`a finger down as a card's menu is about to close ${what}`, async ({
        page,
        browserName,
    }, info) => {
        test.skip(browserName !== "chromium", "Holds a finger in Chromium");
        const trigger = await openWatchlist(page, info);
        const address = page.url();
        // a save is never answered, so a mark stays as it was pressed
        await page.route("**/api/user-movie-data/*", (route) =>
            route.request().method() === "PATCH" ? undefined : route.fallback(),
        );
        const menu = await openMenu(page, trigger, browserName);
        const mark = (name: string) =>
            menu.getByRole("menuitemcheckbox", { name });
        const target =
            under === "Watchlist"
                ? mark(under)
                : page
                      .getByRole("banner")
                      .getByRole("link", { name: under, exact: true });
        const wasOn = await mark("Watchlist").isChecked();
        const box = await boxOf(target);
        const session = await page.context().newCDPSession(page);
        // keep automation delays out of the menu's close timer
        await page.clock.install();
        const now = await page.evaluate(() => Date.now());
        await page.clock.pauseAt(new Date(now + 1000));
        await mark("Like").tap();
        await expect(mark("Like")).toHaveAttribute("data-pressed", "");
        await page.clock.runFor(380);
        await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [
                { x: box.x + box.width / 2, y: box.y + box.height / 2 },
            ],
        });
        await page.keyboard.press("Shift");
        await page.clock.runFor(250);
        await session.send("Input.dispatchTouchEvent", {
            type: "touchEnd",
            touchPoints: [],
        });
        await page.clock.resume();
        if (under === "Watchlist") {
            await expect(mark("Watchlist")).toBeChecked({ checked: !wasOn });
            await expect(menu).toBeHidden();
        } else {
            await expect(menu).toBeHidden();
            await page.waitForTimeout(300);
        }
        expect(page.url()).toBe(address);
        await expect.poll(() => hasFocus(trigger)).toBe(true);
    });

test("a tap outside a card's open menu only closes it, whatever is under the finger", async ({
    page,
    browserName,
}, info) => {
    const trigger = await openWatchlist(page, info);
    const address = page.url();
    const wordmark = page
        .getByRole("banner")
        .getByRole("link", { name: "CineXplorer", exact: true });
    const poster = page
        .getByRole("link", { name: "Next Up film", exact: true })
        .first();
    for (const under of [poster, wordmark]) {
        const menu = await openMenu(page, trigger, browserName);
        const box = await boxOf(under);
        const menuBox = await boxOf(menu);
        // a place on it that the menu leaves clear
        const place = [
            { x: box.x + 6, y: box.y + box.height - 6 },
            { x: box.x + 6, y: box.y + 6 },
        ].find(
            ({ x, y }) =>
                x < menuBox.x ||
                x > menuBox.x + menuBox.width ||
                y < menuBox.y ||
                y > menuBox.y + menuBox.height,
        );
        if (!place) throw new Error("The menu covers what is to be tapped");
        await page.touchscreen.tap(place.x, place.y);
        await expect(menu).toBeHidden();
        await expect.poll(() => hasFocus(trigger)).toBe(true);
        await page.waitForTimeout(200);
        expect(page.url()).toBe(address);
        await scanPage(page, info);
    }

    // the same tap with the menu closed follows the link
    const box = await boxOf(poster);
    await page.touchscreen.tap(box.x + 6, box.y + box.height - 6);
    await expect(page).not.toHaveURL(address);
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
