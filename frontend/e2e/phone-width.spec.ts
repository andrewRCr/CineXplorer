import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { firstBrowseFilm } from "./browse-films";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { test, expect } from "./fixtures";
import { signInToHome } from "./login";
import {
    boxesAtOnce,
    boxOf,
    focused,
    overlaps,
    setTextSize,
} from "./page-geometry";
import { expectThreePeopleAndPart } from "./people-rows";
import {
    expectInRoom,
    expectInsideViewport,
    isFocusInShell,
    openShell,
    pageLink,
    pageRoom,
    readScroll,
    scrollIntoRoom,
    scrollPageBy,
    settledShell,
} from "./phone-shell";
import { expectSettledBelowTheBar, withRing } from "./settled-focus";
import { target } from "./target";
import { tabTo } from "./tracking-input";

test.use({ viewport: { width: 360, height: 800 } });

/** how much of a control's height shows between the open bars (px) */
async function shownBetweenBars(page: Page, control: Locator) {
    const { y, height } = await boxOf(control);
    const { top, bottom } = await pageRoom(page);
    return Math.min(y + height, bottom) - Math.max(y, top);
}

/** checks that what Tab has just reached shows between the open bars */
async function expectTabStopShows(
    page: Page,
    browserName: string,
    height: number,
    message: string,
) {
    const stop = focused(page);
    if (browserName === "firefox") {
        // it leaves a control it focuses where it is while enough of it is in the window, a bar over it or not
        let previous = NaN;
        await expect
            .poll(
                async () => {
                    const shown = await shownBetweenBars(page, stop);
                    const still = shown === previous;
                    previous = shown;
                    return still && shown > 0;
                },
                { message },
            )
            .toBe(true);
    } else await expectSettledBelowTheBar(page, stop, height, message);
}

test("film detail fits a 360px phone and passes its accessibility scan", async ({
    page,
}, info) => {
    if (target.name === "local") await serveFilmImages(page);
    const film =
        target.name === "local"
            ? fullMovieDetail(1)
            : await firstBrowseFilm(page);
    await page.goto(`/movie/${film.tmdb_id}`, {
        waitUntil: "domcontentloaded",
    });
    await expect(
        page.getByRole("heading", { level: 1, name: film.title, exact: true }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const button = page.getByRole("button", {
        name: "Mark, rate or log",
        exact: true,
    });
    await scrollIntoRoom(
        page,
        button,
        "The controls button scrolls clear of the bars",
    );
    const { pageWidth, bodyWidth } = await page.evaluate(() => ({
        pageWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.clientWidth,
    }));
    expect(pageWidth, "The film page fits its body").toBeLessThanOrEqual(
        bodyWidth,
    );
    await scanPage(page, info);

    await button.click();
    const sheet = page.getByRole("dialog", { name: "Your film", exact: true });
    await expect(sheet).toBeVisible();
    await scanPage(page, info);
    for (const control of await sheet.getByRole("button").all()) {
        await expectInsideViewport(control);
    }
    await expectInsideViewport(
        sheet.getByRole("radiogroup", { name: "Your rating" }),
    );
});

test.describe("on a phone", () => {
    // a phone's scrollbar overlays the page, where a desktop window keeps the page's scrollbar gutter
    test.use({ isMobile: true, hasTouch: true });

    test("the cast row holds three people and part of a fourth at 360px", async ({
        page,
    }) => {
        test.skip(target.name !== "local", "the full film is served locally");
        await serveFilmImages(page);
        const film = fullMovieDetail(1);
        await page.goto(`/movie/${film.tmdb_id}`, {
            waitUntil: "domcontentloaded",
        });
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: film.title,
                exact: true,
            }),
        ).toBeVisible();
        await expectThreePeopleAndPart(page);
    });
});

test("at 390px wide the first film starts below the open advanced filters", async ({
    page,
}, info) => {
    test.skip(target.name !== "local", "layout is checked before a merge");
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/browse");
    const film = page.getByRole("article").first();
    await expect(film).toBeVisible();
    const advanced = page.getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    const filterBar = page.getByRole("navigation", { name: "Film filters" });
    const room = async () => {
        const filters = await filterBar.boundingBox();
        const first = await film.boundingBox();
        if (!filters || !first) throw new Error("Missing bounds");
        return first.y - (filters.y + filters.height);
    };
    const closedHeight = (await filterBar.boundingBox())?.height ?? 0;
    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    // the filters take a moment to open to their full height
    await settledShell(page);
    await expect
        .poll(async () => (await filterBar.boundingBox())?.height)
        .toBeGreaterThan(closedHeight + 200);
    await expect.poll(room).toBeGreaterThanOrEqual(0);
    await scanPage(page, info);

    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect
        .poll(async () => (await filterBar.boundingBox())?.height)
        .toBe(closedHeight);
    await expect.poll(room).toBeGreaterThanOrEqual(0);
});

for (const { width, height } of [
    { width: 360, height: 800 },
    { width: 390, height: 680 },
    { width: 800, height: 680 },
]) {
    test(`Explore's controls stop below the filter bar as Tab reaches them at ${width}×${height}`, async ({
        page,
        browserName,
    }, info) => {
        test.skip(target.name !== "local", "the films are served locally");
        await page.setViewportSize({ width, height });
        await page.goto("/browse");
        const films = page.getByRole("article");
        await expect(films.first()).toBeVisible();
        // start from a film low in the window, deep enough that the stops back stay among the films
        await scrollPageBy(page, 2000);
        const low = await films.evaluateAll(
            (all) =>
                all.findLastIndex(
                    (film) =>
                        film.getBoundingClientRect().top < window.innerHeight,
                ) - 1,
        );
        await films.nth(low).getByRole("link").first().focus();
        for (const key of ["Shift+Tab", "Tab"])
            for (let stop = 0; stop < 12; stop += 1) {
                await page.keyboard.press(key);
                await expectTabStopShows(
                    page,
                    browserName,
                    height,
                    `stop ${stop + 1} by ${key} shows below the filter bar`,
                );
            }
        await scanPage(page, info);
    });
}

for (const [width, height] of [
    [360, 800],
    [410, 800],
    [640, 400],
    [800, 1024],
] as const) {
    test(`a film's Watchlist button stops clear of back to top as Tab reaches it at ${width}×${height}`, async ({
        page,
    }, info) => {
        test.skip(target.name !== "local", "the films are served locally");
        await signInToHome(page, info);
        const backToTop = page.getByRole("button", {
            name: "Scroll to top",
            exact: true,
        });
        await page.setViewportSize({ width, height });
        await page.goto("/browse");
        const films = page.getByRole("article");
        await expect(films.first()).toBeVisible();
        await scrollPageBy(page, 1500);
        await openShell(page);
        // the film at the row's end that is nearest the button, brought so far that its Watchlist button lies under it
        const button = await boxOf(backToTop);
        const nearest = await films.evaluateAll((found, y) => {
            const end = Math.max(
                ...found.map((film) => film.getBoundingClientRect().right),
            );
            const away = found.map((film) => {
                const { right, bottom } = film.getBoundingClientRect();
                return right < end - 1 ? Infinity : Math.abs(bottom - y);
            });
            return away.indexOf(Math.min(...away));
        }, button.y);
        const title =
            (await films.nth(nearest).getAttribute("aria-label")) ?? "";
        const film = page.getByRole("article", { name: title, exact: true });
        const action = film.getByRole("button", {
            name: "Watchlist",
            exact: true,
        });
        const { y } = await boxOf(action);
        await scrollPageBy(page, y - button.y + 20);
        await scrollPageBy(page, -20);
        await openShell(page);
        await expect(backToTop).toBeVisible();
        expect(
            overlaps(await withRing(action), await withRing(backToTop)),
            `${title}'s Watchlist button starts under back to top at ${width}×${height}`,
        ).toBe(true);

        await film
            .getByRole("link")
            .first()
            .evaluate((link: HTMLElement) =>
                link.focus({ preventScroll: true }),
            );
        await tabTo(page, action);
        await expectSettledBelowTheBar(
            page,
            action,
            height,
            `${title}'s Watchlist button shows between the bars`,
        );
        expect(
            overlaps(await withRing(action), await withRing(backToTop)),
            `${title}'s Watchlist button is clear of back to top at ${width}×${height}`,
        ).toBe(false);
    });
}

// the first is a 1280×1024 window at 400% zoom
for (const { width, height, text } of [
    { width: 320, height: 256, text: 16 },
    { width: 800, height: 300, text: 24 },
]) {
    test(`a film's buttons stop between the bars in a short window, with back to top showing, at ${width}×${height} with ${text}px text`, async ({
        page,
        browserName,
    }, info) => {
        test.skip(target.name !== "local", "the films are served locally");
        test.slow();
        await signInToHome(page, info);
        await page.setViewportSize({ width, height });
        await page.goto("/browse");
        const films = page.getByRole("article");
        await expect(films.first()).toBeVisible();
        await setTextSize(page, text);
        await scrollPageBy(page, 1500);
        await openShell(page);
        const backToTop = page.getByRole("button", {
            name: "Scroll to top",
            exact: true,
        });
        await expect(backToTop).toBeVisible();
        const inView = await films.evaluateAll((all) =>
            all.findIndex((film) => film.getBoundingClientRect().bottom > 0),
        );
        await films
            .nth(inView)
            .getByRole("link")
            .first()
            .evaluate((link: HTMLElement) =>
                link.focus({ preventScroll: true }),
            );
        let buttons = 0;
        for (const key of ["Shift+Tab", "Tab"])
            for (let stop = 0; stop < 8; stop += 1) {
                await page.keyboard.press(key);
                // a poster is taller than the room these windows have
                if (
                    !(await focused(page).evaluate((control) =>
                        control.matches("article button"),
                    ))
                )
                    continue;
                buttons += 1;
                await expectTabStopShows(
                    page,
                    browserName,
                    height,
                    `stop ${stop + 1} by ${key} shows between the bars`,
                );
            }
        expect(buttons).toBeGreaterThan(8);
        await expect(backToTop).toBeVisible();
    });
}

test("focus entering the top bar or the filter bar leaves the page where it is", async ({
    page,
}) => {
    test.skip(target.name !== "local", "layout is checked before a merge");
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    await scrollPageBy(page, 900);
    // the scroll up brings the filter bar back
    await scrollPageBy(page, -20);
    const filters = page.getByRole("navigation", { name: "Film filters" });
    await expect(filters).toBeVisible();
    // WebKit scrolls the page to reach a control on a bar that is still sliding in
    await settledShell(page);
    const place = await readScroll(page);
    for (const control of [
        page
            .getByRole("banner")
            .getByRole("link", { name: "CineXplorer", exact: true }),
        filters.getByRole("combobox", { name: "Genre", exact: true }),
        filters.getByRole("combobox", { name: "Sort by", exact: true }),
    ]) {
        // no room to keep clear of the bars, being part of them
        await expect(control).toHaveCSS("scroll-margin-top", "0px");
        await control.focus();
        await expect(control).toBeFocused();
        await scrollPageBy(page, 0);
        expect(await readScroll(page)).toBe(place);
    }
});

test("the footer's last line scrolls clear of the bottom bar", async ({
    page,
}) => {
    test.skip(target.name !== "local", "layout is checked before a merge");
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // the site's own font wraps the text again as it comes, which moves the page's end
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.evaluate(() =>
        window.scrollTo({
            top: document.documentElement.scrollHeight,
            behavior: "instant",
        }),
    );
    await expectInRoom(
        page,
        page.getByRole("contentinfo").getByRole("paragraph").last(),
        "The footer's last line shows above the bar at the page's end",
    );
});

for (const { width, height, kind } of [
    { width: 360, height: 800, kind: "film" },
    { width: 390, height: 680, kind: "film" },
    { width: 800, height: 680, kind: "film" },
    { width: 390, height: 680, kind: "person" },
]) {
    test(`controls near each end of a ${kind}'s page rest between the bars as Tab reaches them at ${width}×${height}`, async ({
        page,
        browserName,
    }) => {
        test.skip(target.name !== "local", "the page is served locally");
        await page.setViewportSize({ width, height });
        await serveFilmImages(page);
        const film = fullMovieDetail(1);
        await page.goto(
            kind === "film"
                ? `/movie/${film.tmdb_id}`
                : `/person/${film.cast?.[0]?.id}`,
        );
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const settle = (stop: number, key: string) =>
            expectTabStopShows(
                page,
                browserName,
                height,
                `stop ${stop + 1} by ${key} shows between the bars`,
            );

        // back from the bar's first link: the footer's controls, then the page's last ones
        await pageLink(page, "Home").focus();
        for (let stop = 0; stop < 12; stop += 1) {
            await page.keyboard.press("Shift+Tab");
            expect(await isFocusInShell(page)).toBe(false);
            await settle(stop, "Shift+Tab");
        }

        // on from the top bar's last control, with the page left near its end, where the bars can have folded
        await openShell(page);
        await page
            .getByRole("banner")
            .getByRole("link", { name: "Sign in", exact: true })
            .focus();
        for (let stop = 0; stop < 12; stop += 1) {
            await page.keyboard.press("Tab");
            expect(await isFocusInShell(page)).toBe(false);
            await settle(stop, "Tab");
        }
    });
}

test("a poster too tall for the room between the bars is partly in it as Tab reaches it", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the films are served locally");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/browse");
    const poster = page.getByRole("article").nth(5).getByRole("link").first();
    await expect(poster).toBeVisible();
    await page.getByRole("article").nth(4).getByRole("link").first().focus();
    await tabTo(page, poster);
    const { height } = await boxOf(poster);
    const { top, bottom } = await pageRoom(page);
    expect(height, "The poster is taller than the room").toBeGreaterThan(
        bottom - top,
    );
    await expect.poll(() => shownBetweenBars(page, poster)).toBeGreaterThan(0);
});

test("the footer's rows keep to the page's side padding at 390px", async ({
    page,
}, info) => {
    test.skip(target.name !== "local", "layout is checked before a merge");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/privacy");
    // as wide as the page's own column
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    await scanPage(page, info);
    const footer = page.getByRole("contentinfo");
    // the one row that is wide enough to reach both sides
    const [column, logo, credit] = await boxesAtOnce(page, [
        title,
        footer.getByRole("link", {
            name: "TMDB API Documentation",
            exact: true,
        }),
        footer.getByText(/^This product uses the TMDB API/),
    ]);
    expect.soft(logo.left, "the row's start").toBeCloseTo(column.left, 0);
    expect.soft(credit.right, "the row's end").toBeCloseTo(column.right, 0);
});
