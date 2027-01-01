import type { Locator } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import {
    createMockCatalogueFilm,
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import {
    id,
    path,
    overview,
    still,
    baseFacts,
    watchlistFilm,
    supplyWatchlist,
    serveStill,
    signIn,
    lead,
    expectStill,
    expectStillBehindPanel,
    expectWholeTitle,
    expectPanelPadding,
    expectTextInsidePadding,
} from "./home-watchlist-fixture";
import { ancestor, boxOf, decorativeImages, paintsAt } from "./page-geometry";
import { expectSettledBelowTheBar, withRing } from "./settled-focus";
import { firstWholeRowItem } from "./row-focus-geometry";
import { target } from "./target";

test.skip(target.name !== "local", "Uses a controlled watchlist and still");

for (const refresh of ["before", "after"] as const) {
    test(`keeps focus in view in Home's row when a refresh that moves the next film lands ${refresh} Log closes`, async ({
        page,
    }, info) => {
        const films = Array.from({ length: 20 }, (_, index) => ({
            ...watchlistFilm(`Card ${index + 1}`, false, id + index),
            backdrop_path: null,
        }));
        const [first, second, third, fourth] = films;
        if (!first || !second || !third || !fourth)
            throw new Error("Missing watchlist films");
        let changed = false;
        const saving = gate();
        // the refresh takes the second and fourth films out and moves the third to the end
        await supplyWatchlist(page, () =>
            changed ? [first, ...films.slice(4), third] : films,
        );
        await page.route(
            `**/api/user-movie-data/${fourth.tmdb_id}`,
            async (route) => {
                await saving.wait;
                changed = true;
                return route.fulfill({
                    json: mockMovieSave(
                        createMockUserMovieData({
                            tmdb_id: fourth.tmdb_id,
                            user_watched: true,
                        }),
                        fourth.user_movie_data ?? {},
                    ),
                });
            },
        );
        await page.route(
            `**/api/user-movie-data/${second.tmdb_id}/entries**`,
            (route) =>
                route.fulfill({
                    json: { record: second.user_movie_data, entries: [] },
                }),
        );
        await signIn(page, info);
        const region = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        const row = region.getByRole("list");
        const card = (title: string) =>
            region.getByRole("article", { name: title, exact: true });
        // while Log is open its dialog hides the page from the default lookup
        const behindLog = (title: string) =>
            page
                .getByRole("region", {
                    name: "Your watchlist",
                    exact: true,
                    includeHidden: true,
                })
                .getByRole("article", {
                    name: title,
                    exact: true,
                    includeHidden: true,
                });
        await expect(card(second.title)).toBeVisible();
        await page.keyboard.press("Tab");
        await card(fourth.title)
            .getByRole("button", { name: "Watched", exact: true })
            .focus();
        await page.keyboard.press("Enter");
        await card(second.title)
            .getByRole("button", { name: "Review or log", exact: true })
            .focus();
        await page.keyboard.press("Enter");
        const cancel = page
            .getByRole("dialog", { name: "Review or log" })
            .getByRole("button", { name: "Cancel", exact: true });
        await expect(cancel).toBeEnabled();
        await cancel.focus();
        if (refresh === "before") {
            await expect(behindLog(second.title)).toHaveCount(1);
            saving.release();
            await expect(behindLog(second.title)).toHaveCount(0);
            await page.keyboard.press("Escape");
        } else {
            await page.keyboard.press("Escape");
            await expect(page.getByRole("dialog")).toHaveCount(0);
            await expect(
                card(second.title).getByRole("button", {
                    name: "Review or log",
                    exact: true,
                }),
            ).toBeFocused();
            saving.release();
            await expect(card(second.title)).toHaveCount(0);
        }
        const returned = card(third.title).getByRole("button", {
            name: "Review or log",
            exact: true,
        });
        await expect(returned).toBeFocused();
        await expect(returned).toBeInViewport();
        const [control, visible] = await Promise.all([
            boxOf(returned),
            boxOf(row),
        ]);
        expect(control.x).toBeGreaterThanOrEqual(visible.x);
        expect(control.x + control.width).toBeLessThanOrEqual(
            visible.x + visible.width,
        );
        await scanPage(page, info);
    });
}

for (const { change, dialog, name } of [
    {
        change: "lead",
        dialog: true,
        name: "shows the film that takes focus clear of the header when Home loses its lead behind Log",
    },
    {
        change: "lead",
        dialog: false,
        name: "shows the film that takes focus clear of the header when Home loses its lead and the focused film",
    },
    {
        change: "failure",
        dialog: true,
        name: "shows the surviving Log control clear of the header when Home's refresh fails behind Log",
    },
    {
        change: "not-found",
        dialog: true,
        name: "shows Retry clear of the header when Home's row disappears behind Log",
    },
    {
        change: "reorder",
        dialog: true,
        name: "brings Log's opener back into Home's row when a refresh moves it after Log closes",
    },
    {
        change: "still",
        dialog: false,
        name: "brings a focused film back into view when Home's first film gains its still",
    },
] as const) {
    test(name, async ({ page }, info) => {
        const readFailed = change === "failure" || change === "not-found";
        const films = Array.from({ length: 20 }, (_, index) => ({
            ...watchlistFilm(`Card ${index + 1}`, false, id + index),
            // a lead's large card, gone with the refresh, lifts the row
            backdrop_path:
                index === 0 && (change === "lead" || readFailed) ? path : null,
        }));
        const [first, second, third, fourth] = films;
        if (!first || !second || !third || !fourth)
            throw new Error("Missing watchlist films");
        let changed = false;
        const saving = gate();
        await page.route("**/api/user-movie-data/movies?*", (route) => {
            const query = new URL(route.request().url()).searchParams;
            if (
                query.get("watchlist") !== "true" ||
                query.get("sort") !== "queue"
            )
                return route.fallback();
            if (!changed)
                return route.fulfill({ json: createMockMoviePage(films) });
            if (readFailed)
                return route.fulfill({
                    status: change === "not-found" ? 404 : 503,
                    json: { detail: "Couldn't read the watchlist" },
                });
            // the lead and the second film leave, the second moves to the end, or the first gains its still
            return route.fulfill({
                json: createMockMoviePage(
                    change === "lead"
                        ? [third, ...films.slice(4)]
                        : change === "still"
                          ? [
                                { ...first, backdrop_path: path },
                                second,
                                third,
                                ...films.slice(4),
                            ]
                          : [first, third, ...films.slice(4), second],
                ),
            });
        });
        await page.route(
            `**/api/user-movie-data/${fourth.tmdb_id}`,
            async (route) => {
                await saving.wait;
                changed = true;
                return route.fulfill({
                    json: mockMovieSave(
                        createMockUserMovieData({
                            tmdb_id: fourth.tmdb_id,
                            user_watched: true,
                        }),
                        fourth.user_movie_data ?? {},
                    ),
                });
            },
        );
        await page.route(
            `**/api/user-movie-data/${second.tmdb_id}/entries**`,
            (route) =>
                route.fulfill({
                    json: { record: second.user_movie_data, entries: [] },
                }),
        );
        await signIn(page, info);
        const region = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        // while Log is open its dialog hides the page from the default lookup
        const behind = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
            includeHidden: true,
        });
        const control = (title: string, name: string) =>
            region
                .getByRole("article", { name: title, exact: true })
                .getByRole("button", { name, exact: true });
        const opener = control(second.title, "Review or log");
        await expect(opener).toBeVisible();
        await page.keyboard.press("Tab");
        await control(fourth.title, "Watched").focus();
        await page.keyboard.press("Enter");
        await opener.focus();
        // the row sits low in the window, so a refresh that shortens the page above it lifts it under the header, and
        // one that lengthens it pushes it past the window's foot
        const openerBox = await boxOf(opener);
        await page.evaluate(
            (by) => window.scrollBy(0, by),
            openerBox.y - (change === "still" ? 580 : 356),
        );
        if (dialog) {
            await page.keyboard.press("Enter");
            const cancel = page
                .getByRole("dialog", { name: "Review or log" })
                .getByRole("button", { name: "Cancel", exact: true });
            await expect(cancel).toBeEnabled();
            await cancel.focus();
        }
        if (change === "reorder") {
            await page.keyboard.press("Escape");
            await expect(opener).toBeFocused();
        }
        saving.release();
        if (readFailed)
            await expect(
                behind.getByRole("button", {
                    name: "Retry",
                    exact: true,
                    includeHidden: true,
                }),
            ).toHaveCount(1, { timeout: 10_000 });
        else if (change === "lead")
            await expect(
                behind.getByRole("article", {
                    name: second.title,
                    exact: true,
                    includeHidden: true,
                }),
            ).toHaveCount(0);
        else if (change === "still")
            await expect(
                lead(page, first.title).getByRole("heading", {
                    name: first.title,
                    exact: true,
                }),
            ).toBeVisible();
        else
            await expect
                .poll(() =>
                    region
                        .getByRole("article")
                        .last()
                        .getAttribute("aria-label"),
                )
                .toBe(second.title);
        if (dialog && change !== "reorder") await page.keyboard.press("Escape");
        const shown =
            change === "lead"
                ? control(third.title, "Review or log")
                : change === "not-found"
                  ? region.getByRole("button", { name: "Retry", exact: true })
                  : opener;
        await expect(shown).toBeFocused();
        // scrolling stops on whole pixels, so the ring can end a fraction past the window's foot
        const foot = await page.evaluate(() => window.innerHeight + 1);
        await expectSettledBelowTheBar(
            page,
            shown,
            foot,
            "the focused control and its ring show whole, below the bar",
        );
        if (change !== "not-found") {
            const [box, row] = await Promise.all([
                boxOf(shown),
                boxOf(region.getByRole("list")),
            ]);
            expect(box.x).toBeGreaterThanOrEqual(row.x);
            expect(box.x + box.width).toBeLessThanOrEqual(row.x + row.width);
        }
        await scanPage(page, info);
    });
}

for (const { greeted, by, scrolled } of [
    { greeted: false, by: "keyboard", scrolled: "past its heading" },
    { greeted: true, by: "keyboard", scrolled: "past its heading" },
    { greeted: false, by: "keyboard", scrolled: "a little" },
    { greeted: true, by: "keyboard", scrolled: "a little" },
    { greeted: false, by: "mouse", scrolled: "not at all" },
] as const) {
    test(`${by === "mouse" ? "keeps Home's hidden heading hidden" : `shows Home's ${greeted ? "greeting" : "hidden heading"} clear of the header`} when ${by} focus moves there from the last film on a page scrolled ${scrolled}`, async ({
        page,
    }, info) => {
        const only = {
            ...watchlistFilm("Last Card", false, id),
            backdrop_path: null,
        };
        let changed = false;
        const saving = gate();
        // a short window keeps the page scrolled once the section has gone
        await page.setViewportSize({ width: 1280, height: 420 });
        await supplyWatchlist(page, () => (changed ? [] : [only]));
        await page.route(
            `**/api/user-movie-data/${only.tmdb_id}`,
            async (route) => {
                await saving.wait;
                changed = true;
                return route.fulfill({
                    json: mockMovieSave(
                        createMockUserMovieData({
                            tmdb_id: only.tmdb_id,
                            user_watched: true,
                            user_on_watchlist: false,
                        }),
                        only.user_movie_data ?? {},
                    ),
                });
            },
        );
        await signIn(page, info);
        const region = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        await expect(region).toBeVisible();
        const banner = page.getByRole("banner");
        // a return within the app greets no one, so Home's heading is hidden
        if (!greeted) {
            await banner
                .getByRole("link", { name: "Explore", exact: true })
                .click();
            await expect(
                page.getByRole("heading", { name: "Popular films", level: 1 }),
            ).toBeVisible();
            await scanPage(page, info);
            await expect(region).toHaveCount(0);
            await banner
                .getByRole("link", { name: "CineXplorer", exact: true })
                .click();
            await expect(region).toBeVisible();
        }
        const heading = page.getByRole("heading", {
            level: 1,
            name: greeted ? /^Welcome back/ : /^Home$/,
        });
        if (!greeted)
            expect((await boxOf(heading)).height).toBeLessThanOrEqual(1);
        const watched = region
            .getByRole("article", { name: only.title, exact: true })
            .getByRole("button", { name: "Watched", exact: true });
        if (by === "mouse") {
            await region
                .getByRole("article", { name: only.title, exact: true })
                .hover();
            await watched.click();
            saving.release();
            await expect(region).toHaveCount(0);
            await expect(heading).toBeFocused();
            expect((await boxOf(heading)).height).toBeLessThanOrEqual(1);
            await scanPage(page, info);
            return;
        }
        await page.keyboard.press("Tab");
        await watched.focus();
        // the heading starts above the window, or inside it and behind the header; focus scrolls the page back to it
        const [watchedBox, headingBox] = await Promise.all([
            boxOf(watched),
            boxOf(heading),
        ]);
        await page.evaluate(
            (distance) => window.scrollBy(0, distance),
            scrolled === "a little" ? headingBox.y - 5 : watchedBox.y - 100,
        );
        const { y } = await boxOf(heading);
        if (scrolled === "a little") expect(y).toBeCloseTo(5, 0);
        else expect(y).toBeLessThan(0);
        await page.keyboard.press("Enter");
        saving.release();
        await expect(region).toHaveCount(0);
        await expect(heading).toBeFocused();
        await expect
            .poll(async () => {
                const box = await boxOf(heading);
                return paintsAt(heading, {
                    x: box.x + box.width / 2,
                    y: box.y + box.height / 2,
                });
            })
            .toBe(true);
        const [box, header] = await Promise.all([
            boxOf(heading),
            boxOf(banner),
        ]);
        expect(box.y).toBeGreaterThanOrEqual(header.y + header.height - 0.5);
        await scanPage(page, info);
    });
}

for (const [from, to] of [
    [376, 490],
    [490, 376],
] as const) {
    test(`keeps Home's row on its last page as the window resizes from ${from}px to ${to}px`, async ({
        page,
    }, info) => {
        const films = Array.from({ length: 8 }, (_, index) => ({
            ...watchlistFilm(`Card ${index + 1}`, false, id + index),
            backdrop_path: null,
        }));
        await supplyWatchlist(page, () => films);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: from, height: 800 });
        await signIn(page, info);
        const region = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        const row = region.getByRole("list");
        await expect(row).toBeVisible();
        const last = region.getByRole("article", {
            name: "Card 8",
            exact: true,
        });
        await row.evaluate((list) => {
            list.scrollLeft = list.scrollWidth;
        });
        const isLastWhole = async () => {
            const [card, list] = await Promise.all([boxOf(last), boxOf(row)]);
            return (
                card.x >= list.x - 1 &&
                card.x + card.width <= list.x + list.width + 1
            );
        };
        await expect.poll(isLastWhole).toBe(true);
        const before = await boxOf(last);
        // the cards change width and still show two whole across
        await page.setViewportSize({ width: to, height: 800 });
        await expect
            .poll(async () =>
                Math.abs((await boxOf(last)).width - before.width),
            )
            .toBeGreaterThan(1);
        await expect.poll(isLastWhole).toBe(true);
        await expect(
            region.getByRole("button", { name: /^(Previous|Next) films$/ }),
        ).toHaveCount(0);
        await scanPage(page, info);
    });
}

test("keeps Home still while a film below the watchlist is marked, and catches up on return", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 700 });
    // a list that empties is the most the page can move
    const film = { ...watchlistFilm("Only film", false), backdrop_path: null };
    const { tmdb_id, title, user_movie_data } = film;
    let films = [film];
    await supplyWatchlist(page, () => films);
    await page.route("**/api/movies/now-playing?*", (route) =>
        route.fulfill({
            json: createMockMoviePage([
                {
                    ...createMockCatalogueFilm({ tmdb_id, title }),
                    user_movie_data,
                },
            ]),
        }),
    );
    await page.route(`**/api/user-movie-data/${tmdb_id}`, (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        expect(route.request().postDataJSON()).toMatchObject({
            user_on_watchlist: false,
        });
        films = [];
        return route.fulfill({
            json: mockMovieSave(
                createMockUserMovieData({ tmdb_id, user_on_watchlist: false }),
                { user_on_watchlist: true },
            ),
        });
    });
    await signIn(page, info);
    // some browsers hold the page's place as what is above it changes, and Safari doesn't
    await page.addStyleTag({ content: "* { overflow-anchor: none; }" });
    const watchlist = page.getByRole("region", {
        name: "Your watchlist",
        exact: true,
    });
    await expect(watchlist.getByRole("article")).toBeVisible();
    const card = page
        .getByRole("region", { name: "Popular in theaters", exact: true })
        .getByRole("article")
        .first();
    const mark = card.getByRole("button", {
        name: "Watchlist",
        exact: true,
    });
    await expect(mark).toHaveAttribute("aria-pressed", "true");
    await mark.focus();
    await expect(mark).toBeFocused();
    const before = await boxOf(card);
    const readAgain = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
            url.pathname.endsWith("/api/user-movie-data/movies") &&
            url.searchParams.get("sort") === "queue"
        );
    });
    await page.keyboard.press("Enter");
    await readAgain;
    await expect(
        page.getByText("Removed from watchlist.", { exact: true }),
    ).toBeVisible();
    await expect(watchlist.getByRole("article")).toBeVisible();
    expect(await boxOf(card)).toEqual(before);

    await watchlist.getByRole("link", { name: "See all" }).click();
    // the address changes first, and Home stays until the next page is there to show
    await expect(
        page.getByRole("heading", { level: 1, name: "Watchlist", exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(card).toBeVisible();
    await expect(watchlist).toBeHidden();
});

test("pages Home's desktop row by whole cards and keeps the first whole poster focused when Next reaches the end", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const films = Array.from({ length: 13 }, (_, index) => ({
        ...watchlistFilm(`Card ${index + 1}`, false, id + index),
        backdrop_path: null,
    }));
    await serveStill(page);
    await supplyWatchlist(page, () => [
        watchlistFilm("Featured film", false, id - 1),
        ...films,
    ]);
    await signIn(page, info);
    await expect(lead(page, "Featured film")).toBeVisible();
    const region = page.getByRole("region", {
        name: "Your watchlist",
        exact: true,
    });
    const list = region.getByRole("list");
    const previous = region.getByRole("button", {
        name: "Previous films",
        exact: true,
    });
    const next = region.getByRole("button", {
        name: "Next films",
        exact: true,
    });
    await expect(next).toBeVisible();
    await expect(previous).toHaveCount(0);
    const [row, arrow, first, second] = await Promise.all([
        boxOf(list),
        boxOf(next),
        boxOf(list.getByRole("article", { name: "Card 1", exact: true })),
        boxOf(list.getByRole("article", { name: "Card 2", exact: true })),
    ]);
    expect(arrow.y + arrow.height / 2).toBeCloseTo(row.y + row.height / 2, 0);
    const nextInset = row.x + row.width - (arrow.x + arrow.width);
    expect(nextInset).toBeGreaterThan(0);
    expect(nextInset).toBeLessThan(arrow.width / 2);
    const stride = second.x - first.x;
    const cardsAcross = Math.round(row.width / stride);
    await next.click();
    await expect
        .poll(async () =>
            Math.abs(
                (await list.evaluate((element) => element.scrollLeft)) -
                    cardsAcross * stride,
            ),
        )
        .toBeLessThanOrEqual(1);
    await expect(previous).toBeVisible();
    await expect(next).toBeVisible();
    expect((await boxOf(previous)).x - row.x).toBeCloseTo(nextInset, 0);

    await previous.focus();
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(next).toHaveCount(0);
    await expect(previous).toBeVisible();
    const item = await firstWholeRowItem(list);
    const link = item.getByRole("link").first();
    await expect(link).toBeFocused();
    await expect(list).toHaveAccessibleName("Your watchlist");
    await expect(link).toHaveCSS("outline-style", "solid");
    await expect(link).toHaveCSS("outline-width", "2px");
    await expect(link).toHaveCSS("outline-offset", "2px");
    await expectSettledBelowTheBar(
        page,
        link,
        800,
        "the poster and its focus ring fit below the bar",
    );
    const ring = await withRing(link);
    expect(ring.left).toBeGreaterThanOrEqual(0);
    expect(ring.right).toBeLessThanOrEqual(1280);
    await scanPage(page, info);
});

test("keeps a quick second click on an arrow that has just gone from opening the film beneath", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const films = Array.from({ length: 8 }, (_, index) => ({
        ...watchlistFilm(`Card ${index + 1}`, false, id + index),
        backdrop_path: null,
    }));
    await supplyWatchlist(page, () => films);
    await signIn(page, info);
    const next = page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("button", { name: "Next films", exact: true });
    await expect(next).toBeVisible();
    const { x, y, width, height } = await boxOf(next);
    const clickThere = () => page.mouse.click(x + width / 2, y + height / 2);
    // hold the moment after the arrow goes, however slow the browser is to take the next click
    await page.evaluate(() => {
        document.addEventListener("transitionrun", ({ target }) => {
            if (target instanceof Element)
                for (const animation of target.getAnimations())
                    animation.pause();
        });
    });
    await clickThere();
    await expect(next).toHaveCount(0);
    await clickThere();
    await expect(page).toHaveURL(/\/$/);
    const list = page.getByRole("list", {
        name: "Your watchlist",
        exact: true,
    });
    const first = await firstWholeRowItem(list);
    await expect(first.getByRole("link").first()).toBeFocused();

    await page.evaluate(() => {
        for (const animation of document.getAnimations())
            if (animation.playState === "paused") animation.finish();
    });
    await clickThere();
    await expect(page).toHaveURL(/\/movie\/\d+/);
});

test("keeps the first Home poster's full focus ring inside its row", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 844 });
    const film = { ...watchlistFilm("Up", false), backdrop_path: null };
    await supplyWatchlist(page, () => [film]);
    await signIn(page, info);
    const row = page
        .getByRole("region", { name: "Your watchlist", exact: true })
        .getByRole("list");
    const poster = row.getByRole("link", { name: film.title, exact: true });
    await page.keyboard.press("Tab");
    await poster.focus();
    await expect(poster).toBeFocused();
    await expect(poster).toHaveCSS("outline-width", "2px");
    await expect(poster).toHaveCSS("outline-offset", "2px");
    const listBox = await boxOf(row);
    const linkBox = await boxOf(poster);
    expect(linkBox.x - 4).toBeGreaterThanOrEqual(listBox.x);
    expect(linkBox.y - 4).toBeGreaterThanOrEqual(listBox.y);
    expect(linkBox.x + linkBox.width + 4).toBeLessThanOrEqual(
        listBox.x + listBox.width,
    );
    expect(linkBox.y + linkBox.height + 4).toBeLessThanOrEqual(
        listBox.y + listBox.height,
    );
    await scanPage(page, info);
});

for (const { width, density, size, nextUp } of [
    { width: 1280, density: 1, size: "w1280", nextUp: true },
    { width: 1280, density: 2, size: "original", nextUp: false },
    { width: 390, density: 3, size: "w1280", nextUp: true },
] as const) {
    test.describe(`${width}px at ${density}x`, () => {
        test.use({
            viewport: { width, height: 844 },
            deviceScaleFactor: density,
        });

        test("holds the field and named panel until the chosen still decodes", async ({
            page,
        }, info) => {
            const title = "Across the winter sea";
            const label = nextUp ? "Next up" : "Latest addition";
            await supplyWatchlist(page, () => [watchlistFilm(title, nextUp)]);
            const held = gate();
            await page.route(
                `https://image.tmdb.org/t/p/*${path}`,
                async (route) => {
                    await held.wait;
                    await route.fulfill({
                        contentType: "image/svg+xml",
                        body: still,
                    });
                },
            );
            try {
                await signIn(page, info);
                const card = lead(page, title);
                const heading = card.getByRole("heading", {
                    name: title,
                    exact: true,
                });
                const tag = card.getByText(label, { exact: true });
                const description = card.getByText(overview, { exact: true });
                const image = decorativeImages(card);
                await expect(card).toHaveAttribute(
                    "href",
                    `/movie/${id}?from=home`,
                );
                await expect(tag).toBeVisible();
                await expect(card).toHaveCSS(
                    "height",
                    width === 390 ? "260px" : "320px",
                );
                const field = await card.evaluate((element) => {
                    const probe = document.createElement("span");
                    probe.style.color = "var(--chakra-colors-layer-01)";
                    element.append(probe);
                    const color = getComputedStyle(probe).color;
                    probe.remove();
                    return color;
                });
                await expect(card).toHaveCSS("background-color", field);
                await expect(image).toHaveJSProperty("complete", false);
                await page.evaluate(() =>
                    document.fonts.ready.then(() => undefined),
                );
                await expectWholeTitle(heading);
                await expect(description).toHaveCount(0);
                await expect(heading).toHaveCSS("text-wrap-style", "balance");

                const panel = ancestor(tag);
                await expectPanelPadding(
                    panel,
                    width === 390 ? 12 : 16,
                    width === 390 ? 16 : 24,
                );
                const before = await boxOf(card);
                const panelBefore = await boxOf(panel);
                expect(panelBefore.x).toBe(before.x);
                expect(panelBefore.width).toBeLessThanOrEqual(500);
                if (width === 390) {
                    expect(panelBefore.width).toBe(before.width);
                    const facts = card.getByText(
                        `${baseFacts} · Action · Adventure`,
                        { exact: true },
                    );
                    await expect(facts).toBeVisible();
                    await expectTextInsidePadding(facts, panel);
                }
                expect(
                    before.y +
                        before.height -
                        panelBefore.y -
                        panelBefore.height,
                ).toBeCloseTo(width === 390 ? 0 : 24);

                held.release();
                await expectStill(image, size);
                await expectWholeTitle(heading);
                await expect(tag).toBeVisible();
                const after = await boxOf(card);
                const panelAfter = await boxOf(panel);
                expect(after.height).toBe(before.height);
                expect(panelAfter.y - after.y).toBeCloseTo(
                    panelBefore.y - before.y,
                );
                expect(panelAfter.height).toBe(panelBefore.height);
                await expectStillBehindPanel(card, image, panel);
                await scanPage(page, info);
            } finally {
                held.release();
            }
        });
    });
}

/** each item's row by its top, its row by its foot, and its column, all counted from 0 */
async function gridPlaces(items: Locator) {
    const boxes = await items.evaluateAll((elements) =>
        elements.map((element) => {
            const { left, top, bottom } = element.getBoundingClientRect();
            return [top, bottom, left].map(Math.round);
        }),
    );
    const order = [0, 1, 2].map((edge) =>
        [...new Set(boxes.map((box) => box[edge]))].sort((a, b) => a - b),
    );
    return boxes.map((box) =>
        box.map((value, edge) => order[edge].indexOf(value)),
    );
}

/** the places of items that fill a number of columns row by row, each row's items ending level */
function readAcross(count: number, columns: number) {
    return Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / columns);
        return [row, row, index % columns];
    });
}

for (const { width, weekColumns } of [
    { width: 820, weekColumns: 2 },
    { width: 1280, weekColumns: 4 },
]) {
    test(`reads Home's recent viewings across two columns and its opening weeks across ${weekColumns} at ${width}px`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height: 844 });
        await supplyWatchlist(page, () => []);
        await page.route("**/api/user-movie-data/entries?*", (route) =>
            route.fulfill({
                json: {
                    page: 1,
                    total_pages: 1,
                    total_results: 5,
                    results: Array.from({ length: 5 }, (_, index) => ({
                        id: index + 1,
                        tmdb_id: id + index,
                        // the first title wraps, so its row is taller than its neighbor's text
                        title: index
                            ? `Viewing ${index + 1}`
                            : "A long title that wraps again and again ".repeat(
                                  4,
                              ),
                        watched_on: `2026-11-${14 - index}`,
                        rewatch: false,
                        rating: null,
                        review: null,
                        poster_path: null,
                        release_date: "2020-01-01",
                    })),
                },
            }),
        );
        await signIn(page, info);
        const viewings = page
            .getByRole("region", { name: "Recently watched", exact: true })
            .getByRole("listitem");
        const weeks = ancestor(
            page
                .getByRole("region", { name: "Most anticipated", exact: true })
                .getByRole("heading", { level: 3 }),
        );
        await expect(viewings).toHaveCount(5);
        await expect(weeks).toHaveCount(4);
        await expect.poll(() => gridPlaces(viewings)).toEqual(readAcross(5, 2));
        await expect
            .poll(() => gridPlaces(weeks))
            .toEqual(readAcross(4, weekColumns));
        await scanPage(page, info);
    });
}
