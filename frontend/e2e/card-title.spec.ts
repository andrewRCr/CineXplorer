import { setTimeout as delay } from "node:timers/promises";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import {
    createMockMoviePage,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { test, expect } from "./fixtures";
import { submitLogin } from "./login";
import {
    boxOf,
    centerInWindow,
    focused,
    hasFocus,
    paintsAt,
    textLines,
    tooltipArrow,
    tooltipFades,
    underPointer,
} from "./page-geometry";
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
    {
        signedIn = true,
        title = firstTitle,
        parkAt,
    }: {
        signedIn?: boolean;
        title?: string;
        /** where the mouse comes to rest before the app's scripts run, so the page loads under it */
        parkAt?: { x: number; y: number };
    } = {},
) {
    const nextUp = path === "/watchlist";
    const catalogue = moviePage(1, nextUp ? 14 : 39, null);
    catalogue.results = catalogue.results.map((film, index) => ({
        ...film,
        title: index === 0 ? title : film.title,
        ...(nextUp ? { poster_path: null, runtime: 100 } : {}),
        // an anonymous catalogue read carries no personal records
        user_movie_data: signedIn
            ? createMockUserMovieData({
                  tmdb_id: film.tmdb_id,
                  user_on_watchlist: nextUp,
                  user_next_up: nextUp,
              })
            : null,
    }));
    const url = nextUp
        ? "**/api/user-movie-data/movies?*"
        : "**/api/movies/browse**";
    await page.route(url, (route) => {
        const params = new URL(route.request().url()).searchParams;
        const later = nextUp && params.get("next_up") !== "true";
        return route.fulfill({
            json: nextUp
                ? createMockMoviePage(later ? [] : catalogue.results)
                : catalogue,
        });
    });
    const destination = signedIn
        ? `/login?next=${encodeURIComponent(path)}`
        : path;
    if (parkAt) {
        const requested = gate();
        const scripts = gate();
        await page.route("**/*", async (route) => {
            if (route.request().resourceType() === "script") {
                requested.release();
                await scripts.wait;
            }
            return route.fallback();
        });
        const loading = page.goto(destination);
        await requested.wait;
        await page.mouse.move(parkAt.x, parkAt.y);
        scripts.release();
        await loading;
    } else await page.goto(destination);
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
    // a real pointer is seen somewhere before it moves onto a card, where a test's hover jumps in one event
    if (!parkAt) await page.mouse.move(1, 1);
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
        await expect(tooltipArrow(first)).toBeVisible();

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

for (const from of ["poster", "title"] as const) {
    test(`Explore keeps a title that keyboard focus reaches under the pointer once the pointer leaves the ${from}`, async ({
        page,
    }, info) => {
        const scope = await openList(page, info, "/browse", {
            signedIn: false,
        });
        const trigger = poster(scope, firstTitle);
        const first = tooltip(page, firstTitle);
        await trigger.hover();
        await expectOpen(first, { timeout: 2000 });
        if (from === "title") await first.hover();
        await focusByKeyboard(page, trigger);
        await expect(trigger).toBeFocused();

        // past the close delay and the fade
        await leaveCards(page, 450);
        await expectOpen(first);
        await scanPage(page, info);

        if (from === "poster") {
            await page
                .getByRole("banner")
                .getByRole("link", { name: "Explore", exact: true })
                .focus();
        } else {
            await page.keyboard.press("Escape");
        }
        await expect(first).toBeHidden(fade);
    });
}

test("Explore keeps a keyboard-focused title once the pointer crosses its poster and leaves", async ({
    page,
}, info) => {
    const scope = await openList(page, info, "/browse", { signedIn: false });
    const trigger = poster(scope, firstTitle);
    const first = tooltip(page, firstTitle);
    await focusByKeyboard(page, trigger);
    await expectOpen(first);
    await trigger.hover();
    // past the close delay and the fade
    await leaveCards(page, 450);
    await expectOpen(first);
    await scanPage(page, info);
});

test("Explore keeps a keyboard-focused title through a scroll after the pointer crosses it and returns", async ({
    page,
}, info) => {
    const scope = await openList(page, info, "/browse", { signedIn: false });
    const trigger = poster(scope, firstTitle);
    const first = tooltip(page, firstTitle);
    await focusByKeyboard(page, trigger);
    await expectOpen(first);
    await trigger.hover();
    await first.hover();
    await page.waitForTimeout(400);
    await trigger.hover();
    await page.waitForTimeout(500);
    await page.mouse.wheel(0, 5);
    // past the close delay and the fade
    await page.waitForTimeout(450);
    await expect(trigger).toBeFocused();
    await expectOpen(first);
    await scanPage(page, info);
});

test("Explore hands a keyboard-focused title to a control's tooltip under the pointer", async ({
    page,
}, info) => {
    const scope = await openList(page, info, "/browse");
    const trigger = poster(scope, firstTitle);
    const first = tooltip(page, firstTitle);
    await focusByKeyboard(page, trigger);
    await expectOpen(first);
    await trigger.hover();
    const control = card(scope, firstTitle).getByRole("button", {
        name: "Watched",
        exact: true,
    });
    await control.hover();
    await expectOpen(tooltip(page, "Watched"), { timeout: 800 });
    await expect(first).toBeHidden(fade);
    // the title stays shut while the control's tooltip shows, and leaves the control to the pointer
    await page.waitForTimeout(400);
    await expect(first).toBeHidden();
    const box = await boxOf(control);
    expect(
        await paintsAt(control, {
            x: box.x + box.width / 2,
            y: box.y + box.height / 2,
        }),
    ).toBe(true);
    await expect(trigger).toBeFocused();
    await scanPage(page, info);
});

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
    const title = await boxOf(first);
    const middle = {
        x: title.x + title.width / 2,
        y: title.y + title.height / 2,
    };
    await page.keyboard.press("Escape");
    await page.mouse.move(middle.x, middle.y);
    // the pointer reached the title while it fades
    expect(await paintsAt(first, middle)).toBe(true);
    expect(await first.getAttribute("data-state")).toBe("closed");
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

test("Escape finishes a title's exit fade when it interrupts the entrance", async ({
    page,
}, info) => {
    const scope = await openList(page, info, "/browse", { signedIn: false });
    const fades = await page.evaluateHandle((title) => {
        const events: string[] = [];
        for (const type of [
            "animationstart",
            "animationend",
            "animationcancel",
        ] as const) {
            document.addEventListener(
                type,
                (event) => {
                    const node = event.target;
                    if (
                        !(node instanceof HTMLElement) ||
                        node.getAttribute("role") !== "tooltip" ||
                        node.textContent?.trim() !== title
                    )
                        return;
                    events.push(`${type}:${event.animationName}`);
                    if (
                        type === "animationstart" &&
                        event.animationName === "fade-in"
                    ) {
                        // close on the next frame, while the entrance is still running
                        requestAnimationFrame(() => {
                            node.dispatchEvent(
                                new KeyboardEvent("keydown", {
                                    key: "Escape",
                                    bubbles: true,
                                }),
                            );
                        });
                    }
                },
                { capture: true },
            );
        }
        return events;
    }, firstTitle);

    await poster(scope, firstTitle).hover();
    await expect
        .poll(() => fades.jsonValue())
        .toContain("animationstart:fade-in");
    await expect(tooltip(page, firstTitle)).toBeHidden(fade);
    expect(await fades.jsonValue()).toContain("animationend:fade-out");
    await fades.dispose();
});

test("Explore keeps its title on Tab scroll", async ({ page }, info) => {
    await page.setViewportSize({ width: 1040, height: 460 });
    await openList(page, info, "/browse", { signedIn: false });
    const focusedCard = page
        .getByRole("article")
        .filter({ has: focused(page) });
    const link = focusedCard.getByRole("link").first();
    const position = () => page.evaluate(() => window.scrollY);
    for (let tab = 0; tab < 60; tab++) {
        const before = await position();
        await page.keyboard.press("Tab");
        if (
            !(await link.count()) ||
            !(await hasFocus(link)) ||
            (await position()) <= before
        )
            continue;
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

test("Explore keeps its title when a Tab scroll brings another poster under a resting pointer", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1040, height: 460 });
    await openList(page, info, "/browse", { signedIn: false });
    const position = () => page.evaluate(() => window.scrollY);
    await page.mouse.move(418, 280);
    await focusByKeyboard(page, poster(page, "Movie 6"));
    await expectOpen(tooltip(page, "Movie 6"));
    const before = await position();
    await page.keyboard.press("Tab");
    const next = poster(page, "Movie 7");
    await expect(next).toBeFocused();
    await expectScrollSettled(position);
    expect(await position()).toBeGreaterThan(before);
    // the scroll left the resting pointer over another poster
    expect(await underPointer(poster(page, "Movie 9"))).toBe(true);
    // past any title's opening, the close delay and the fade
    await page.waitForTimeout(450);
    await expectOpen(tooltip(page, "Movie 7"));
    await expect(tooltip(page, "Movie 9")).toBeHidden();
    await scanPage(page, info);
});

test("Explore keeps its title when a Tab scroll brings another poster under a mouse resting since the page loaded", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1040, height: 460 });
    await openList(page, info, "/browse", {
        signedIn: false,
        parkAt: { x: 418, y: 280 },
    });
    // the page drew under a mouse that hasn't moved since: past the first wait, nothing has opened
    await page.waitForTimeout(2000);
    expect(await page.getByRole("tooltip").count()).toBe(0);
    const position = () => page.evaluate(() => window.scrollY);
    await focusByKeyboard(page, poster(page, "Movie 6"));
    await expectOpen(tooltip(page, "Movie 6"));
    const before = await position();
    await page.keyboard.press("Tab");
    await expect(poster(page, "Movie 7")).toBeFocused();
    await expectScrollSettled(position);
    expect(await position()).toBeGreaterThan(before);
    expect(await underPointer(poster(page, "Movie 9"))).toBe(true);
    // past any title's opening, the close delay and the fade
    await page.waitForTimeout(450);
    await expectOpen(tooltip(page, "Movie 7"));
    await expect(tooltip(page, "Movie 9")).toBeHidden();
    await scanPage(page, info);
});

test("Explore keeps a title open under the pointer when Tab reaches its poster and scrolls it into view", async ({
    page,
    browserName,
}, info) => {
    await page.setViewportSize({ width: 1040, height: 460 });
    await openList(page, info, "/browse", { signedIn: false });
    const position = () => page.evaluate(() => window.scrollY);
    await focusByKeyboard(page, poster(page, "Movie 6"));
    await expectOpen(tooltip(page, "Movie 6"));
    await page.keyboard.press("Escape");
    // Movie 7 starts the next row, its top just inside the window's foot
    await page.evaluate(() => window.scrollTo(0, 96));
    await expectScrollSettled(position);
    const next = poster(page, "Movie 7");
    const frame = await boxOf(next);
    await page.mouse.move(frame.x + 55, frame.y + 10);
    const title = tooltip(page, "Movie 7");
    await expectOpen(title, { timeout: 2000 });
    const before = await position();
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
    await expectScrollSettled(position);
    // Firefox scrolls no part-shown element into view as it takes focus
    if (browserName !== "firefox")
        expect(await position()).toBeGreaterThan(before);
    expect(await underPointer(next)).toBe(true);
    // past the close delay and the fade
    await page.waitForTimeout(450);
    await expectOpen(title);
    await scanPage(page, info);
});

test("Explore keeps a keyboard-focused title when a scroll brings a control under a resting pointer", async ({
    page,
}, info) => {
    await openList(page, info, "/browse");
    const position = () => page.evaluate(() => window.scrollY);
    const first = tooltip(page, firstTitle);
    // two rows below the first poster, in its column
    const control = card(page, "Movie 15").getByRole("button", {
        name: "Watched",
        exact: true,
    });
    const firstCard = await boxOf(card(page, firstTitle));
    const target = await boxOf(control);
    expect(target.x).toBeGreaterThan(firstCard.x);
    expect(target.x).toBeLessThan(firstCard.x + firstCard.width);
    await focusByKeyboard(page, poster(page, firstTitle));
    await expectOpen(first);
    // the pointer rests in the gap below the first row, over the control's column
    const rest = {
        x: target.x + target.width / 2,
        y: firstCard.y + firstCard.height + 10,
    };
    await page.mouse.move(rest.x, rest.y);
    await page.waitForTimeout(200);
    await expectOpen(first);
    await page.mouse.wheel(0, target.y + target.height / 2 - rest.y);
    await expectScrollSettled(position);
    expect(await underPointer(control)).toBe(true);
    // past any name's opening, the title's close delay and its fade
    await page.waitForTimeout(450);
    // read once: a name that opened and closed again in the wait would pass a retried check
    expect(await tooltip(page, "Watched").isVisible()).toBe(false);
    await expectOpen(first);
    await scanPage(page, info);
});

test("Explore keeps a keyboard-focused title when a scroll brings its poster under the pointer resting on it", async ({
    page,
}, info) => {
    await openList(page, info, "/browse");
    const position = () => page.evaluate(() => window.scrollY);
    const link = poster(page, firstTitle);
    const first = tooltip(page, firstTitle);
    await focusByKeyboard(page, link);
    await expectOpen(first);
    await expect(first).toHaveAttribute("data-side", "top");
    const [title, frame] = await Promise.all([boxOf(first), boxOf(link)]);
    // the pointer rests on the title, above its poster
    const rest = {
        x: title.x + title.width / 2,
        y: title.y + title.height / 2,
    };
    await page.mouse.move(rest.x, rest.y);
    await expect.poll(() => underPointer(first)).toBe(true);
    await page.mouse.wheel(0, Math.ceil(frame.y - rest.y + 28));
    await expectScrollSettled(position);
    expect(await underPointer(link)).toBe(true);
    // past the close delay and the fade
    await page.waitForTimeout(450);
    await expect(link).toBeFocused();
    await expectOpen(first);
    await scanPage(page, info);
});

for (const over of ["poster", "control"] as const) {
    test(`Next Up cancels a place with one Escape while the pointer shows the card's ${over === "poster" ? "title" : "control's name"}`, async ({
        page,
    }, info) => {
        const moves: string[] = [];
        await page.route("**/api/user-movie-data/*/place", (route) => {
            moves.push(route.request().url());
            return route.fulfill({
                status: 429,
                json: { detail: "Please retry later" },
            });
        });
        const scope = await openList(page, info, "/watchlist");
        const film = card(scope, firstTitle);
        await film.getByRole("button", { name: /^Place of / }).click();
        const field = film.getByRole("textbox", { name: /^Place of / });
        await expect(field).toBeFocused();
        await page.keyboard.type("3");
        // the pointer drifts onto the card while the number is typed
        const shown =
            over === "poster"
                ? tooltip(page, firstTitle)
                : tooltip(page, "Watched");
        await (
            over === "poster"
                ? poster(scope, firstTitle)
                : film.getByRole("button", { name: "Watched", exact: true })
        ).hover();
        await expectOpen(shown, { timeout: 2000 });
        await expect(field).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(shown).toBeHidden(fade);
        await expect(field).toHaveCount(0);
        await page.keyboard.press("Tab");
        await page.waitForTimeout(300);
        expect(moves).toEqual([]);
        await scanPage(page, info);
    });
}

test("Next Up keeps its title on Tab scroll", async ({ page }, info) => {
    const scope = await openList(page, info, "/watchlist");
    const next = scope.getByRole("button", { name: "Next films", exact: true });
    const row = scope.getByRole("list");
    const trigger = poster(scope, firstTitle);
    for (let tab = 0; tab < 40 && !(await hasFocus(next)); tab++)
        await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
    await expect(trigger).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(trigger).not.toBeInViewport();
    const offset = () => row.evaluate((element) => element.scrollLeft);
    await expectScrollSettled(offset);
    await expect(next).toBeFocused();
    const before = await offset();
    // Firefox stops first on the row's scroll container, as on any scrollable region
    for (let tab = 0; tab < 2 && !(await hasFocus(trigger)); tab++)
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
        const from = await boxOf(trigger);
        if (side === "bottom") expect(Math.abs(from.y)).toBeLessThanOrEqual(1);
        await page.mouse.move(
            from.x + from.width / 2,
            from.y + from.height * 0.75,
        );
        const tip = tooltip(page, firstTitle);
        await expectOpen(tip, { timeout: 2000 });
        await expect(tip).toHaveAttribute("data-side", side);
        const to = await boxOf(tip);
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
        await page.mouse.move(x, start + direction * 2);
        await page.waitForTimeout(400);
        await expectOpen(tip);
        for (const fraction of [0.2, 0.4, 0.6, 0.8]) {
            await page.mouse.move(x, start + (end - start) * fraction);
            await page.waitForTimeout(55);
            await expectOpen(tip);
        }
        await page.mouse.move(x, end + direction * 3);
        await expect(tip).toBeVisible();
        await expect.poll(() => underPointer(tip)).toBe(true);
        await scanPage(page, info);
        await expectOpen(tip);
    });
}

for (const reducedMotion of ["reduce", "no-preference"] as const) {
    test(`200 ms title fades with ${reducedMotion}`, async ({ page }, info) => {
        await page.emulateMedia({ reducedMotion });
        await openList(page, info, "/browse", { signedIn: false });
        const samples = await tooltipFades(page, firstTitle);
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
    const [layout, bounds, viewport] = await Promise.all([
        textLines(tip),
        boxOf(tip),
        page.evaluate(() => ({ width: innerWidth, height: innerHeight })),
    ]);
    expect(new Set(layout.map(({ top }) => top)).size).toBeGreaterThan(1);
    for (const line of layout) {
        expect(line.fontSize).toBe("12px");
        expect(line.left).toBeGreaterThanOrEqual(Math.max(0, bounds.x) - 1);
        expect(line.right).toBeLessThanOrEqual(
            Math.min(viewport.width, bounds.x + bounds.width) + 1,
        );
        expect(line.top).toBeGreaterThanOrEqual(Math.max(0, bounds.y) - 1);
        expect(line.bottom).toBeLessThanOrEqual(
            Math.min(viewport.height, bounds.y + bounds.height) + 1,
        );
    }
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
    await centerInWindow(link);
    const frame = await boxOf(link);
    const tip = tooltip(page, tallTitle);
    await link.hover();
    await expectOpen(tip, { timeout: 2000 });
    const title = await boxOf(tip);
    // neither side of the poster has room for the title
    expect(title.height).toBeGreaterThan(frame.y);
    expect(title.height).toBeGreaterThan(460 - frame.y - frame.height);
    await expect(tip).toBeInViewport({ ratio: 1 });
});

test("Escape closes a title over its poster with the pointer resting where they overlap", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1040, height: 460 });
    await openList(page, info, "/browse", {
        signedIn: false,
        title: tallTitle,
    });
    const link = poster(page, tallTitle);
    await centerInWindow(link);
    await expectScrollSettled(() => page.evaluate(() => window.scrollY));
    const frame = await boxOf(link);
    const tip = tooltip(page, tallTitle);
    await page.mouse.move(
        frame.x + frame.width / 2,
        frame.y + frame.height / 2,
    );
    await expectOpen(tip, { timeout: 2000 });
    const title = await boxOf(tip);
    const overlap = {
        x: frame.x + frame.width / 2,
        y:
            (frame.y +
                Math.min(frame.y + frame.height, title.y + title.height)) /
            2,
    };
    expect(overlap.y).toBeLessThan(title.y + title.height);
    await page.mouse.move(overlap.x, overlap.y);
    await page.waitForTimeout(400);
    await expectOpen(tip);
    await page.keyboard.press("Escape");
    // past the fade, and any reopening the poster's exposure could start
    await page.waitForTimeout(450);
    await expect(tip).toBeHidden();
    expect(await paintsAt(link, overlap)).toBe(true);
    await scanPage(page, info);
    // the mouse drifts during the press, and the title stays out of the click's way
    await page.mouse.down();
    await page.mouse.move(overlap.x + 3, overlap.y);
    await page.waitForTimeout(150);
    await page.mouse.up();
    await expect(page).toHaveURL(/\/movie\/1\b/);
});
