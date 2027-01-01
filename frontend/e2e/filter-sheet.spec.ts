import type { Locator, Page } from "@playwright/test";
import { certificationOptions, genreOptions } from "@/constants/browseOptions";
import { scanPage } from "./axe";
import { movieDetail, moviePage } from "./catalogue";
import { expect, test } from "./fixtures";
import { waitForFilmReady } from "./film-ready";
import { choiceBoxes, fits, pitch, spaceText } from "./filter-geometry";
import {
    ancestor,
    backdropOf,
    boxOf,
    footOf,
    menuOpened,
} from "./page-geometry";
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

    test("announces the films after a filter choice and then a sort", async ({
        page,
    }) => {
        await page.route("**/api/movies/browse?*", (route) => {
            const params = new URL(route.request().url()).searchParams;
            if (params.get("sort_by") === "release_date.desc")
                return route.fulfill({ json: moviePage(41, 1) });
            if (params.has("genres"))
                return route.fulfill({ json: moviePage(21, 3, null, 1970) });
            return route.fulfill({ json: moviePage(1, 1) });
        });

        await load(page);
        const live = page.getByRole("status", { name: "", exact: true });
        await filters(page).click();
        await row(page, "Genre").click();
        const drama = sheet(page).getByRole("checkbox", {
            name: "Drama",
            exact: true,
        });
        await ancestor(drama).tap();
        await expect(drama).toBeChecked();
        await expect(button(sheet(page), "Show 1,970 films")).toBeVisible();
        await expect(live).toHaveText("1,970 films");

        await button(sheet(page), "Show 1,970 films").click();
        await expect(sheet(page)).toBeHidden();
        await sort(page).click();
        await page.getByRole("option", { name: "Newest", exact: true }).click();
        await expect(
            page.getByRole("article", { name: "Movie 41" }),
        ).toBeVisible();
        await expect(live).toHaveText("1 film");
    });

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

    test("runs on under the window's foot with its dimming, and leaves whole", async ({
        page,
    }) => {
        await load(page);
        await filters(page).tap();
        await expect(row(page, "Genre")).toBeFocused();
        // Safari colors its bottom bar's surroundings from any fixed layer up to 1.05 times as tall as the window
        for (const layer of [ancestor(sheet(page)), backdropOf(sheet(page))])
            expect((await boxOf(layer)).height).toBeGreaterThan(844 * 1.1);
        const fill = await sheet(page).evaluate((content) => {
            const under = getComputedStyle(content, "::after");
            return {
                color: getComputedStyle(content).backgroundColor,
                under: under.backgroundColor,
                underHeight: parseFloat(under.height),
            };
        });
        expect(fill.underHeight).toBeGreaterThan(100);
        expect(fill.under).toBe(fill.color);
        await expect
            .poll(async () => {
                const box = await boxOf(sheet(page));
                return box.y + box.height;
            })
            .toBeCloseTo(844, 0);

        const lowest = sheet(page).evaluate(
            (content) =>
                new Promise<number>((resolve) => {
                    content.addEventListener("animationstart", () => {
                        const [slide] = content.getAnimations();
                        const end = slide.effect?.getComputedTiming().endTime;
                        slide.pause();
                        slide.currentTime = Number(end) - 0.01;
                        resolve(content.getBoundingClientRect().top);
                        slide.play();
                    });
                }),
        );
        await close(page).tap();
        expect(await lowest).toBeGreaterThan(844 + fill.underHeight - 1);
        await expect(sheet(page)).toBeHidden();
    });

    test("stays open, with its row and focus, as the phone is turned", async ({
        page,
    }) => {
        await load(page);
        await filters(page).tap();
        await row(page, "Rating").tap();
        for (const [width, height] of [
            [844, 390],
            [390, 844],
        ]) {
            await page.setViewportSize({ width, height });
            await expect.poll(() => footOf(sheet(page))).toBe(height);
            await expect(row(page, "Rating")).toHaveAttribute(
                "aria-expanded",
                "true",
            );
            await expect(row(page, "Rating")).toBeFocused();
        }
        await showFilms(page).tap();
        await expect(sheet(page)).toBeHidden();
        await expect(filters(page)).toBeFocused();
    });

    test("no choice's words pass its edges with the text spacing WCAG allows", async ({
        page,
    }) => {
        await load(page);
        await spaceText(page);
        await filters(page).tap();
        for (const name of rowNames) {
            await row(page, name).tap();
            const group = sheet(page).getByRole("group", { name });
            // Chromium keeps 15px of each for a scrollbar, as no phone does, so these are close together
            for (const width of [360, 375, 390, 397, 402, 412, 430, 440]) {
                await page.setViewportSize({ width, height: 844 });
                await pitch(choiceBoxes(group));
                await fits(choiceBoxes(group), rows(page));
            }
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
        await row(page, "Genre").click();
        await expect(
            sheet(page)
                .getByRole("group", { name: "Genre" })
                .getByRole("checkbox", { checked: true }),
        ).toHaveCount(2);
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
        /** the visitor's place as last saved for the one list this page has shown */
        const savedPlace = (page: Page) =>
            page.evaluate(() => {
                const key = Object.keys(sessionStorage).find((name) =>
                    name.startsWith("scroll-"),
                );
                const saved: { position?: number } = JSON.parse(
                    sessionStorage.getItem(key ?? "") ?? "{}",
                );
                return saved;
            });
        /** every place saved for the visitor since the sheet was last about to open */
        const placesSaved = (page: Page) =>
            page.evaluate(() => {
                const places: number[] = JSON.parse(
                    document.documentElement.dataset.places ?? "[]",
                );
                return places;
            });
        /** the films a visitor can see in some part, by title */
        const filmsInView = (page: Page) =>
            page
                .getByRole("article", { includeHidden: true })
                .evaluateAll((films) =>
                    films
                        .filter((film) => {
                            const { top, bottom } =
                                film.getBoundingClientRect();
                            return bottom > 0 && top < window.innerHeight;
                        })
                        .map((film) => film.getAttribute("aria-label")),
                );

        test.beforeEach(async ({ page }) => {
            await page.addInitScript(() => {
                const write = Storage.prototype.setItem;
                Storage.prototype.setItem = function (key, value) {
                    write.call(this, key, value);
                    if (!key.startsWith("scroll-")) return;
                    const { dataset } = document.documentElement;
                    dataset.places = JSON.stringify([
                        ...JSON.parse(dataset.places ?? "[]"),
                        JSON.parse(value).position,
                    ]);
                };
            });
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

        /** taps a film where it shows, so the page doesn't move to bring it into view */
        async function openFilmInView(page: Page) {
            await page.route(/\/api\/movies\/\d+$/, (route) =>
                route.fulfill({
                    json: movieDetail(
                        Number(route.request().url().split("/").at(-1)),
                    ),
                }),
            );
            const spot = await page
                .getByRole("article")
                .getByRole("link", { name: /^Movie \d+$/ })
                .evaluateAll((links) => {
                    for (const link of links) {
                        const box = link.getBoundingClientRect();
                        const spot = {
                            x: box.x + box.width / 2,
                            y: box.y + box.height / 2,
                        };
                        const top = document.elementFromPoint(spot.x, spot.y);
                        if (link.contains(top)) return spot;
                    }
                    throw new Error("Expected a film in view to press");
                });
            await page.touchscreen.tap(spot.x, spot.y);
            await expect(
                page.getByRole("heading", { name: /^Movie \d+$/ }),
            ).toBeVisible();
            await waitForFilmReady(page);
        }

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
                    window.scrollTo({ top: 5040, behavior: "instant" }),
                );
                expect((await pageHold(page)).scrollY).toBe(5040);
            }).toPass();
            await thirdPage;
            await expect(foldedButton(page)).toBeVisible();
            // back up a little, which brings the bar and its Filters back
            await scrollPageBy(page, -40);
            await expectShellOpen(page);
            await expect.poll(() => filmsInView(page)).not.toEqual([]);
            const seen = await filmsInView(page);
            await expect
                .poll(async () => (await savedPlace(page)).position)
                .toBe(5000);
            await page.evaluate(
                () => delete document.documentElement.dataset.places,
            );
            await filters(page).tap();
            await expect(sheet(page)).toBeVisible();
            expect(await pageHold(page)).toEqual(
                phone === "an iPhone"
                    ? { isPinned: true, top: -5000, scrollY: 0 }
                    : { isPinned: false, top: 0, scrollY: 5000 },
            );
            return { seen, next };
        }

        test("the films stay behind the sheet, and where they were once it closes", async ({
            page,
        }) => {
            const { seen, next } = await openDownTheList(page);
            expect(await filmsInView(page)).toEqual(seen);
            // pinning moves the window to 0, which reads as a scroll and saves the place again
            if (phone === "an iPhone")
                await expect.poll(() => placesSaved(page)).not.toEqual([]);
            const length = () =>
                page.evaluate(() => document.body.scrollHeight);
            const before = await length();
            const held = await pageHold(page);
            next();
            await expect.poll(length).toBeGreaterThan(before);
            expect(await pageHold(page)).toEqual(held);
            expect(await filmsInView(page)).toEqual(seen);

            // nothing is on, so none of these changes anything
            await row(page, "Genre").tap();
            await button(
                sheet(page).getByRole("group", { name: "Genre" }),
                "Any",
            ).tap();
            expect(await pageHold(page)).toEqual(held);
            await button(sheet(page), "Clear all").tap();
            expect(await pageHold(page)).toEqual(held);
            expect(await filmsInView(page)).toEqual(seen);

            await button(sheet(page), "Show 160 films").tap();
            await expect(sheet(page)).toBeHidden();
            await expect
                .poll(() => pageHold(page))
                .toEqual({ isPinned: false, top: 0, scrollY: 5000 });
            expect(await filmsInView(page)).toEqual(seen);

            await openFilmInView(page);
            expect((await savedPlace(page)).position).toBe(5000);
            const places = await placesSaved(page);
            expect(places.filter((place) => place !== 5000)).toEqual([]);
            await page
                .getByRole("link", { name: "Back to Results", exact: true })
                .tap();
            await expect.poll(() => filmsInView(page)).toEqual(seen);
            expect(await pageHold(page)).toEqual({
                isPinned: false,
                top: 0,
                scrollY: 5000,
            });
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
            const firstFilm = page.getByRole("article", {
                name: "Movie 501",
                exact: true,
                includeHidden: true,
            });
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
