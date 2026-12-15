import { setTimeout as delay } from "node:timers/promises";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { createMockUserMovieData } from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { test, expect } from "./fixtures";
import { submitLogin } from "./login";
import { target } from "./target";

const firstTitle = "Movie 1";
const secondTitle = "Movie 2";
const longTitle =
    "The Lighthouse at the Edge of the Northern Sea and the Letters Its Keeper Wrote to the People Who Had Left the Island Before the First Winter Storm";
// as long as a stored title can be, in capitals: taller than the room above or below a poster in a short window
const tallTitle =
    "Whispering Winds, Winding Waterways, Wandering Wraiths and the Wilderness Beyond the Mountains Where the Watchmen Waited Through Winter for the Wayward Wanderers Returning With Their Wounded and Weary Warriors Before the Wicked Winter Storm Swallowed Them".toUpperCase();
const immediate = { timeout: 250 };
const fade = { timeout: 300 };

test.skip(target.name !== "local", "Title tests use local list stubs");

function card(scope: Page | Locator, title: string) {
    return scope.getByRole("article", { name: title, exact: true });
}

function poster(scope: Page | Locator, title: string) {
    return card(scope, title)
        .getByRole("link", { name: title, exact: true })
        .first();
}

function tooltip(page: Page, title: string) {
    return page.getByRole("tooltip", {
        name: title,
        exact: true,
        includeHidden: true,
    });
}

function expectOpen(tip: Locator, options = immediate) {
    return expect(tip).toHaveAttribute("data-state", "open", options);
}

async function box(locator: Locator) {
    const bounds = await locator.boundingBox();
    if (!bounds) throw new Error("Expected a layout box");
    return bounds;
}

async function focusByKeyboard(page: Page, trigger: Locator) {
    await page.keyboard.press("Tab");
    await trigger.focus();
}

async function leaveCards(page: Page, milliseconds: number) {
    await page.mouse.move(1, 1);
    await delay(milliseconds);
}

async function expectScrollSettled(position: () => Promise<number>) {
    await expect
        .poll(async () => {
            const before = await position();
            await delay(150);
            return (await position()) === before;
        })
        .toBe(true);
}

async function openList(
    page: Page,
    info: TestInfo,
    path: "/browse" | "/watchlist",
    { signedIn = true, title = firstTitle } = {},
) {
    const nextUp = path === "/watchlist";
    const catalogue = moviePage(1, nextUp ? 14 : 39, null);
    catalogue.results = catalogue.results?.map((film, index) => ({
        ...film,
        title: index === 0 ? title : film.title,
        user_movie_data: createMockUserMovieData({
            tmdb_id: film.tmdb_id,
            user_on_watchlist: nextUp,
            user_next_up: nextUp,
        }),
    }));
    const url = nextUp
        ? "**/api/user-movie-data/movies?*"
        : "**/api/movies/browse**";
    await page.route(url, (route) => {
        const params = new URL(route.request().url()).searchParams;
        const later = nextUp && params.get("next_up") !== "true";
        return route.fulfill({
            json: later ? moviePage(1, 0, null) : catalogue,
        });
    });
    await page.goto(
        signedIn ? `/login?next=${encodeURIComponent(path)}` : path,
    );
    if (signedIn) {
        await page
            .getByLabel("Username or Email Address", { exact: true })
            .fill(target.username);
        await scanPage(page, info);
        await page
            .getByLabel("Password", { exact: true })
            .fill(target.password);
        await submitLogin(page, info, () =>
            page.getByRole("button", { name: "Login", exact: true }).click(),
        );
        await expect(page).toHaveURL(new URL(path, target.baseURL).href);
    }
    const scope = nextUp
        ? page.getByRole("region", { name: "Next Up", exact: true })
        : page;
    await expect(poster(scope, title)).toBeVisible();
    return scope;
}

for (const [name, path] of [
    ["Explore", "/browse"],
    ["Next Up", "/watchlist"],
] as const) {
    test(`${name} delays only the cold title hover`, async ({ page }, info) => {
        const scope = await openList(page, info, path);
        const first = tooltip(page, firstTitle);
        const second = tooltip(page, secondTitle);
        await poster(scope, firstTitle).hover();
        await page.waitForTimeout(1000);
        await expect(first).toBeHidden();
        await expectOpen(first, { timeout: 1000 });
        await expect(first).toHaveAttribute("data-side", "top");
        await expect(first.locator('[data-part="arrow"]')).toBeVisible();

        // stay off the cards past the tooltip's close and fade, within the shared one-second window
        await leaveCards(page, 400);
        await expect(first).toBeHidden();
        await poster(scope, secondTitle).hover();
        await expectOpen(second);

        await leaveCards(page, 1100);
        await card(scope, firstTitle)
            .getByRole("button", { name: "Watched", exact: true })
            .hover();
        const watched = tooltip(page, "Watched");
        await expectOpen(watched, { timeout: 800 });
        await leaveCards(page, 400);
        await expect(watched).toBeHidden();
        await poster(scope, secondTitle).hover();
        await expectOpen(second);

        await leaveCards(page, 1100);
        await focusByKeyboard(page, poster(scope, firstTitle));
        await expectOpen(first);
        await scanPage(page, info);
    });

    test(`${name} keeps a hovered title on blur`, async ({ page }, info) => {
        const scope = await openList(page, info, path);
        const trigger = poster(scope, firstTitle);
        const first = tooltip(page, firstTitle);
        await focusByKeyboard(page, trigger);
        await expectOpen(first);
        await trigger.hover();
        await first.hover();
        await expectOpen(first);

        const explore = page
            .getByRole("banner")
            .getByRole("link", { name: "Explore", exact: true });
        await explore.focus();
        await expect(explore).toBeFocused();
        await scanPage(page, info);
        await expectOpen(first);
        await page.keyboard.press("Escape");
        await expect(first).toBeHidden(fade);

        await page.mouse.move(1, 1);
        await focusByKeyboard(page, trigger);
        await expectOpen(first);
        await poster(scope, secondTitle).focus();
        await Promise.all([
            expectOpen(tooltip(page, secondTitle)),
            expect(first).toBeHidden(fade),
        ]);
    });
}

test("Explore waits again after Escape closes a title under the pointer", async ({
    page,
}, info) => {
    const scope = await openList(page, info, "/browse", { signedIn: false });
    const first = tooltip(page, firstTitle);
    const second = tooltip(page, secondTitle);
    await poster(scope, firstTitle).hover();
    await expectOpen(first, { timeout: 2000 });
    await first.hover();
    await page.keyboard.press("Escape");
    await expect(first).toBeHidden(fade);

    await leaveCards(page, 1100);
    await poster(scope, secondTitle).hover();
    await page.waitForTimeout(1000);
    await expect(second).toBeHidden();
    await expectOpen(second, { timeout: 1000 });
    await scanPage(page, info);
});

test("Explore waits again after the pointer moves onto a title Escape is closing", async ({
    page,
}, info) => {
    const scope = await openList(page, info, "/browse", { signedIn: false });
    const first = tooltip(page, firstTitle);
    const second = tooltip(page, secondTitle);
    await poster(scope, firstTitle).hover();
    await expectOpen(first, { timeout: 2000 });
    const title = await box(first);
    const middle = {
        x: title.x + title.width / 2,
        y: title.y + title.height / 2,
    };
    await page.keyboard.press("Escape");
    await page.mouse.move(middle.x, middle.y);
    // the pointer reached the title while it fades
    expect(
        await page.evaluate(
            ({ x, y }) =>
                document
                    .elementFromPoint(x, y)
                    ?.closest('[role="tooltip"]')
                    ?.getAttribute("data-state"),
            middle,
        ),
    ).toBe("closed");
    await expect(first).toBeHidden(fade);

    await leaveCards(page, 1200);
    await poster(scope, secondTitle).hover();
    await page.waitForTimeout(1000);
    await expect(second).toBeHidden();
    await expectOpen(second, { timeout: 1000 });
});

test("Explore keeps titles opening at once as the pointer moves from a closing title to its card's year", async ({
    page,
}, info) => {
    const scope = await openList(page, info, "/browse", { signedIn: false });
    const first = tooltip(page, firstTitle);
    await poster(scope, firstTitle).hover();
    await expectOpen(first, { timeout: 2000 });
    await first.hover();
    await page.keyboard.press("Escape");
    await card(scope, firstTitle).getByText("1981", { exact: true }).hover();
    await page.waitForTimeout(1200);
    await poster(scope, secondTitle).hover();
    await expectOpen(tooltip(page, secondTitle));
});

test("Explore keeps its title on Tab scroll", async ({ page }, info) => {
    await page.setViewportSize({ width: 1040, height: 460 });
    await openList(page, info, "/browse", { signedIn: false });
    const focusedCard = page
        .getByRole("article")
        .filter({ has: page.locator(":focus") });
    const link = focusedCard
        .getByRole("link")
        .first()
        .and(page.locator(":focus"));
    const position = () => page.evaluate(() => window.scrollY);
    for (let tab = 0; tab < 60; tab++) {
        const before = await position();
        await page.keyboard.press("Tab");
        if (!(await link.count()) || (await position()) <= before) continue;
        const title = await focusedCard.getAttribute("aria-label");
        if (!title) throw new Error("Missing focused card title");
        await expect(link).toBeInViewport();
        await expectScrollSettled(position);
        await expect(poster(page, title)).toBeFocused();
        await expectOpen(tooltip(page, title));
        await scanPage(page, info);
        return;
    }
    throw new Error("No Tab focused a poster and scrolled Explore");
});

test("Next Up keeps its title on Tab scroll", async ({ page }, info) => {
    const scope = await openList(page, info, "/watchlist");
    const next = scope.getByRole("button", { name: "Next films", exact: true });
    const row = scope.getByRole("list");
    const trigger = poster(scope, firstTitle);
    const focusedArrow = next.and(page.locator(":focus"));
    for (let tab = 0; tab < 40 && !(await focusedArrow.count()); tab++)
        await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
    await expect(trigger).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(trigger).not.toBeInViewport();
    const offset = () => row.evaluate((element) => element.scrollLeft);
    await expectScrollSettled(offset);
    await expect(next).toBeFocused();
    const before = await offset();
    await page.keyboard.press("Tab");
    await expect.poll(offset).toBeLessThan(before);
    await expect(trigger).toBeInViewport({ ratio: 0.75 });
    await expectScrollSettled(offset);
    await expect(trigger).toBeFocused();
    await expectOpen(tooltip(page, firstTitle));
    await scanPage(page, info);
});

for (const side of ["top", "bottom"] as const) {
    test(`the title stays open crossing at ${side}`, async ({ page }, info) => {
        await openList(page, info, "/browse", { signedIn: false });
        const trigger = poster(page, firstTitle);
        // the scroll's event comes a frame later, and reaching a poster before it would cancel the title's wait
        if (side === "bottom")
            await trigger.evaluate(
                (element) =>
                    new Promise<void>((resolve) => {
                        const top = element.getBoundingClientRect().top;
                        if (Math.abs(top) < 1) return resolve();
                        window.addEventListener("scroll", () => resolve(), {
                            once: true,
                        });
                        window.scrollBy(0, top);
                    }),
            );
        const from = await box(trigger);
        if (side === "bottom") expect(Math.abs(from.y)).toBeLessThanOrEqual(1);
        await page.mouse.move(
            from.x + from.width / 2,
            from.y + from.height * 0.75,
        );
        const tip = tooltip(page, firstTitle);
        await expectOpen(tip, { timeout: 2000 });
        await expect(tip).toHaveAttribute("data-side", side);
        const to = await box(tip);
        const left = Math.max(from.x, to.x);
        const right = Math.min(from.x + from.width, to.x + to.width);
        expect(right).toBeGreaterThan(left);
        // cross beside the arrow so the pointer spends time in the gap
        const x = left + (right - left) / 4;
        const start = side === "top" ? from.y : from.y + from.height;
        const end = side === "top" ? to.y + to.height : to.y;
        const direction = side === "top" ? -1 : 1;
        expect(direction * (end - start)).toBeGreaterThan(0);
        await page.mouse.move(x, start - direction * 3);
        for (const fraction of [0.2, 0.4, 0.6, 0.8]) {
            await page.mouse.move(x, start + (end - start) * fraction);
            await page.waitForTimeout(55);
            await expectOpen(tip);
        }
        await page.mouse.move(x, end + direction * 3);
        await expect(tip.and(page.locator(":hover"))).toBeVisible();
        await scanPage(page, info);
        await expectOpen(tip);
    });
}

for (const reducedMotion of ["reduce", "no-preference"] as const) {
    test(`200 ms title fades with ${reducedMotion}`, async ({ page }, info) => {
        await page.emulateMedia({ reducedMotion });
        await openList(page, info, "/browse", { signedIn: false });
        const samples = await page.evaluateHandle((title) => {
            const styles: Record<string, string[]> = {};
            document.addEventListener("animationstart", ({ target }) => {
                if (
                    !(target instanceof HTMLElement) ||
                    !target.matches('[role="tooltip"][data-state]') ||
                    target.textContent?.trim() !== title
                )
                    return;
                const { animationName, animationDuration } =
                    getComputedStyle(target);
                styles[target.dataset.state ?? ""] = [
                    animationName,
                    animationDuration,
                ];
            });
            return styles;
        }, firstTitle);
        await focusByKeyboard(page, poster(page, firstTitle));
        const tip = tooltip(page, firstTitle);
        await expectOpen(tip);
        await scanPage(page, info);
        await page.keyboard.press("Escape");
        await expect(tip).toBeHidden(fade);
        await expect
            .poll(() => samples.jsonValue())
            .toEqual({
                open: ["fade-in", "0.2s"],
                closed: ["fade-out", "0.2s"],
            });
        await samples.dispose();
    });
}

test("a long title wraps inside a 320px window", async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openList(page, info, "/browse", {
        signedIn: false,
        title: longTitle,
    });
    await focusByKeyboard(page, poster(page, longTitle));
    const tip = tooltip(page, longTitle);
    await expectOpen(tip);
    await expect(tip).toHaveText(longTitle);
    await expect(tip).toBeInViewport();
    const layout = await tip.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const lines = [];
        const range = document.createRange();
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent?.trim() || !node.parentElement) continue;
            range.selectNodeContents(node);
            for (const rect of Array.from(range.getClientRects())) {
                lines.push({
                    top: rect.top,
                    fontSize: getComputedStyle(node.parentElement).fontSize,
                    contained:
                        rect.left >= Math.max(0, bounds.left) - 1 &&
                        rect.right <= Math.min(innerWidth, bounds.right) + 1 &&
                        rect.top >= Math.max(0, bounds.top) - 1 &&
                        rect.bottom <= Math.min(innerHeight, bounds.bottom) + 1,
                });
            }
        }
        return lines;
    });
    expect(new Set(layout.map(({ top }) => top)).size).toBeGreaterThan(1);
    for (const line of layout)
        expect(line).toMatchObject({ fontSize: "12px", contained: true });
    await scanPage(page, info);
});

test("a long title shows whole in a window too short for it above or below its poster", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1040, height: 460 });
    await openList(page, info, "/browse", {
        signedIn: false,
        title: tallTitle,
    });
    const link = poster(page, tallTitle);
    await link.evaluate((element) =>
        element.scrollIntoView({ block: "center" }),
    );
    const frame = await box(link);
    const tip = tooltip(page, tallTitle);
    await link.hover();
    await expectOpen(tip, { timeout: 2000 });
    const title = await box(tip);
    // neither side of the poster has room for the title
    expect(title.height).toBeGreaterThan(frame.y);
    expect(title.height).toBeGreaterThan(460 - frame.y - frame.height);
    await expect(tip).toBeInViewport({ ratio: 1 });
});
