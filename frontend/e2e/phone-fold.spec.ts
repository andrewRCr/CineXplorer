import { historyPage } from "../tests/helpers/history";
import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { test, expect } from "./fixtures";
import { signInToHome } from "./login";
import {
    boxOf,
    compositeOpacity,
    focused,
    focusPageStart,
    footOf,
    hasFocus,
    iconOf,
    setTextSize,
    topOf,
} from "./page-geometry";
import {
    barAndFilmTops,
    barMovements,
    bottomBar,
    expectShellOpen,
    filterBar,
    filterDrawer,
    foldShell,
    foldedButton,
    gapsBetweenFilms,
    isFocusInShell,
    openExplore,
    openShell,
    pageLink,
    pathOf,
    readScroll,
    scrollPageBy,
    settledShell,
    topBar,
} from "./phone-shell";
import { target } from "./target";

test.use({ viewport: { width: 360, height: 800 } });

// staging runs only the tests tagged for it: the rest check layout and focus, which a deploy doesn't change
test.beforeEach(() => {
    test.skip(
        target.name !== "local" && !test.info().tags.includes("@staging"),
        "The bars are checked before a merge, in the local stack",
    );
});

for (const { width, height, tag } of [
    { width: 360, height: 800, tag: " @staging" },
    { width: 844, height: 390, tag: "" },
]) {
    test(`the bars fold to one button at ${width}×${height} as the page scrolls down, and open again${tag}`, async ({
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
        for (const part of [topBar(page), filterBar(page)])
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
    const title = (await films.nth(4).getAttribute("aria-label")) ?? "";
    const film = page.getByRole("article", { name: title, exact: true });
    const link = film.getByRole("link").first();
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
    await expect.poll(() => topOf(link)).toBe(place);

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
    const footer = page.getByRole("contentinfo");
    await expect(footer.filter({ has: focused(page) })).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();

    for (const hidden of [
        topBar(page).getByRole("link", { includeHidden: true }).first(),
        filterBar(page).getByRole("combobox", { includeHidden: true }).first(),
        bottomBar(page).getByRole("link", { includeHidden: true }).first(),
    ]) {
        await hidden.evaluate((control: HTMLElement) => control.focus());
        await expect(button).toBeFocused();
    }

    // from the page's start, the first stop is in the page itself
    await focusPageStart(page);
    await page.keyboard.press("Tab");
    expect(await isFocusInShell(page)).toBe(false);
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
    const moved = await barMovements(page);
    await scrollPageBy(page, 600);
    // the page's icon crosses over from its link to the button, so it never shows twice
    const button = foldedButton(page);
    expect(await compositeOpacity(iconOf(button), button)).toBeLessThan(1);
    await settledShell(page);
    const movements = await moved.jsonValue();
    // each bar itself, not only what is in it
    expect(movements).toEqual(
        expect.arrayContaining([
            "Top bar: transform 240ms",
            "Film filters: transform 240ms",
            "Main: left 240ms",
            "Main: width 240ms",
        ]),
    );
    expect(movements.filter((moved) => !moved.endsWith(" 240ms"))).toEqual([]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const movedReduced = await barMovements(page);
    await scrollPageBy(page, -20);
    await expectShellOpen(page);
    await scrollPageBy(page, 200);
    expect(await movedReduced.jsonValue()).toEqual([]);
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
            // nothing is still on its way
            const at = await barAndFilmTops(page);
            await scrollPageBy(page, 0);
            expect(await barAndFilmTops(page)).toEqual(at);
        }
        // the page's pull up as it shortens is no scroll of the visitor's
        await settledShell(page);
        await page.waitForTimeout(400);
        await expect(foldedButton(page)).toBeVisible();
        // no room anywhere for a row between those drawn
        const { films, gaps } = await gapsBetweenFilms(page);
        expect(films).toBeGreaterThan(2);
        expect(Math.max(...gaps)).toBeLessThan(100);
    }
    await scanPage(page, info);
});

for (const { kind, covered, text, clear } of [
    {
        kind: "phone",
        covered: { width: 375, height: 553 },
        text: 16,
        clear: { width: 390, height: 664 },
    },
    {
        kind: "tablet, with large text",
        covered: { width: 800, height: 480 },
        text: 24,
        clear: { width: 800, height: 1024 },
    },
])
    test(`open filters that cover the bottom bar put its links out of reach until they close on a ${kind}`, async ({
        page,
        browserName,
    }) => {
        await page.setViewportSize(covered);
        await page.goto("/browse?minYear=1980");
        await setTextSize(page, text);
        await expect(page.getByRole("article").first()).toBeVisible();
        const advanced = filterBar(page).getByRole("button", {
            name: "Advanced filters",
            exact: true,
        });
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        const focusLink = async () => {
            const link = bottomBar(page)
                .getByRole("link", { includeHidden: true })
                .last();
            await link.evaluate((element: HTMLElement) =>
                element.focus({ preventScroll: true }),
            );
            return hasFocus(link);
        };
        await expect.poll(focusLink).toBe(false);
        // back from the page's start, past the links. in Firefox it stays among the browser's own controls
        if (browserName !== "firefox") {
            await focusPageStart(page);
            // it can leave the page before it comes round to the page's end
            const footer = page.getByRole("contentinfo");
            const atPagesEnd = footer
                .or(bottomBar(page))
                .filter({ has: focused(page) });
            await expect(async () => {
                await page.keyboard.press("Shift+Tab");
                await expect(atPagesEnd).toHaveCount(1, { timeout: 200 });
            }).toPass({ timeout: 5000 });
            await expect(footer.filter({ has: focused(page) })).toHaveCount(1);
        }

        await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: "instant" }),
        );
        if ((await advanced.getAttribute("aria-expanded")) === "true")
            await advanced.click();
        await expect(advanced).toHaveAttribute("aria-expanded", "false");
        await expect(pageLink(page, "History")).toBeVisible();
        expect(await focusLink()).toBe(true);

        // a window with room for both leaves them alone
        await page.setViewportSize(clear);
        await advanced.click();
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        await settledShell(page);
        expect(await focusLink()).toBe(true);
    });

for (const { width, height } of [
    { width: 390, height: 628 },
    { width: 667, height: 375 },
    { width: 740, height: 360 },
    { width: 812, height: 375 },
])
    test(`a bottom bar partly under open filters keeps its own presses at ${width}×${height}`, async ({
        page,
    }) => {
        await serveFilmImages(page);
        await page.setViewportSize({ width, height });
        await openExplore(page);
        // past the page's start, so that films stand behind the bar
        await foldShell(page, 500);
        await openShell(page);
        const advanced = filterBar(page).getByRole("button", {
            name: "Advanced filters",
            exact: true,
        });
        if ((await advanced.getAttribute("aria-expanded")) !== "true")
            await advanced.click();
        await expect(filterDrawer(page)).toBeVisible();
        await settledShell(page);
        const filtersFoot = await footOf(filterBar(page));
        const bar = await boxOf(bottomBar(page));
        expect(filtersFoot).toBeGreaterThan(bar.y);
        expect(filtersFoot).toBeLessThan(bar.y + bar.height / 2);
        const pressed = (x: number, y: number) =>
            page.evaluate(
                ([x, y]) => {
                    const at = document.elementFromPoint(x, y);
                    const layer = at?.closest("nav, article, main");
                    return layer?.getAttribute("aria-label") ?? layer?.tagName;
                },
                [x, y] as const,
            );
        for (const link of await bottomBar(page)
            .getByRole("link", { includeHidden: true })
            .all()) {
            const { x, y, width: across, height: down } = await boxOf(link);
            const middle = x + across / 2;
            expect(await pressed(middle, y + down / 2)).toBe("Main");
            expect(await pressed(middle, (bar.y + filtersFoot) / 2)).toBe(
                "Film filters",
            );
        }
        await page.mouse.click(
            bar.x + bar.width / 2,
            (filtersFoot + bar.y + bar.height) / 2,
        );
        expect(pathOf(page)).toBe("/browse");
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
    });

test("a phone turned under a dialog onto a page too short to scroll has its bars open and solid", async ({
    page,
}, info) => {
    // other tests leave films in the shared account's history
    await page.route("**/api/user-movie-data/history?*", (route) =>
        route.fulfill({ json: historyPage([]) }),
    );
    await signInToHome(page, info);
    const history = page.getByRole("region", { name: "History" });
    const dialog = page.getByRole("dialog", { name: "Review or log" });
    for (const { down, from } of [
        { down: 35, from: topBar(page) },
        { down: 72, from: history },
    ]) {
        // short enough that the empty page scrolls well past where its bars fold
        await page.setViewportSize({ width: 844, height: 300 });
        await page.goto("/history");
        await expect(page.getByText("Your history is empty")).toBeVisible();
        await scrollPageBy(page, down);
        await expect(foldedButton(page)).toHaveCount(down < 64 ? 0 : 1);
        await settledShell(page);
        await from
            .getByRole("button", { name: "Log a film", exact: true })
            .click();
        await expect(dialog).toBeVisible();
        expect(await readScroll(page)).toBe(down);
        await page.setViewportSize({ width: 390, height: 844 });
        await dialog.getByRole("button", { name: "Cancel" }).click();
        await expect(dialog).toBeHidden();
        await expectShellOpen(page);
        expect(await readScroll(page)).toBe(0);
        await expect(topBar(page)).toHaveCSS("backdrop-filter", "none");
    }
});

test("a window that becomes a phone's under a dialog has its bars open, and folds them only on a scroll down", async ({
    page,
}, info) => {
    await signInToHome(page, info);
    await page.setViewportSize({ width: 800, height: 700 });
    await openExplore(page);
    await scrollPageBy(page, 400);
    const log = topBar(page).getByRole("button", {
        name: "Log a film",
        exact: true,
    });
    await log.click();
    const dialog = page.getByRole("dialog", { name: "Review or log" });
    await expect(dialog).toBeVisible();
    await page.setViewportSize({ width: 800, height: 390 });
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(log).toBeFocused();
    await scrollPageBy(page, -10);
    await expectShellOpen(page);
    await expect(log).toBeFocused();
    await scrollPageBy(page, 10);
    await expectShellOpen(page);
    await foldShell(page, 10);
    await expect(foldedButton(page)).toBeFocused();
});
