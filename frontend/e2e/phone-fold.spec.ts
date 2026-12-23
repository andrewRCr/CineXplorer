import type { Locator } from "@playwright/test";
import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { test, expect } from "./fixtures";
import { boxOf, footOf, topOf } from "./page-geometry";
import {
    bottomBar,
    expectShellOpen,
    filterBar,
    foldShell,
    foldedButton,
    openExplore,
    pageLink,
    pathOf,
    readScroll,
    scrollPageBy,
    settledShell,
} from "./phone-shell";
import { target } from "./target";

test.use({ viewport: { width: 360, height: 800 } });

for (const { width, height } of [
    { width: 360, height: 800 },
    { width: 844, height: 390 },
]) {
    test(`the bars fold to one button at ${width}×${height} as the page scrolls down, and open again`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height });
        await openExplore(page);
        await scrollPageBy(page, 60);
        await expectShellOpen(page);
        await foldShell(page, 10);
        // a scroll up near the top, however short
        await scrollPageBy(page, -10);
        await expectShellOpen(page);
        await foldShell(page);
        const button = foldedButton(page);
        const bar = await boxOf(bottomBar(page));
        expect(bar).toEqual({ x: 12, y: height - 72, width: 60, height: 60 });
        for (const part of [page.locator("header"), filterBar(page)])
            expect(await footOf(part)).toBeLessThanOrEqual(0);
        await scanPage(page, info);

        // a scroll up
        await scrollPageBy(page, -20);
        await expectShellOpen(page);

        // a press, which leaves focus on the page's own link and follows nothing
        await foldShell(page, 100);
        const place = await readScroll(page);
        await button.click();
        await expectShellOpen(page);
        await expect(pageLink(page, "Explore")).toBeFocused();
        expect(await readScroll(page)).toBe(place);
        expect(pathOf(page)).toBe("/browse");

        // the page's top
        await foldShell(page, 100);
        await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: "instant" }),
        );
        await expectShellOpen(page);
    });
}

test("filters stay closed on the way back to a list from a film left folded", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the film is served locally");
    // short enough for the open filters to cover the bottom bar
    await page.setViewportSize({ width: 375, height: 553 });
    await serveFilmImages(page);
    await page.goto("/browse?minYear=1980");
    const films = page.getByRole("article");
    await expect(films.first()).toBeVisible();
    await settledShell(page);
    await foldShell(page, 1600);
    // the place is saved a moment after the scroll
    await page.waitForTimeout(500);
    const link = films.nth(4).getByRole("link").first();
    const address = await link.getAttribute("href");
    const place = await topOf(link);
    await link.evaluate((element: HTMLElement) => element.click());
    await expect(
        page.getByRole("button", { name: "Mark, rate or log", exact: true }),
    ).toBeVisible();
    await expect.poll(() => readScroll(page)).toBe(0);
    await foldShell(page, 66);
    // by its place: a locator's click can scroll the page first, which opens the bars
    const back = await boxOf(page.getByRole("link", { name: /^Back to/ }));
    await page.mouse.click(back.x + back.width / 2, back.y + back.height / 2);
    await expect.poll(() => pathOf(page)).toBe("/browse");
    const returned = page.locator(`article a[href="${address}"]`).first();
    await expect.poll(() => topOf(returned)).toBe(place);

    await foldedButton(page).focus();
    await page.keyboard.press("Enter");
    await expectShellOpen(page);
    await expect(pageLink(page, "Explore")).toBeFocused();
    await expect(
        filterBar(page).getByRole("button", {
            name: "Advanced filters",
            exact: true,
        }),
    ).toHaveAttribute("aria-expanded", "false");
});

test("the folded button leads to Home's link on a film's page", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the film is served locally");
    await serveFilmImages(page);
    await page.goto(`/movie/${fullMovieDetail(1).tmdb_id}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await foldShell(page);
    await foldedButton(page).click();
    await expect(pageLink(page, "Home")).toBeFocused();
    expect(pathOf(page)).toBe(`/movie/${fullMovieDetail(1).tmdb_id}`);
});

test("a tablet's bars stay open as the page scrolls down", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 1024 });
    await openExplore(page);
    await scrollPageBy(page, 600);
    await settledShell(page);
    expect(await footOf(filterBar(page))).toBeLessThanOrEqual(0);
    await expectShellOpen(page);
});

test("nothing the fold hides can take focus", async ({ page }) => {
    await openExplore(page);
    await foldShell(page);
    const button = foldedButton(page);
    // Shift+Tab from the button goes to the footer, past the links before it, and Tab leaves the page's end
    await button.focus();
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator("footer").locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();

    for (const hidden of [
        page.locator("header a").first(),
        filterBar(page).locator('[role="combobox"]').first(),
        bottomBar(page).locator("a").first(),
    ]) {
        await hidden.evaluate((control: HTMLElement) => control.focus());
        await expect(button).toBeFocused();
    }

    // from the page's start, the first stop is in the page itself
    await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur();
        document.body.tabIndex = -1;
        document.body.focus({ preventScroll: true });
        document.body.removeAttribute("tabindex");
    });
    await page.keyboard.press("Tab");
    expect(
        await page
            .locator(":focus")
            .evaluate((element) => element.closest("header, nav") === null),
    ).toBe(true);
});

test("focus in a bar moves to the folded button as it folds, and the page stays where the scroll left it", async ({
    page,
}) => {
    await openExplore(page);
    await page.keyboard.press("Tab");
    for (const control of [
        filterBar(page).getByRole("combobox", { name: "Genre", exact: true }),
        page.getByRole("banner").getByRole("link", { name: "CineXplorer" }),
        pageLink(page, "Library"),
    ]) {
        await control.focus();
        await expect(control).toBeFocused();
        const from = await readScroll(page);
        await foldShell(page);
        await expect(foldedButton(page)).toBeFocused();
        expect(await readScroll(page)).toBe(from + 600);
        await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: "instant" }),
        );
        await expectShellOpen(page);
        await expect(pageLink(page, "Explore")).toBeFocused();
    }
});

test("the bars fold and open together, and at once with reduced motion", async ({
    page,
}) => {
    await openExplore(page);
    const moving = () =>
        page.evaluate(() =>
            [...document.querySelectorAll("header, nav")].flatMap((bar) =>
                bar
                    .getAnimations({ subtree: true })
                    .filter((animation) => animation.playState === "running")
                    .map((animation) =>
                        Number(animation.effect?.getTiming().duration),
                    ),
            ),
        );
    await scrollPageBy(page, 600);
    // the page's icon crosses over from its link to the button, so it never shows twice
    const opacity = (part: Locator) =>
        part.evaluate((element) => Number(getComputedStyle(element).opacity));
    const icon = foldedButton(page).locator("div");
    expect(await opacity(icon)).toBeLessThan(1);
    const durations = await moving();
    expect(durations.length).toBeGreaterThanOrEqual(5);
    expect(new Set(durations)).toEqual(new Set([240]));
    await settledShell(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await scrollPageBy(page, -20);
    expect(await moving()).toEqual([]);
    await expectShellOpen(page);
    await scrollPageBy(page, 200);
    expect(await moving()).toEqual([]);
    expect((await boxOf(bottomBar(page))).width).toBe(60);
});

test("a window that becomes a phone's, or stops being one, has its bars open", async ({
    page,
}) => {
    await page.setViewportSize({ width: 800, height: 1024 });
    await openExplore(page);
    await scrollPageBy(page, 600);
    await settledShell(page);
    expect(await footOf(filterBar(page))).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 800, height: 390 });
    await expectShellOpen(page);
    await expect.poll(() => topOf(filterBar(page))).toBe(65);

    await foldShell(page, 100);
    await foldedButton(page).focus();
    await page.setViewportSize({ width: 800, height: 1024 });
    await expectShellOpen(page);
    await expect(pageLink(page, "Explore")).toBeFocused();
});

test("a fold at the end of a list closes the advanced filters and stays folded, with every row drawn", async ({
    page,
}, info) => {
    test.skip(target.name !== "local", "the films are served locally");
    await openExplore(page);
    const advanced = filterBar(page).getByRole("button", {
        name: "Advanced filters",
        exact: true,
        includeHidden: true,
    });
    const toEnd = () =>
        page.evaluate(() =>
            window.scrollTo({
                top: document.documentElement.scrollHeight,
                behavior: "instant",
            }),
        );
    // the whole list, so that its end stays where it is
    const listHeight = () =>
        page.evaluate(() => document.documentElement.scrollHeight);
    await expect(async () => {
        const before = await listHeight();
        await toEnd();
        await page.waitForTimeout(500);
        expect(await listHeight()).toBe(before);
    }).toPass({ timeout: 15000 });
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        await toEnd();
        await expect(foldedButton(page)).toBeVisible();
        await foldedButton(page).click();
        await expectShellOpen(page);
        await advanced.click();
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        await settledShell(page);
        await toEnd();
        await expect(foldedButton(page)).toBeVisible();
        await expect(advanced).toHaveAttribute("aria-expanded", "false");
        if (reducedMotion === "reduce") {
            // nothing is still on its way. films far above the window can leave the page meanwhile
            const places = () =>
                page.evaluate(() =>
                    [...document.querySelectorAll("header, nav, article")]
                        .map((part) => ({
                            isFilm: part.matches("article"),
                            box: part.getBoundingClientRect(),
                        }))
                        .filter(({ isFilm, box }) => !isFilm || box.bottom > 0)
                        .map(({ box }) => box.top),
                );
            const at = await places();
            await scrollPageBy(page, 0);
            expect(await places()).toEqual(at);
        }
        // the page's pull up as it shortens is no scroll of the visitor's
        await settledShell(page);
        await page.waitForTimeout(400);
        await expect(foldedButton(page)).toBeVisible();
        // the films in view, from the window's top to its foot or the footer, with no room anywhere for a row between
        const gaps = await page.evaluate(() => {
            const films = [...document.querySelectorAll("article")]
                .map((film) => film.getBoundingClientRect())
                .filter(({ bottom, top }) => bottom > 0 && top < innerHeight)
                .sort((a, b) => a.top - b.top);
            const footer = document.querySelector("footer");
            const end = Math.min(
                innerHeight,
                footer?.getBoundingClientRect().top ?? innerHeight,
            );
            const found = [];
            let reached = 0;
            for (const { top, bottom } of films) {
                found.push(top - reached);
                reached = Math.max(reached, bottom);
            }
            return { rows: [...found, end - reached], films: films.length };
        });
        expect(gaps.films).toBeGreaterThan(2);
        expect(Math.max(...gaps.rows)).toBeLessThan(100);
    }
    await scanPage(page, info);
});

test("open filters that cover the bottom bar put its links out of reach until they close", async ({
    page,
    browserName,
}) => {
    await page.setViewportSize({ width: 375, height: 553 });
    await page.goto("/browse?minYear=1980");
    await expect(page.getByRole("article").first()).toBeVisible();
    const advanced = filterBar(page).getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    const lastLink = pageLink(page, "History");
    const focusLink = () =>
        bottomBar(page)
            .locator("a")
            .last()
            .evaluate((element: HTMLElement) => {
                element.focus({ preventScroll: true });
                return element === document.activeElement;
            });
    await expect.poll(focusLink).toBe(false);
    // back from the page's start, past the links. in Firefox it stays among the browser's own controls
    if (browserName !== "firefox") {
        await page.evaluate(() => {
            document.body.tabIndex = -1;
            document.body.focus({ preventScroll: true });
            document.body.removeAttribute("tabindex");
        });
        // it can leave the page before it comes round to the page's end
        const atPagesEnd = page.locator("footer :focus, #bottom-bar :focus");
        await expect(async () => {
            await page.keyboard.press("Shift+Tab");
            await expect(atPagesEnd).toHaveCount(1, { timeout: 200 });
        }).toPass({ timeout: 5000 });
        await expect(page.locator("footer :focus")).toHaveCount(1);
    }

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    if ((await advanced.getAttribute("aria-expanded")) === "true")
        await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect(lastLink).toBeVisible();
    expect(await focusLink()).toBe(true);

    // a window with room for both leaves them alone
    await page.setViewportSize({ width: 390, height: 664 });
    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    await settledShell(page);
    expect(await focusLink()).toBe(true);
});
