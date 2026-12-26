import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { moviePage } from "./catalogue";
import { serveFilmImages } from "./film-images";
import {
    id,
    serveStill,
    signIn,
    supplyWatchlist,
    watchlistFilm,
} from "./home-watchlist-fixture";
import { signInForWatchlist } from "./watchlist-cards-fixture";
import { createMockUserMovieData } from "../tests/mocks/movieData";
import { ancestor, boxOf, menuOpened } from "./page-geometry";
import { firstWholeRowItem, isWholeRowItem } from "./row-focus-geometry";
import { tabTo } from "./tracking-input";
import { target } from "./target";

test.skip(
    target.name !== "local",
    "Uses synthetic watchlist and catalogue films",
);

function films(count: number) {
    return Array.from({ length: count }, (_, index) => ({
        ...watchlistFilm(`Card ${index + 1}`, false, id + index),
        backdrop_path: null,
    }));
}

for (const name of ["Your watchlist", "Next Up"]) {
    test(`keeps a clipped ${name} paging arrow's blocked click off the film controls`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        if (name === "Your watchlist") {
            await supplyWatchlist(page, () => films(8));
            await signIn(page, info);
        } else {
            const catalogue = moviePage(1, 8, null);
            const ranked = (catalogue.results ?? []).map((film) => ({
                ...film,
                user_movie_data: createMockUserMovieData({
                    tmdb_id: film.tmdb_id,
                    user_on_watchlist: true,
                    user_next_up: true,
                }),
            }));
            await page.route("**/api/user-movie-data/movies?*", (route) => {
                const nextUp =
                    new URL(route.request().url()).searchParams.get(
                        "next_up",
                    ) === "true";
                return route.fulfill({
                    json: {
                        ...catalogue,
                        results: nextUp ? ranked : [],
                        total_results: nextUp ? ranked.length : 0,
                    },
                });
            });
            await signInForWatchlist(page, info);
        }
        const writes: string[] = [];
        await page.route("**/api/user-movie-data/**", (route) => {
            if (route.request().method() !== "PATCH") return route.fallback();
            writes.push(route.request().method());
            return route.fulfill({
                status: 409,
                json: { detail: "Unexpected list change" },
            });
        });

        const row = page.getByRole("region", { name, exact: true });
        const next = row.getByRole("button", {
            name: "Next films",
            exact: true,
        });
        const list = row.getByRole("list");
        await expect(next).toBeVisible();
        await next.evaluate((button) => {
            const rect = button.getBoundingClientRect();
            window.scrollBy(0, rect.y + rect.height / 2 - 95);
        });
        const bounds = await boxOf(next);
        const click = () =>
            page.mouse.click(
                bounds.x + bounds.width / 2 + 10,
                bounds.y + bounds.height / 2,
            );
        const before = await page.evaluate(() => window.scrollY);
        const url = page.url();
        await page.evaluate(() => {
            document.addEventListener("transitionrun", ({ target }) => {
                if (target instanceof Element)
                    for (const animation of target.getAnimations())
                        animation.pause();
            });
        });
        await click();
        await expect(next).toHaveCount(0);
        const first = await firstWholeRowItem(list);
        await expect(first.getByRole("link").first()).toBeFocused();
        await click();
        await expect(page).toHaveURL(url);
        expect(writes).toEqual([]);
        expect(await page.evaluate(() => window.scrollY)).toBe(before);
        await page.evaluate(() => {
            for (const animation of document.getAnimations()) {
                if (animation.playState === "paused") animation.finish();
            }
        });
        await scanPage(page, info);
    });
}

test("keeps the previous film in view when Tab reverses a poster reveal", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await supplyWatchlist(page, () => films(12));
    await signIn(page, info);

    const list = page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("list");
    const items = list.getByRole("listitem");
    const third = items
        .nth(2)
        .getByRole("link", { name: "Card 3", exact: true });
    const second = items.nth(1);
    await tabTo(page, third);
    await page.evaluate(async () => {
        for (let frame = 0; frame < 5; frame++) {
            await new Promise(requestAnimationFrame);
        }
    });
    await page.keyboard.press("Shift+Tab");
    await expect
        .poll(() =>
            second.evaluate((item) => item.contains(document.activeElement)),
        )
        .toBe(true);
    await list.evaluate(async (element) => {
        let previous = element.scrollLeft;
        let stillFrames = 0;
        while (stillFrames < 12) {
            await new Promise(requestAnimationFrame);
            const current = element.scrollLeft;
            stillFrames = previous === current ? stillFrames + 1 : 0;
            previous = current;
        }
    });
    await expect.poll(() => isWholeRowItem(list, second)).toBe(true);
    await scanPage(page, info);
});

for (const direction of ["Next", "Previous"]) {
    test(`keeps a held Enter from opening a film after paging ${direction}`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await supplyWatchlist(page, () => films(8));
        await signIn(page, info);

        const row = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        const list = row.getByRole("list");
        const arrow = row.getByRole("button", {
            name: `${direction} films`,
            exact: true,
        });
        if (direction === "Previous") {
            await list.evaluate((element) =>
                element.scrollTo({
                    left: element.scrollWidth,
                    behavior: "instant",
                }),
            );
        }
        await arrow.focus();
        await expect(arrow).toBeFocused();
        const original = page.url();
        await page.keyboard.down("Enter");
        try {
            await expect(arrow).toHaveCount(0);
            const link = (await firstWholeRowItem(list))
                .getByRole("link")
                .first();
            await expect(link).toBeFocused();
            await page.keyboard.down("Enter");
            await page.evaluate(
                () =>
                    new Promise<void>((resolve) =>
                        requestAnimationFrame(() =>
                            requestAnimationFrame(() => resolve()),
                        ),
                    ),
            );
            await expect(page).toHaveURL(original);
            await expect(link).toBeFocused();
        } finally {
            await page.keyboard.up("Enter");
        }
        const link = (await firstWholeRowItem(list)).getByRole("link").first();
        const destination = await link.getAttribute("href");
        if (!destination) throw new Error("Expected a film destination");
        await scanPage(page, info);
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(new URL(destination, original).href);
    });
}

test("does not resume an interrupted arrow handoff on a later wheel scroll", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await supplyWatchlist(page, () => films(8));
    await signIn(page, info);

    const row = page.getByRole("region", {
        name: "Your watchlist",
        exact: true,
    });
    const list = row.getByRole("list");
    const next = row.getByRole("button", { name: "Next films", exact: true });
    await next.focus();
    await next.evaluate(
        (button, element) => {
            if (!element) throw new Error("Expected the poster row");
            const observer = new MutationObserver(() => {
                if (!button.hasAttribute("inert")) return;
                observer.disconnect();
                requestAnimationFrame(() => {
                    element.scrollTo({ left: 0, behavior: "instant" });
                    element.setAttribute("data-test-reversed", "true");
                });
            });
            observer.observe(button, {
                attributes: true,
                attributeFilter: ["inert"],
            });
        },
        await list.elementHandle(),
    );

    await page.keyboard.press("Enter");
    await expect(list).toHaveAttribute("data-test-reversed", "true");
    await expect(next).toBeVisible();
    expect(await settledOffset(list)).toBeLessThan(1);
    const heading = await boxOf(
        row.getByRole("heading", { name: "Your watchlist", exact: true }),
    );
    await page.mouse.click(heading.x - 12, heading.y + heading.height / 2);
    const bodyFocused = () =>
        page.evaluate(() => document.activeElement === document.body);
    await expect.poll(bodyFocused).toBe(true);
    const before = await page.evaluate(() => window.scrollY);
    const bounds = await boxOf(list);
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 35);
    await page.mouse.wheel(1000, 0);
    await expect(next).toHaveCount(0);
    await settledOffset(list);
    await expect.poll(bodyFocused).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await scanPage(page, info);
});

for (const leftRow of [false, true]) {
    test(`shorter viewport ${leftRow ? "respects a scroll away from" : "keeps in view"} the focused poster`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await serveStill(page);
        await supplyWatchlist(page, () => [
            watchlistFilm("Featured film", false, id - 1),
            ...films(8),
        ]);
        await signIn(page, info);
        const row = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        const list = row.getByRole("list");
        const next = row.getByRole("button", {
            name: "Next films",
            exact: true,
        });
        await next.focus();
        await page.keyboard.press("Enter");
        await expect(next).toHaveCount(0);
        const link = (await firstWholeRowItem(list)).getByRole("link").first();
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport();
        if (leftRow) {
            await list.evaluate((element) =>
                window.scrollTo({
                    top:
                        window.scrollY +
                        element.getBoundingClientRect().bottom +
                        80,
                }),
            );
            await expect(link).not.toBeInViewport();
        }
        await page.setViewportSize({ width: 768, height: 410 });
        await settledOffset(list);
        await expect(link).toBeFocused();
        if (leftRow) await expect(link).not.toBeInViewport();
        else await expect(link).toBeInViewport();
        await scanPage(page, info);
    });
}

async function settledOffset(list: Locator) {
    return list.evaluate(async (element) => {
        let previous = element.scrollLeft;
        let stillFrames = 0;
        while (stillFrames < 12) {
            await new Promise(requestAnimationFrame);
            const current = element.scrollLeft;
            stillFrames = previous === current ? stillFrames + 1 : 0;
            previous = current;
        }
        return previous;
    });
}

async function supplyPopularFilms(page: Page) {
    await serveFilmImages(page);
    await page.route(/\/api\/movies\/now-playing(?:\?|$)/, (route) =>
        route.fulfill({ json: moviePage(1, 16, null) }),
    );
    return page
        .getByRole("region", { name: "Popular in theaters", exact: true })
        .getByRole("list");
}

test.describe("phone card menu", () => {
    test.use({ hasTouch: true });

    test("keeps a horizontal scroll that closes the first poster's menu", async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        const list = await supplyPopularFilms(page);
        await signIn(page, info);

        const first = list.getByRole("listitem").first();
        const trigger = first.getByRole("button", {
            name: "Actions for Movie 1",
            exact: true,
        });
        await trigger.focus();
        await page.keyboard.press("Enter");
        const menu = page.getByRole("menu");
        await menuOpened(menu);
        const { x, y, width } = await boxOf(list);
        const before = await settledOffset(list);
        await page.mouse.move(x + width * 0.7, y + 30);
        await page.mouse.wheel(340, 0);

        await expect(menu).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(await settledOffset(list)).toBeGreaterThan(before + 100);
        await expect.poll(() => isWholeRowItem(list, first)).toBe(false);
        await scanPage(page, info);
    });
});

test("finishes a keyboard reveal when the poster row narrows mid-scroll", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await supplyWatchlist(page, () => films(12));
    await signIn(page, info);

    const list = page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("list");
    const item = list.getByRole("listitem").nth(2);
    const link = item.getByRole("link", { name: "Card 3", exact: true });
    const oldWidth = (await boxOf(list)).width;
    await list.evaluate(
        (element, { card, wrapper }) => {
            if (!wrapper || !card)
                throw new Error("Expected a row and target card");
            const resizeWhileMoving = () => {
                if (
                    !card.contains(document.activeElement) ||
                    element.scrollLeft <= 0 ||
                    card.getBoundingClientRect().right <=
                        element.getBoundingClientRect().right
                )
                    return;
                element.removeEventListener("scroll", resizeWhileMoving);
                wrapper.style.width =
                    wrapper.getBoundingClientRect().width - 70 + "px";
            };
            element.addEventListener("scroll", resizeWhileMoving);
        },
        {
            card: await item.elementHandle(),
            wrapper: await ancestor(list).elementHandle(),
        },
    );

    await tabTo(page, link);
    await expect
        .poll(async () => oldWidth - (await boxOf(list)).width)
        .toBeGreaterThan(10);
    await settledOffset(list);
    await expect(link).toBeFocused();
    expect(await isWholeRowItem(list, item)).toBe(true);
    await scanPage(page, info);
});

test("keeps an immediate horizontal departure after arrow handoff", async ({
    page,
}, info) => {
    await serveFilmImages(page);
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/person/1");

    const row = page.getByRole("region", { name: "Known for", exact: true });
    const list = row.getByRole("list");
    const next = row.getByRole("button", { name: "Next films", exact: true });
    const first = list.getByRole("listitem").first();
    const recipient = list.getByRole("listitem").nth(5).getByRole("link");
    await tabTo(page, next);
    await list.evaluate((element) => {
        element.addEventListener(
            "focusin",
            () => {
                requestAnimationFrame(() =>
                    element.scrollTo({ left: 0, behavior: "instant" }),
                );
            },
            { once: true },
        );
    });
    await page.keyboard.press("Enter");

    await expect(recipient).toBeFocused();
    expect(await settledOffset(list)).toBeLessThan(1);
    expect(await isWholeRowItem(list, first)).toBe(true);
    await scanPage(page, info);
});

test("leaves a fractionally sized poster row still when Tab reaches a whole card", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1500, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const list = await supplyPopularFilms(page);
    await page.goto("/");
    await ancestor(list).evaluate((wrapper) => {
        wrapper.style.width = "1360px";
    });

    const sixth = list.getByRole("listitem").nth(5);
    const seventh = list.getByRole("listitem").nth(6);
    await expect.poll(() => isWholeRowItem(list, seventh)).toBe(true);
    await sixth.getByRole("link", { name: "Movie 6", exact: true }).focus();
    const before = await settledOffset(list);
    await page.keyboard.press("Tab");

    await expect(
        seventh.getByRole("link", { name: "Movie 7", exact: true }),
    ).toBeFocused();
    expect(await settledOffset(list)).toBe(before);
    await scanPage(page, info);
});

test("keeps a page scroll made during keyboard paging", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await supplyWatchlist(page, () => films(8));
    await signIn(page, info);
    const row = page.getByRole("region", {
        name: "Your watchlist",
        exact: true,
    });
    const list = row.getByRole("list");
    const next = row.getByRole("button", { name: "Next films", exact: true });

    await next.focus();
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
    await list.evaluate(async (element) => {
        if (element.scrollLeft === 0) {
            await new Promise<void>((resolve) => {
                element.addEventListener("scroll", () => resolve(), {
                    once: true,
                });
            });
        }
    });
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.move(18, 710);
    await page.mouse.wheel(0, 605);
    await expect(next).toHaveCount(0);
    const first = await firstWholeRowItem(list);
    await expect(first.getByRole("link").first()).toBeFocused();
    await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(before + 500);
    await scanPage(page, info);
});
