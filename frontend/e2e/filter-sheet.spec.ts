import type { Locator, Page } from "@playwright/test";
import { certificationOptions, genreOptions } from "@/constants/browseOptions";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { expect, test } from "./fixtures";
import { ancestor, boxOf, menuOpened } from "./page-geometry";
import { expectShellOpen, foldedButton, scrollPageBy } from "./phone-shell";
import { atTextSizes } from "./text-size";
import { target } from "./target";

const rowNames = ["Genre", "Year", "Rating", "Certification", "Language"];
const filters = (page: Page) =>
    page.getByRole("button", { name: /^Filters(?:, \d on)?$/ });
const sheet = (page: Page) =>
    page.getByRole("dialog", { name: "Filters", exact: true });
const sort = (page: Page) =>
    page.getByRole("combobox", { name: "Sort by", exact: true });
const button = (scope: Locator, name: string | RegExp) =>
    scope.getByRole("button", { name, exact: typeof name === "string" });
const row = (page: Page, name: string) =>
    button(sheet(page), new RegExp(`^${name} `));
const rows = (page: Page) => ancestor(row(page, "Genre"), 2);
const close = (page: Page) => button(sheet(page), "Close");
const showFilms = (page: Page) => button(sheet(page), "Show 1 film");

test.beforeEach(async ({ page }) => {
    await page.route("**/api/movies/browse?*", (route) =>
        route.fulfill({ json: moviePage(1, 1) }),
    );
});

async function load(page: Page, query = "") {
    await page.goto(`/browse${query}`);
    await expect(page.getByRole("article").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/**
 * scrolls each control to the middle of what holds it, as a visitor does before a press, and checks there that it is
 * whole, that no word of it is cut, and that a press 23px from its center in each direction lands on it. all in one
 * visit to the page, since the sheet has some hundred of them
 */
async function fits(controls: Locator, area: Locator) {
    const holder = await area.elementHandle();
    const problems = await controls.evaluateAll((elements, holder) => {
        if (!holder) throw new Error("Expected what holds the controls");
        const within = (inner: DOMRect, outer: DOMRect) =>
            inner.left >= outer.left - 0.5 &&
            inner.right <= outer.right + 0.5 &&
            inner.top >= outer.top - 0.5 &&
            inner.bottom <= outer.bottom + 0.5;
        const range = document.createRange();
        return elements.flatMap((element) => {
            element.scrollIntoView({ block: "center", behavior: "instant" });
            const name =
                element.getAttribute("aria-label") ??
                element.textContent?.trim();
            const box = element.getBoundingClientRect();
            const found: string[] = [];
            if (!within(box, holder.getBoundingClientRect()))
                found.push(`${name} is not whole`);
            const words = document.createTreeWalker(
                element,
                NodeFilter.SHOW_TEXT,
            );
            while (words.nextNode()) {
                if (!words.currentNode.textContent?.trim()) continue;
                range.selectNodeContents(words.currentNode);
                if (
                    [...range.getClientRects()].some(
                        (line) => !within(line, box),
                    )
                )
                    found.push(`${name} has a word cut`);
            }
            for (const [dx, dy] of [
                [-23, 0],
                [23, 0],
                [0, -23],
                [0, 23],
            ]) {
                const x = box.x + box.width / 2 + dx;
                const y = box.y + box.height / 2 + dy;
                if (!element.contains(document.elementFromPoint(x, y)))
                    found.push(`${name} misses a press at ${dx}, ${dy}`);
            }
            return found;
        });
    }, holder);
    await holder?.dispose();
    expect.soft(problems).toEqual([]);
}

function choiceBoxes(group: Locator) {
    // the checkbox itself is inside the visible card that takes the finger press
    return group.getByRole("button").or(ancestor(group.getByRole("checkbox")));
}

async function pitch(choices: Locator) {
    const centers = await choices.evaluateAll((elements) =>
        elements.map((element) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return { x: x + width / 2, y: y + height / 2 };
        }),
    );
    for (const [i, a] of centers.entries()) {
        for (const b of centers.slice(i + 1)) {
            if (Math.abs(a.y - b.y) < 1)
                expect.soft(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(47.99);
            if (Math.abs(a.x - b.x) < 1)
                expect.soft(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(47.99);
        }
    }
}

const all = new URLSearchParams({
    genres: genreOptions
        .map(({ value }) => value)
        .filter(Boolean)
        .join(","),
    certifications: certificationOptions.map(({ value }) => value).join(","),
});
const long = new URLSearchParams({
    genres: "878,10770,53,10752,37",
    maxYear: "2000",
    maxRating: "8.9",
    language: "pt",
    sortBy: "vote_average.desc",
});

for (const { size, test } of atTextSizes(12, 16, 20, 24)) {
    test.describe(`the sheet at ${size}px text`, () => {
        test.use({ hasTouch: true, reducedMotion: "reduce" });
        // up to six windows in one test
        test.setTimeout(90_000);
        for (const { label, query } of [
            { label: "everything off", query: "" },
            { label: "all genres and certifications on", query: `?${all}` },
            { label: "the longest values on", query: `?${long}` },
        ]) {
            test(`the bar and sheet fit at ${size}px with ${label}`, async ({
                page,
            }) => {
                const widths = [
                    320,
                    390,
                    ...(size >= 20 ? [768] : []),
                    ...(size >= 24 ? [1024] : []),
                ];
                const windows = [
                    ...widths.map((width) => ({ width, height: size * 45 })),
                    { width: 568, height: 320 },
                    ...(size >= 20 ? [{ width: 1100, height: 320 }] : []),
                ];
                await page.setViewportSize(windows[0]);
                await load(page, query);
                await expect(page.locator("html")).toHaveCSS(
                    "font-size",
                    `${size}px`,
                );
                for (const viewport of windows)
                    await test.step(`${viewport.width}×${viewport.height}`, async () => {
                        await page.setViewportSize(viewport);
                        await barFits(page, viewport.width, size);
                        await sheetFits(page, viewport.height, size);
                    });
            });
        }

        test(`every choice takes a finger at ${size}px`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height: size * 45 });
            await load(page);
            await filters(page).tap();
            for (const name of rowNames) {
                await row(page, name).tap();
                const group = sheet(page).getByRole("group", { name });
                for (const choice of await choiceBoxes(group).all())
                    await choice.tap();
                // each was pressed once, so every checkbox is on, or of the buttons the last
                const boxes = group.getByRole("checkbox");
                if (await boxes.count())
                    await expect(
                        group.getByRole("checkbox", { checked: true }),
                    ).toHaveCount(await boxes.count());
                else
                    await expect(
                        group.getByRole("button", { pressed: true }),
                    ).toHaveText(
                        (
                            await group.getByRole("button").allTextContents()
                        ).slice(-1),
                    );
                for (const menu of await group.getByRole("combobox").all()) {
                    await menu.tap();
                    const last = sheet(page).getByRole("option").last();
                    const words = (await last.textContent()) ?? "";
                    await last.tap();
                    await expect(menu).toHaveText(words);
                }
                await row(page, name).tap();
            }
            await button(sheet(page), "Clear all").tap();
            for (const name of rowNames)
                await expect(button(sheet(page), `${name} Any`)).toBeVisible();
        });
    });
}

async function barFits(page: Page, width: number, size: number) {
    const opener = filters(page);
    const menu = sort(page);
    const bar = page.getByRole("navigation", { name: "Film filters" });
    await fits(opener.or(menu), bar);
    const [left, right] = await Promise.all([boxOf(opener), boxOf(menu)]);
    expect(left.x).toBeGreaterThanOrEqual(0);
    expect(left.x + left.width).toBeLessThan(right.x);
    expect(right.x + right.width).toBeLessThanOrEqual(width);
    await expect(bar.getByText("Sort by", { exact: true })).toHaveCSS(
        "clip",
        "rect(0px, 0px, 0px, 0px)",
    );
    // at 24px text the word fits beside a short sort alone, so there it depends on the sort
    const word = opener.getByText("Filters", { exact: true });
    if (width === 320 && size >= 20) await expect(word).toBeHidden();
    else if (width >= 568 || size < 24) await expect(word).toBeVisible();
    await menu.tap();
    const list = page.getByRole("listbox", { name: "Sort by" });
    await menuOpened(list);
    await fits(list.getByRole("option"), list);
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
}

async function sheetFits(page: Page, height: number, size: number) {
    const dialog = sheet(page);
    await filters(page).tap();
    await expect(dialog).toBeVisible();
    const headAndFoot = () =>
        Promise.all([
            boxOf(dialog.getByRole("heading", { name: "Filters" })),
            boxOf(showFilms(page)),
        ]);
    await fits(
        button(dialog, "Clear all").or(close(page)).or(showFilms(page)),
        dialog,
    );
    const names = rows(page).getByRole("button");
    await pitch(names);
    await fits(names, rows(page));
    const highest = height < 37.5 * size ? 0 : 3 * size;
    for (const name of rowNames) {
        await row(page, name).tap();
        const group = dialog.getByRole("group", { name });
        await expect(group).toBeVisible();
        const before = await headAndFoot();
        const outline = await boxOf(dialog);
        expect(outline.y).toBeGreaterThanOrEqual(highest - 0.5);
        expect(outline.y + outline.height).toBeCloseTo(height, 0);
        const scrolls = await rows(page).evaluate((element) => {
            element.scrollTop = element.scrollHeight;
            return element.scrollTop > 1;
        });
        if (scrolls) expect(outline.y).toBeCloseTo(highest, 0);
        expect(await headAndFoot()).toEqual(before);
        await pitch(choiceBoxes(group));
        await fits(choiceBoxes(group), rows(page));
        if (name === "Year" || name === "Rating")
            for (const end of ["From", "To"]) {
                const label = `${end} ${name.toLowerCase()}`;
                const menu = group.getByRole("combobox", { name: label });
                await fits(menu, rows(page));
                await menu.tap();
                const list = dialog.getByRole("listbox", { name: label });
                await menuOpened(list);
                await expect(list).toBeFocused();
                await fits(list.getByRole("option"), list);
                // the one in use changes nothing for the next window
                await list.getByRole("option", { selected: true }).tap();
                await expect(list).toBeHidden();
                await expect(dialog).toBeVisible();
            }
        await row(page, name).tap();
        await expect(group).toBeHidden();
    }
    await showFilms(page).tap();
    await expect(dialog).toBeHidden();
}

test.describe("the sheet by keyboard, mouse and touch", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test("opens by name, keeps choices, and gives back focus after every way of closing", async ({
        page,
    }) => {
        await load(page, "?genres=28");
        for (const [open, dismiss] of [
            ["keyboard", "Show 1 film"],
            ["keyboard", "Close"],
            ["keyboard", "Escape"],
            ["mouse", "Show 1 film"],
            ["mouse", "Close"],
            ["mouse", "outside"],
            ["touch", "Show 1 film"],
            ["touch", "Close"],
            ["touch", "outside"],
        ]) {
            const opener = filters(page);
            if (open === "keyboard") {
                await opener.focus();
                await page.keyboard.press("Enter");
            } else if (open === "mouse") await opener.click();
            else await opener.tap();
            await expect(sheet(page)).toBeVisible();
            await expect(row(page, "Genre")).toBeFocused();
            await expect(row(page, "Genre")).toHaveAccessibleName(
                "Genre Action",
            );
            for (const name of rowNames)
                await expect(row(page, name)).toHaveAttribute(
                    "aria-expanded",
                    "false",
                );
            if (dismiss === "Escape") await page.keyboard.press("Escape");
            else if (dismiss === "outside") {
                const { x, width, y } = await boxOf(sheet(page));
                expect(y).toBeGreaterThan(2);
                if (open === "touch")
                    await page.touchscreen.tap(x + width / 2, 2);
                else await page.mouse.click(x + width / 2, 2);
            } else {
                const control = button(sheet(page), dismiss);
                if (open === "keyboard") {
                    await control.focus();
                    await page.keyboard.press("Enter");
                } else if (open === "touch") await control.tap();
                else await control.click();
            }
            await expect(sheet(page)).toBeHidden();
            await expect(opener).toBeFocused();
            await expect(opener).toHaveAccessibleName("Filters, 1 on");
        }
    });

    test("rings a choice for the keyboard, and not after a tap or a click", async ({
        page,
    }) => {
        await load(page);
        await filters(page).tap();
        await row(page, "Genre").tap();
        const genres = sheet(page).getByRole("group", { name: "Genre" });
        const [drama, family, fantasy] = ["Drama", "Family", "Fantasy"].map(
            (name) => genres.getByRole("checkbox", { name }),
        );
        for (const press of ["tap", "click"] as const) {
            await ancestor(drama)[press]();
            await expect(drama).toBeChecked({ checked: press === "tap" });
            await expect(ancestor(drama)).toHaveCSS("outline-style", "none");
        }
        await drama.focus();
        for (const next of [family, fantasy]) {
            await page.keyboard.press("Tab");
            await expect(next).toBeFocused();
            await expect(ancestor(next)).toHaveCSS("outline-style", "solid");
        }
    });

    test("tabs through the rows and choices, and leaves the sheet open as a range list closes", async ({
        page,
    }) => {
        await load(page);
        await filters(page).focus();
        await page.keyboard.press("Enter");
        await expect(row(page, "Genre")).toBeFocused();
        await page.keyboard.press("Enter");
        const genres = sheet(page).getByRole("group", { name: "Genre" });
        for (const control of await genres
            .getByRole("button")
            .or(genres.getByRole("checkbox"))
            .all()) {
            await page.keyboard.press("Tab");
            await expect(control).toBeFocused();
        }
        for (const name of rowNames.slice(1)) {
            await page.keyboard.press("Tab");
            await expect(row(page, name)).toBeFocused();
        }
        await row(page, "Year").press("Enter");
        const from = sheet(page).getByRole("combobox", { name: "From year" });
        const to = sheet(page).getByRole("combobox", { name: "To year" });
        for (const key of ["Home", "End", "ArrowLeft", "ArrowRight"]) {
            await from.press(key);
            await expect(from).toHaveAttribute("aria-expanded", "false");
            await expect(from).toHaveText("Any");
        }
        await from.focus();
        await page.keyboard.type("2005");
        const fromList = sheet(page).getByRole("listbox", {
            name: "From year",
        });
        const option = fromList.getByRole("option", {
            name: "2005",
            exact: true,
        });
        await expect(fromList).toBeFocused();
        await expect(fromList).toHaveAttribute(
            "aria-activedescendant",
            (await option.getAttribute("id")) ?? "",
        );
        expect(new URL(page.url()).search).toBe("");
        await page.keyboard.press("Enter");
        await expect(fromList).toBeHidden();
        await expect(from).toBeFocused();
        await expect(row(page, "Year")).toHaveAccessibleName("Year Since 2005");
        const toList = sheet(page).getByRole("listbox", { name: "To year" });
        for (const key of ["Enter", "Space", "ArrowUp", "ArrowDown"]) {
            await to.press(key);
            await expect(toList).toBeFocused();
            await expect(
                toList.getByRole("option", { name: "2004", exact: true }),
            ).toHaveCount(0);
            await page.keyboard.press("Escape");
            await expect(toList).toBeHidden();
            await expect(to).toBeFocused();
            await expect(row(page, "Year")).toHaveAttribute(
                "aria-expanded",
                "true",
            );
        }
        await to.click();
        await toList.getByRole("option", { name: "2010", exact: true }).click();
        await expect(row(page, "Year")).toHaveAccessibleName("Year 2005–2010");
        await from.click();
        await expect(
            fromList.getByRole("option", { name: "2011", exact: true }),
        ).toHaveCount(0);
        await fromList
            .getByRole("option", { name: "Any", exact: true })
            .click();
        await expect(row(page, "Year")).toHaveAccessibleName(
            "Year Through 2010",
        );
        await expect(to).toHaveText("2010");
    });
});

for (const colorScheme of ["light", "dark"] as const) {
    test(`the sheet and range list pass accessibility scans in ${colorScheme} mode`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme });
        await load(page);
        await scanPage(page, info);
        await filters(page).click();
        await row(page, "Genre").click();
        await scanPage(page, info);
        for (const name of ["Action", "Comedy"]) {
            const choice = sheet(page).getByRole("checkbox", {
                name,
                exact: true,
            });
            await ancestor(choice).click();
            await expect(choice).toBeChecked();
        }
        await row(page, "Certification").click();
        for (const name of ["PG", "R"]) {
            const choice = sheet(page).getByRole("checkbox", {
                name,
                exact: true,
            });
            await ancestor(choice).click();
            await expect(choice).toBeChecked();
        }
        await scanPage(page, info);
        await row(page, "Year").click();
        await sheet(page).getByRole("combobox", { name: "From year" }).click();
        await expect(
            sheet(page).getByRole("listbox", { name: "From year" }),
        ).toBeVisible();
        await expect(page.getByRole("main")).toHaveCount(0);
        await scanPage(page, info);
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await expect(sheet(page)).toBeHidden();
        await expect(filters(page)).toHaveAccessibleName("Filters, 2 on");
        await scanPage(page, info);
    });
}

for (const { size, test } of atTextSizes(12, 24)) {
    test(`reduced motion keeps the rows and their focus rings whole at ${size}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: size * 38 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await load(page);
        await expect(page.locator("html")).toHaveCSS("font-size", `${size}px`);
        await filters(page).focus();
        await page.keyboard.press("Enter");
        await expect(row(page, "Genre")).toBeFocused();
        const ring = async (control: Locator) => {
            await expect(control).toHaveCSS("outline-width", "2px");
            await expect(control).toHaveCSS("outline-offset", "2px");
            await expect(control).toHaveCSS("outline-style", "solid");
            const [area, box] = await Promise.all([
                boxOf(rows(page)),
                boxOf(control),
            ]);
            expect(box.y - 4).toBeGreaterThanOrEqual(area.y - 0.5);
            expect(box.y + box.height + 4).toBeLessThanOrEqual(
                area.y + area.height + 0.5,
            );
            expect(box.x - 4).toBeGreaterThanOrEqual(area.x - 0.5);
            expect(box.x + box.width + 4).toBeLessThanOrEqual(
                area.x + area.width + 0.5,
            );
        };
        await ring(row(page, "Genre"));
        await page.keyboard.press("Enter");
        const choices = sheet(page).getByRole("group", { name: "Genre" });
        await expect(choices).toBeVisible();
        const { y, height } = await boxOf(sheet(page));
        expect(y).toBeCloseTo(3 * size, 0);
        expect(y + height).toBeCloseTo(38 * size, 0);
        const animations = () =>
            sheet(page).evaluate(
                (dialog) =>
                    dialog
                        .getAnimations({ subtree: true })
                        .filter(
                            (animation) =>
                                animation instanceof CSSAnimation ||
                                (animation instanceof CSSTransition &&
                                    animation.transitionProperty ===
                                        "transform"),
                        ).length,
            );
        expect(await animations()).toBe(0);
        await page.keyboard.press("Tab");
        await ring(button(choices, "Any"));
        for (const choice of await choices.getByRole("checkbox").all()) {
            await page.keyboard.press("Tab");
            await expect(choice).toBeFocused();
        }
        await ring(ancestor(choices.getByRole("checkbox").last()));
        for (const name of rowNames.slice(1)) {
            await page.keyboard.press("Tab");
            await expect(row(page, name)).toBeFocused();
        }
        await ring(row(page, "Language"));
        await row(page, "Genre").press("Enter");
        expect(await choices.count()).toBe(0);
        const played = await page.evaluateHandle(() => {
            const names: string[] = [];
            document.addEventListener(
                "animationstart",
                ({ animationName }) => names.push(animationName),
                true,
            );
            return names;
        });
        await page.keyboard.press("Escape");
        await expect(sheet(page)).toHaveCount(0);
        expect(await played.jsonValue()).toEqual([]);
    });
}

test.skip(
    target.name !== "local",
    "The filter sheet is checked in the local stack",
);

for (const phone of ["an iPhone", "another phone"]) {
    test.describe(`well down a list on ${phone}`, () => {
        test.use({
            viewport: { width: 390, height: 844 },
            isMobile: true,
            hasTouch: true,
        });
        test.skip(
            ({ browserName }) => browserName !== "chromium",
            "Only Chromium can stand in for an iPhone's pinned page",
        );

        const pageHold = (page: Page) =>
            page.evaluate(() => ({
                isPinned: getComputedStyle(document.body).position === "fixed",
                top: Number.parseFloat(document.body.style.top) || 0,
                scrollY: Math.round(window.scrollY),
            }));
        /** the films a visitor can see in some part, by title */
        const filmsInView = (page: Page) =>
            page.locator("article").evaluateAll((films) =>
                films
                    .filter((film) => {
                        const { top, bottom } = film.getBoundingClientRect();
                        return bottom > 0 && top < window.innerHeight;
                    })
                    .map((film) => film.getAttribute("aria-label")),
            );

        test.beforeEach(async ({ page }) => {
            if (phone === "an iPhone")
                await page.addInitScript(() => {
                    Object.defineProperty(navigator, "platform", {
                        get: () => "iPhone",
                    });
                    Object.defineProperty(navigator, "userAgentData", {
                        get: () => undefined,
                    });
                });
        });

        async function openDownTheList(page: Page) {
            let next = () => {};
            const held = new Promise<void>((resolve) => (next = resolve));
            await page.route("**/api/movies/browse?*", async (route) => {
                const { searchParams } = new URL(route.request().url());
                const from = Number(searchParams.get("tmdb_page_start") ?? 1);
                // a chosen genre's films are its own, and the third page waits for the test
                const first = searchParams.has("genres") ? 501 : 1;
                if (from === 3) await held;
                await route.fulfill({
                    json: moviePage(
                        first + (from - 1) * 20,
                        20,
                        from < 8 ? from + 1 : null,
                        160,
                    ),
                });
            });
            await load(page);
            const thirdPage = page.waitForRequest(/tmdb_page_start=3/);
            await expect(async () => {
                await page.evaluate(() =>
                    window.scrollTo({ top: 5000, behavior: "instant" }),
                );
                expect((await pageHold(page)).scrollY).toBe(5000);
            }).toPass();
            await thirdPage;
            await expect(foldedButton(page)).toBeVisible();
            // back up a little, which brings the bar and its Filters back
            await scrollPageBy(page, -40);
            await expectShellOpen(page);
            await expect.poll(() => filmsInView(page)).not.toEqual([]);
            const seen = await filmsInView(page);
            await filters(page).tap();
            await expect(sheet(page)).toBeVisible();
            expect(await pageHold(page)).toEqual(
                phone === "an iPhone"
                    ? { isPinned: true, top: -4960, scrollY: 0 }
                    : { isPinned: false, top: 0, scrollY: 4960 },
            );
            return { seen, next };
        }

        test("the films stay behind the sheet, and where they were once it closes", async ({
            page,
        }) => {
            const { seen, next } = await openDownTheList(page);
            expect(await filmsInView(page)).toEqual(seen);
            const arrived = page.waitForResponse(/tmdb_page_start=3/);
            next();
            await arrived;
            await expect(button(sheet(page), "Show 160 films")).toBeVisible();
            expect(await filmsInView(page)).toEqual(seen);
            await button(sheet(page), "Show 160 films").tap();
            await expect(sheet(page)).toBeHidden();
            await expect
                .poll(() => pageHold(page))
                .toEqual({ isPinned: false, top: 0, scrollY: 4960 });
            expect(await filmsInView(page)).toEqual(seen);
        });

        test("a change shows the new list from its top, behind the sheet and once it closes", async ({
            page,
        }) => {
            const { next } = await openDownTheList(page);
            next();
            await row(page, "Genre").tap();
            const drama = sheet(page).getByRole("checkbox", {
                name: "Drama",
                exact: true,
            });
            await ancestor(drama).tap();
            await expect(drama).toBeChecked();
            const firstFilm = page.locator('article[aria-label="Movie 501"]');
            await expect(firstFilm).toBeInViewport();
            await button(sheet(page), "Show 160 films").tap();
            await expect(sheet(page)).toBeHidden();
            await expect(firstFilm).toBeInViewport();
            expect(await pageHold(page)).toEqual({
                isPinned: false,
                top: 0,
                scrollY: 0,
            });
            await expect(filters(page)).toBeInViewport();
        });
    });
}
