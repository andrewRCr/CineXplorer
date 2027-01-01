import type { Page } from "@playwright/test";
import { certificationOptions, genreOptions } from "@/constants/browseOptions";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import {
    choiceBoxes,
    fits,
    liesOnTop,
    pitch,
    spaceText,
} from "./filter-geometry";
import { expect, test } from "./fixtures";
import { ancestor, boxOf, footOf, menuOpened, topOf } from "./page-geometry";
import {
    bottomBar,
    filterBar,
    foldedButton,
    pageLink,
    readScroll,
    scrollPageBy,
} from "./phone-shell";
import { target } from "./target";
import { atTextSizes } from "./text-size";

const names = ["Genre", "Year", "Rating", "Certification", "Language"];
const opener = (page: Page) =>
    filterBar(page).getByRole("button", { name: /^Filters(?:, \d on)?$/ });
const popup = (page: Page) =>
    page.getByRole("dialog", { name: "Filters", exact: true });
const row = (page: Page, name: string) =>
    popup(page).getByRole("button", { name: new RegExp(`^${name} `) });
const clearAll = (page: Page) =>
    popup(page).getByRole("button", { name: "Clear all", exact: true });
const sort = (page: Page) =>
    filterBar(page).getByRole("combobox", { name: "Sort by", exact: true });

const states = [
    "",
    `?${new URLSearchParams({
        genres: genreOptions
            .map(({ value }) => value)
            .filter(Boolean)
            .join(","),
        certifications: certificationOptions
            .map(({ value }) => value)
            .join(","),
    })}`,
    "?genres=878,10770,53,10752,37&maxYear=2000&maxRating=8.9&language=pt&sortBy=vote_average.desc",
];

test.skip(target.name !== "local", "The pop-up is checked in the local stack");
test.use({
    viewport: { width: 768, height: 720 },
    reducedMotion: "reduce",
    colorScheme: "dark",
});

async function load(page: Page, query = "") {
    await page.goto(`/browse${query}`);
    await expect(page.getByRole("article").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function expectOutline(page: Page, size: number) {
    const panel = popup(page);
    const button = opener(page);
    await expect
        .poll(async () => (await boxOf(panel)).width)
        .toBeCloseTo(26.25 * size, 0);
    await expect(panel).toBeInViewport({ ratio: 1 });
    const [p, b] = await Promise.all([boxOf(panel), boxOf(button)]);
    expect(p.x).toBeCloseTo(b.x, 0);
    expect(b.y + b.height - p.y).toBeCloseTo(1, 0);
    await expect(button).toHaveCSS("border-bottom-width", "0px");
    const fill = await panel.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
    );
    expect(fill).toMatch(/^rgb\(/);
    await expect(button).toHaveCSS("background-color", fill);
    expect(await footOf(panel)).toBeLessThanOrEqual(
        (await topOf(bottomBar(page))) - size / 2 + 0.5,
    );
    await expect(pageLink(page, "History")).toBeVisible();
}

for (const { size, test } of atTextSizes(12, 16, 20, 24)) {
    const widths =
        size === 12
            ? [600]
            : size === 16
              ? [768]
              : size === 20
                ? [1024]
                : [1180, 1280];
    test.describe(`at ${size}px text`, () => {
        test.use({ hasTouch: true });
        test.setTimeout(90_000);

        for (const [index, query] of states.entries()) {
            const label = [
                "everything off",
                "all genres and certifications",
                "the longest values",
            ][index];
            test(`fits and reaches all the choices with ${label}`, async ({
                page,
            }) => {
                await page.route("**/api/movies/browse?*", (route) =>
                    route.fulfill({ json: moviePage(1, 1) }),
                );
                await page.setViewportSize({
                    width: widths[0],
                    height: size * 45,
                });
                await load(page, query);
                await expect(page.locator("html")).toHaveCSS(
                    "font-size",
                    `${size}px`,
                );

                for (const width of widths) {
                    await page.setViewportSize({ width, height: size * 45 });
                    const bar = filterBar(page);
                    const button = opener(page);
                    const panel = popup(page);
                    const clear = clearAll(page);
                    await expect(
                        button.getByText("Filters", { exact: true }),
                    ).toBeVisible();
                    await fits(button.or(sort(page)), bar);
                    expect(await footOf(button)).toBeCloseTo(
                        await footOf(sort(page)),
                        0,
                    );
                    expect((await boxOf(button)).x).toBeLessThan(
                        (await boxOf(sort(page))).x,
                    );
                    await sort(page).tap();
                    const sortList = page.getByRole("listbox", {
                        name: "Sort by",
                    });
                    await menuOpened(sortList);
                    await fits(sortList.getByRole("option"), sortList);
                    await page.keyboard.press("Escape");
                    await expect(sortList).toBeHidden();

                    const barHeight = (await boxOf(bar)).height;
                    await button.tap();
                    await expect(panel).toBeVisible();
                    await expectOutline(page, size);
                    await fits(button, button);
                    expect((await boxOf(bar)).height).toBe(barHeight);
                    await expect(
                        panel.getByText("1 film", { exact: true }),
                    ).toBeVisible();
                    const rows = ancestor(row(page, "Genre"), 3);
                    await pitch(rows.getByRole("button"));
                    await fits(rows.getByRole("button"), rows);
                    await fits(clear, panel);

                    for (const name of names) {
                        await row(page, name).tap();
                        const group = panel.getByRole("group", { name });
                        await expect(group).toBeVisible();
                        await expectOutline(page, size);
                        const footer = await boxOf(clear);
                        const choices = choiceBoxes(group);
                        await pitch(choices);
                        await fits(choices, rows);
                        expect(await boxOf(clear)).toEqual(footer);

                        for (const menu of await group
                            .getByRole("combobox")
                            .all()) {
                            await fits(menu, rows);
                            await menu.tap();
                            const list = panel.getByRole("listbox");
                            await menuOpened(list);
                            await fits(list.getByRole("option"), list);
                            await list
                                .getByRole("option", { selected: true })
                                .tap();
                            await expect(list).toBeHidden();
                            await expect(panel).toBeVisible();
                        }
                        await row(page, name).tap();
                        await expect(group).toBeHidden();
                    }
                    await button.tap();
                    await expect(panel).toBeHidden();
                }

                if (index !== 0) return;
                await opener(page).tap();
                for (const name of names) {
                    await row(page, name).tap();
                    const group = popup(page).getByRole("group", { name });
                    for (const choice of await choiceBoxes(group).all())
                        await choice.tap();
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
                                await group
                                    .getByRole("button")
                                    .allTextContents()
                            ).slice(-1),
                        );
                    for (const menu of await group
                        .getByRole("combobox")
                        .all()) {
                        await menu.tap();
                        const list = popup(page).getByRole("listbox");
                        const last = list.getByRole("option").last();
                        const words = await last.textContent();
                        await last.tap();
                        await expect(menu).toHaveText(words ?? "");
                    }
                    await row(page, name).tap();
                }
                await clearAll(page).tap();
                await expect(clearAll(page)).toBeFocused();
                for (const name of names)
                    await expect(row(page, name)).toHaveAccessibleName(
                        `${name} Any`,
                    );
            });
        }
    });
}

test("the rows scroll between the join and the foot in a short tablet window", async ({
    page,
}) => {
    await page.setViewportSize({ width: 768, height: 480 });
    await load(page);
    await opener(page).click();
    await row(page, "Genre").click();
    await expectOutline(page, 16);
    const rows = ancestor(row(page, "Genre"), 3);
    const before = await boxOf(clearAll(page));
    const count = popup(page).getByText(/^(?:[\d,]+\+?) films$/);
    const countBefore = await boxOf(count);
    await rows.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
    });
    expect(await rows.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await boxOf(clearAll(page))).toEqual(before);
    expect(await boxOf(count)).toEqual(countBefore);
    await expectOutline(page, 16);

    await row(page, "Genre").click();
    await row(page, "Year").click();
    const panel = popup(page);
    for (const end of ["From", "To"]) {
        const label = `${end} year`;
        const menu = panel.getByRole("combobox", { name: label });
        // at the foot of the rows, its list has more room above. each browser's own scroll to it stops elsewhere
        await menu.evaluate((el) => el.scrollIntoView({ block: "end" }));
        await menu.click();
        const list = panel.getByRole("listbox", { name: label });
        await menuOpened(list);
        expect(await topOf(list)).toBeLessThan(await topOf(panel));
        await liesOnTop(list);
        await page.keyboard.press("Escape");
        await expect(list).toBeHidden();
        await expect(panel).toBeVisible();
    }
});

for (const colorScheme of ["dark", "light"] as const) {
    test(`the tablet bar and open filters pass accessibility in ${colorScheme}`, async ({
        page,
    }, info) => {
        await page.emulateMedia({ colorScheme });
        await load(page, "?genres=28,35&certifications=PG,R");
        await scanPage(page, info);
        await scrollPageBy(page, 20);
        await expect(filterBar(page)).toHaveCSS(
            "backdrop-filter",
            "blur(18px) saturate(1.5)",
        );
        await opener(page).click();
        await row(page, "Genre").click();
        await scanPage(page, info);
        await row(page, "Year").click();
        const from = popup(page).getByRole("combobox", { name: "From year" });
        await from.click();
        const list = popup(page).getByRole("listbox", { name: "From year" });
        await menuOpened(list);
        await expect(list).toBeFocused();
        await scanPage(page, info);
    });
}

test("no choice's words pass its edges with the text spacing WCAG allows", async ({
    page,
}) => {
    await load(page);
    await spaceText(page);
    await opener(page).click();
    const rows = ancestor(row(page, "Genre"), 3);
    for (const name of names) {
        await row(page, name).click();
        const group = popup(page).getByRole("group", { name });
        await expect(group).toBeVisible();
        await fits(choiceBoxes(group), rows);
    }
});

test("the word for a filter that is off takes the text's color under the mouse", async ({
    page,
}) => {
    await load(page);
    await opener(page).click();
    const genre = row(page, "Genre");
    const any = genre.getByText("Any", { exact: true });
    const textColor = await genre
        .getByText("Genre", { exact: true })
        .evaluate((el) => getComputedStyle(el).color);
    await row(page, "Language").hover();
    await expect(any).not.toHaveCSS("color", textColor);
    await genre.hover();
    await expect(any).toHaveCSS("color", textColor);
});

test.describe("for all three browsers", () => {
    test.use({ hasTouch: true });

    test("opens by name, tabs through the choices and closes with the right focus", async ({
        page,
    }) => {
        await load(page);
        const button = opener(page);
        const panel = popup(page);
        const genre = row(page, "Genre");
        await button.focus();
        await page.keyboard.press("Enter");
        await expect(panel).toBeVisible();
        for (const name of names) {
            await expect(row(page, name)).toBeFocused();
            await page.keyboard.press("Space");
            const group = panel.getByRole("group", { name });
            await expect(group).toBeVisible();
            const choices = group
                .getByRole("button", { pressed: false })
                .or(group.getByRole("button", { pressed: true }))
                .or(group.getByRole("checkbox", { checked: false }))
                .or(group.getByRole("combobox"));
            for (const choice of await choices.all()) {
                await page.keyboard.press("Tab");
                await expect(choice).toBeFocused();
            }
            await page.keyboard.press("Tab");
        }
        await expect(clearAll(page)).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(sort(page)).toBeFocused();
        await expect(panel).toBeHidden();

        await button.click();
        await expect(genre).toBeFocused();
        await genre.click();
        const drama = panel.getByRole("checkbox", {
            name: "Drama",
            exact: true,
        });
        await ancestor(drama).click();
        await expect(drama).toBeChecked();
        await expect(row(page, "Genre")).toHaveAccessibleName("Genre Drama");
        await page.keyboard.press("Escape");
        await expect(panel).toBeHidden();
        await expect(button).toBeFocused();

        await button.tap();
        await expect(genre).toHaveAttribute("aria-expanded", "false");
        await expect(genre).toBeFocused();
        await button.tap();
        await expect(panel).toBeHidden();
        await expect(button).toBeFocused();
    });

    test("an outside tap only closes, a scroll leaves it open and a click follows its link", async ({
        page,
    }) => {
        await load(page);
        const button = opener(page);
        const panel = popup(page);
        const link = pageLink(page, "Home");

        await button.click();
        await filterBar(page).click();
        await expect(panel).toBeHidden();
        await expect(button).toBeFocused();

        await button.tap();
        await link.tap();
        await expect(page).toHaveURL("/browse");
        await expect(panel).toBeHidden();
        await expect(button).toBeFocused();

        await button.tap();
        await sort(page).tap();
        await expect(panel).toBeHidden();
        const sortList = page.getByRole("listbox", { name: "Sort by" });
        await expect(sortList).toBeVisible();
        await page.keyboard.press("Escape");

        await button.click();
        const outside = page.getByRole("heading", { level: 1 });
        await outside.dispatchEvent("pointerdown", {
            pointerType: "touch",
            clientX: 750,
            clientY: 600,
        });
        await scrollPageBy(page, 20);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(20);
        await outside.dispatchEvent("pointerup", {
            pointerType: "touch",
            clientX: 750,
            clientY: 580,
        });
        await expect(panel).toBeVisible();
        await link.hover();
        await page.mouse.down();
        await expect(panel).toBeHidden();
        await expect(link).toBeFocused();
        await page.mouse.up();
        await expect(page).toHaveURL("/");
    });

    test("a range list can find, apply or clear a year while Filters stays open", async ({
        page,
    }) => {
        const requests: string[] = [];
        await page.route("**/api/movies/browse?*", (route) => {
            requests.push(route.request().url());
            return route.fulfill({ json: moviePage(1, 1) });
        });
        await load(page, "?minYear=1990&maxYear=2010");
        const panel = popup(page);
        await opener(page).click();
        await row(page, "Year").click();
        const from = panel.getByRole("combobox", { name: "From year" });
        const to = panel.getByRole("combobox", { name: "To year" });
        await from.focus();
        for (const key of ["Home", "End", "ArrowLeft", "ArrowRight"])
            await page.keyboard.press(key);
        await expect(from).toHaveAttribute("aria-expanded", "false");
        await expect(from).toHaveText("1990");
        await page.keyboard.type("2005");
        const fromList = panel.getByRole("listbox", { name: "From year" });
        await expect(fromList).toBeFocused();
        await expect(
            fromList.getByRole("option", { name: "2011", exact: true }),
        ).toHaveCount(0);
        const id = await fromList
            .getByRole("option", { name: "2005", exact: true })
            .getAttribute("id");
        if (!id) throw new Error("Expected an addressable year option");
        await expect(fromList).toHaveAttribute("aria-activedescendant", id);
        await expect(page).toHaveURL("/browse?minYear=1990&maxYear=2010");
        expect(requests).toHaveLength(1);
        await page.keyboard.press("Enter");
        await expect(from).toHaveText("2005");
        await expect(panel).toBeVisible();
        await expect(page).toHaveURL("/browse?minYear=2005&maxYear=2010");
        await expect.poll(() => requests.length).toBe(2);

        await to.click();
        const toList = panel.getByRole("listbox", { name: "To year" });
        await expect(
            toList.getByRole("option", { name: "2004", exact: true }),
        ).toHaveCount(0);
        await page.keyboard.press("Escape");
        await expect(toList).toBeHidden();
        await expect(to).toBeFocused();
        expect(requests).toHaveLength(2);
        await to.click();
        await toList.getByRole("option", { name: "Any", exact: true }).click();
        await expect(to).toHaveText("Any");
        await expect(from).toHaveText("2005");
        await expect(page).toHaveURL("/browse?minYear=2005");
        await expect.poll(() => requests.length).toBe(3);
        await expect(panel).toBeVisible();
    });
});

const forms = [
    {
        name: "phone",
        width: 800,
        height: 390,
        button: "Filters, 1 on",
        dialog: "Filters",
        first: "Genre Action",
    },
    {
        name: "tablet",
        width: 800,
        height: 844,
        button: "Filters, 1 on",
        dialog: "Filters",
        first: "Genre Action",
    },
    {
        name: "wide",
        width: 1280,
        height: 844,
        button: "Genre: Action",
        dialog: "Genre",
        first: "Any",
    },
];

test.describe("the bar as the page scrolls", () => {
    for (const { name, width, height, dialog, first } of forms.slice(1)) {
        test.describe(name, () => {
            test.use({ viewport: { width, height } });
            const control = (page: Page) =>
                filterBar(page).getByRole("button", {
                    name: dialog,
                    exact: true,
                });
            const panel = (page: Page) =>
                page.getByRole("dialog", { name: dialog, exact: true });

            test("an open pop-up keeps its bar in view", async ({ page }) => {
                await load(page);
                await control(page).click();
                const choice = panel(page).getByRole("button", {
                    name: name === "wide" ? first : "Genre Any",
                    exact: true,
                });
                await expect(choice).toBeFocused();
                await choice.evaluate((el: HTMLElement) => el.blur());
                await scrollPageBy(page, 600);
                expect(await readScroll(page)).toBeGreaterThan(200);
                await expect(control(page)).toBeInViewport();
                await expect(panel(page)).toBeInViewport();
                await expect(foldedButton(page)).toHaveCount(0);
            });

            test("a press delivered as the bar folds brings it back", async ({
                page,
            }) => {
                await load(page);
                await scrollPageBy(page, 190);
                await control(page).evaluate((button: HTMLElement) => {
                    window.addEventListener(
                        "scroll",
                        () => requestAnimationFrame(() => button.click()),
                        { once: true },
                    );
                });
                await scrollPageBy(page, 40);
                expect(await readScroll(page)).toBeGreaterThan(200);
                await expect(control(page)).toBeInViewport();
                await expect(panel(page)).toBeInViewport();
            });
        });
    }

    test("keyboard focus keeps the tablet bar in view", async ({ page }) => {
        await load(page);
        await opener(page).focus();
        await page.keyboard.press("Tab");
        await expect(sort(page)).toBeFocused();
        await scrollPageBy(page, 600);
        expect(await readScroll(page)).toBeGreaterThan(200);
        await expect(sort(page)).toBeInViewport();
    });
});

for (const { test } of atTextSizes(16).slice(0, 1))
    test("a server error clears the tablet filter pop-up and returns to its usual place", async ({
        page,
    }) => {
        await page.route("**/api/movies/browse?*genres=*", (route) =>
            route.fulfill({ status: 500, json: { detail: "Unavailable" } }),
        );
        await load(page);
        await expect(page.locator("html")).toHaveCSS("font-size", "16px");
        const usualFoot = (await topOf(bottomBar(page))) - 12;
        await opener(page).click();
        await row(page, "Genre").click();
        const panel = popup(page);
        await ancestor(
            panel.getByRole("checkbox", { name: "Drama", exact: true }),
        ).click();

        const notice = page.getByRole("status", {
            name: /^Something went wrong/,
        });
        await expect(notice).toBeInViewport({ ratio: 1 });
        await expect
            .poll(async () => (await topOf(panel)) - (await footOf(notice)))
            .toBeGreaterThanOrEqual(0);

        await page.keyboard.press("Escape");
        await expect(panel).toBeHidden();
        await expect.poll(() => footOf(notice)).toBeCloseTo(usualFoot, 0);
    });

test.describe("changing form for all three browsers", () => {
    for (const from of forms) {
        for (const to of forms.filter((form) => form !== from)) {
            for (const at of ["filters", "sort", "outside"]) {
                test(`from ${from.name} to ${to.name} with focus ${at === "outside" ? "outside" : `in ${at}`}`, async ({
                    page,
                }) => {
                    await page.setViewportSize({
                        width: from.width,
                        height: from.height,
                    });
                    const query = "?genres=28&sortBy=release_date.desc";
                    await load(page, query);
                    const outside = page
                        .getByRole("article")
                        .first()
                        .getByRole("link")
                        .first();
                    const list = page.getByRole("listbox", { name: "Sort by" });
                    const body = page.locator("body");
                    if (at === "filters") {
                        await filterBar(page)
                            .getByRole("button", {
                                name: from.button,
                                exact: true,
                            })
                            .click();
                        await expect(
                            page
                                .getByRole("dialog", { name: from.dialog })
                                .getByRole("button", {
                                    name: from.first,
                                    exact: true,
                                }),
                        ).toBeFocused();
                        if (from.name === "phone")
                            await expect(body).toHaveAttribute(
                                "data-scroll-lock",
                                "",
                            );
                    } else if (at === "sort") {
                        await sort(page).click();
                        await expect(list).toBeFocused();
                    } else {
                        await outside.focus();
                        await expect(outside).toBeFocused();
                    }

                    await page.setViewportSize({
                        width: to.width,
                        height: to.height,
                    });
                    const arrival = filterBar(page).getByRole("button", {
                        name: to.button,
                        exact: true,
                    });
                    await expect(arrival).toHaveAttribute(
                        "aria-expanded",
                        "false",
                    );
                    await expect(page.getByRole("dialog")).toHaveCount(0);
                    await expect(list).toBeHidden();
                    await expect(body).not.toHaveAttribute(
                        "data-scroll-lock",
                        "",
                    );
                    await expect(sort(page)).toHaveText("Newest");
                    await expect(
                        at === "outside" ? outside : arrival,
                    ).toBeFocused();
                    await expect(page).toHaveURL(`/browse${query}`);
                });
            }
        }
    }
});
