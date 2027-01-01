import type { Locator, Page } from "@playwright/test";
import { reuseFilmLists } from "./browse-films";
import { moviePage } from "./catalogue";
import { expect, test } from "./fixtures";
import { filterBarTransitions } from "./phone-shell";
import { certificationOptions, genreOptions } from "@/constants/browseOptions";
import { scanPage } from "./axe";
import { liesOnTop } from "./filter-geometry";
import {
    ancestor,
    boxOf,
    footOf,
    menuOpened,
    pageWidth,
    topOf,
} from "./page-geometry";
import { target } from "./target";
import { atTextSizes } from "./text-size";

const filterRow = (page: Page) =>
    page.getByRole("navigation", { name: "Film filters", includeHidden: true });

const control = (page: Page, role: "button" | "combobox", name: string) =>
    page.getByRole(role, { name, exact: true, includeHidden: true });

// the back-to-top button follows the same scroll threshold, so its arrival means the scroll has been seen
async function scrolledPastThreshold(page: Page) {
    await expect(control(page, "button", "Scroll to top")).toBeVisible();
}

// a scroll has settled once two readings of the position agree
async function scrollSettled(page: Page) {
    let last = -1;
    await expect
        .poll(async () => {
            const now = await page.evaluate(() => window.scrollY);
            const settled = now === last;
            last = now;
            return settled;
        })
        .toBe(true);
}

async function wheelDown(page: Page, distance = 600) {
    await page.mouse.move(640, 700);
    await page.mouse.wheel(0, distance);
    await scrolledPastThreshold(page);
    await scrollSettled(page);
}

// the page's own scroll handling runs in animation frames, so let two pass before reading what it did
async function framesPassed(page: Page) {
    await page.evaluate(
        () =>
            new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
    );
}

async function tabToRating(page: Page) {
    const rating = trigger(page, "Rating");
    await trigger(page, "Year").focus();
    await page.keyboard.press("Tab");
    await expect(rating).toBeFocused();
    return rating;
}

// a choice lands with the address it writes, which also returns the page to the top
async function chooseWithMouse(page: Page, name: string) {
    const select = control(page, "combobox", name);
    await select.click();
    const option = page.getByRole("option").nth(1);
    const label = await option.innerText();
    await option.click();
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect(select).toContainText(label);
}

test.describe("folding and reach", () => {
    test.beforeEach(async ({ page }) => {
        await reuseFilmLists(page);
        await page.goto("/browse");
        await expect(trigger(page, "Genre")).toBeVisible();
    });

    test("keyboard focus keeps the filter row in view while the page scrolls", async ({
        page,
    }) => {
        const rating = await tabToRating(page);

        await page.keyboard.press("PageDown");
        await scrolledPastThreshold(page);
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
        await expect(rating).toBeFocused();
        await expect(rating).toBeInViewport();
    });

    test("a mouse choice leaves the filter row free to slide away, out of reach", async ({
        page,
    }) => {
        await chooseWithMouse(page, "Sort by");

        await wheelDown(page);
        await expect(filterRow(page)).toHaveAttribute("aria-hidden", "true");
        await expect(filterRow(page)).toHaveAttribute("inert");
        await expect(control(page, "combobox", "Sort by")).not.toBeFocused();
    });

    test("a scroll up of 15 px brings the slid-away row back, however far the page went down first", async ({
        page,
    }) => {
        // instant steps, so each is one scroll of exactly that distance
        const scrollBy = (top: number) =>
            page.evaluate(
                (top) => window.scrollBy({ top, behavior: "instant" }),
                top,
            );
        await scrollBy(300);
        await scrolledPastThreshold(page);
        await expect(filterRow(page)).toHaveAttribute("aria-hidden", "true");
        await scrollBy(14);
        await framesPassed(page);
        await scrollBy(-15);
        await framesPassed(page);
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
    });

    test("an open list keeps the filter row in view while the page scrolls", async ({
        page,
    }) => {
        await sort(page).click();
        const list = page.getByRole("listbox");
        await expect(list).toBeVisible();

        await wheelDown(page);
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
        await expect(list).toBeInViewport();
    });

    test("a list left open by a cancelled press keeps the filter row in view, and its choices work", async ({
        page,
    }) => {
        const menu = sort(page);
        await menu.click();
        const list = page.getByRole("listbox");
        await expect(list).toBeFocused();
        // pressing the trigger again and releasing away from it leaves the list open with focus on the trigger
        await menu.hover();
        await page.mouse.down();
        await page.mouse.move(640, 700, { steps: 6 });
        await page.mouse.up();
        await expect(menu).toBeFocused();
        await expect(menu).toHaveAttribute("aria-expanded", "true");

        await wheelDown(page);
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
        const option = list.getByRole("option").nth(1);
        const label = await option.innerText();
        await option.click();
        await expect(menu).toContainText(label);
    });

    test("a list opened as a scroll down crosses the threshold stays in reach, and its choices work", async ({
        page,
    }) => {
        const menu = sort(page);
        await page.evaluate(() =>
            window.scrollTo({ top: 190, behavior: "instant" }),
        );
        await scrollSettled(page);
        // the list opens just after the scroll is reported, before the page has handled it
        await menu.evaluate((trigger: HTMLElement) =>
            window.addEventListener("scroll", () => trigger.click(), {
                once: true,
            }),
        );
        await page.evaluate(() =>
            window.scrollBy({ top: 40, behavior: "instant" }),
        );
        await scrolledPastThreshold(page);
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await framesPassed(page);
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
        const option = page.getByRole("listbox").getByRole("option").nth(1);
        const label = await option.innerText();
        await option.click();
        await expect(menu).toContainText(label);
    });

    test("a keyboard change after a mouse choice keeps the filter row in view", async ({
        page,
    }) => {
        await chooseWithMouse(page, "Sort by");
        const sort = control(page, "combobox", "Sort by");
        const chosen = await sort.innerText();
        await page.keyboard.press("ArrowRight");
        await expect(sort).not.toHaveText(chosen);

        await page.keyboard.press("PageDown");
        await scrolledPastThreshold(page);
        await scrollSettled(page);
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
        await expect(sort).toBeFocused();
    });

    test("a click in the filter row after a scroll opens its list without the row sliding away", async ({
        page,
    }) => {
        await tabToRating(page);
        await wheelDown(page);

        const menu = sort(page);
        await menu.click();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
        await expect(page.getByRole("listbox")).toBeInViewport();
    });

    test("Clear all keeps its room while it is out of reach", async ({
        page,
    }) => {
        const gap = async () => {
            const [language, label] = await Promise.all([
                boxOf(trigger(page, "Language")),
                boxOf(filterRow(page).getByText("Sort by", { exact: true })),
            ]);
            return label.x - language.x - language.width;
        };
        const cleared = await gap();
        await expect(clearAll(page)).toHaveCount(0);
        await trigger(page, "Language").focus();
        await page.keyboard.press("Tab");
        await expect(sort(page)).toBeFocused();
        await open(page, "Genre");
        await ancestor(
            dialog(page, "Genre").getByRole("checkbox", {
                name: "Drama",
                exact: true,
            }),
        ).click();
        await page.keyboard.press("Escape");
        await expect(clearAll(page)).toBeVisible();
        expect(await gap()).toBeCloseTo(cleared, 0);
    });

    test("Clear all gives focus to Genre and the row slides away after focus leaves", async ({
        page,
    }) => {
        await open(page, "Genre");
        await ancestor(
            dialog(page, "Genre").getByRole("checkbox", {
                name: "Action",
                exact: true,
            }),
        ).click();
        const clear = control(page, "button", "Clear all");
        await expect(clear).toBeVisible();
        await clear.focus();
        await expect(clear).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(clear).toBeHidden();
        const genre = trigger(page, "Genre");
        await expect(genre).toBeFocused();
        await wheelDown(page);
        await expect(genre).toBeInViewport();
        await page.keyboard.press("Tab");
        await sort(page).focus();
        await page.keyboard.press("Tab");
        await wheelDown(page, 100);
        await expect(filterRow(page)).toHaveAttribute("inert");
    });

    test("at 390px wide a hidden filter row is wholly above the window", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 800 });
        // loaded at this width, since a window that becomes a phone's brings the row back wherever the page is by then
        await page.reload();
        await expect(control(page, "button", "Filters")).toBeVisible();
        await expect(page.getByRole("article").first()).toBeVisible();
        await jumpTo(page, 600);
        await expect(filterRow(page)).toHaveAttribute("inert");
        await expect(filterRow(page)).toHaveCSS("transition-duration", "0.24s");
        await expect
            .poll(() =>
                filterRow(page).evaluate(
                    (row) => row.getBoundingClientRect().bottom,
                ),
            )
            .toBeLessThanOrEqual(0);
    });

    test("with reduced motion a pop-up appears and goes at once, and the row folds without a transition", async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await open(page, "Genre");
        const popup = dialog(page, "Genre");
        await expect(popup).toHaveCSS("animation-name", "none");
        await page.keyboard.press("Escape");
        await expect(popup).toBeHidden();
        const moved = await filterBarTransitions(page);
        await page.getByRole("heading", { level: 1 }).click();
        await jumpTo(page, 600);
        await expect(filterRow(page)).toHaveAttribute("inert");
        await framesPassed(page);
        expect(await moved.jsonValue()).toEqual([]);
    });
    test("Tab moves from the filter row to the catalogue", async ({ page }) => {
        await sort(page).focus();
        await page.keyboard.press("Tab");
        const windows = page.getByRole("navigation", {
            name: "Release windows",
        });
        await expect(
            windows.getByRole("link", { name: "All films" }),
        ).toBeFocused();
    });
});

const jumpTo = (page: Page, top: number) =>
    page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), top);

const names = ["Genre", "Year", "Rating", "Certification", "Language"];
const trigger = (page: Page, name: string) =>
    filterRow(page).getByRole("button", {
        name: new RegExp(`^${name}(?::|$)`),
    });
const sort = (page: Page) =>
    filterRow(page).getByRole("combobox", { name: "Sort by", exact: true });
const dialog = (page: Page, name: string) =>
    page.getByRole("dialog", { name, exact: true });
const clearAll = (page: Page) =>
    filterRow(page).getByRole("button", { name: "Clear all" });

async function open(page: Page, name: string) {
    await trigger(page, name).click();
    await expect(dialog(page, name)).toBeVisible();
}

function choices(popup: Locator, name: string, drawn = false) {
    const group = popup.getByRole("group", { name, exact: true });
    const boxes = group.getByRole("checkbox");
    return group.getByRole("button").or(drawn ? ancestor(boxes) : boxes);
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

async function fit(controls: Locator, holder: Locator, touch = false) {
    const area = await holder.elementHandle();
    try {
        const problems = await controls.evaluateAll(
            (elements, { area, touch }) => {
                if (!area)
                    throw new Error("Expected a visible area for controls");
                const range = document.createRange();
                const within = (a: DOMRect, b: DOMRect) =>
                    a.left >= b.left - 1 &&
                    a.right <= b.right + 1 &&
                    a.top >= b.top - 1 &&
                    a.bottom <= b.bottom + 1;
                return elements.flatMap((element) => {
                    if (
                        area.getBoundingClientRect().height >
                        element.getBoundingClientRect().height
                    )
                        element.scrollIntoView({
                            block: "nearest",
                            behavior: "instant",
                        });
                    const rect = element.getBoundingClientRect();
                    const bounds = area.getBoundingClientRect();
                    const words = document.createTreeWalker(
                        element,
                        NodeFilter.SHOW_TEXT,
                    );
                    const name =
                        element.getAttribute("aria-label") ??
                        element.textContent;
                    const errors = [];
                    if (
                        !within(rect, bounds) ||
                        rect.left < 0 ||
                        rect.right > document.documentElement.clientWidth + 1
                    )
                        errors.push(`${name} is outside its bounds`);
                    while (words.nextNode()) {
                        if (!words.currentNode.textContent?.trim()) continue;
                        range.selectNodeContents(words.currentNode);
                        if (
                            [...range.getClientRects()].some(
                                (word) => !within(word, rect),
                            )
                        )
                            errors.push(`${name} has cut text`);
                    }
                    // a finger needs room round the center, and a mouse the center alone
                    const presses = touch
                        ? [
                              [-23, 0],
                              [23, 0],
                              [0, -23],
                              [0, 23],
                          ]
                        : [[0, 0]];
                    for (const [x, y] of presses) {
                        const hit = document.elementFromPoint(
                            rect.x + rect.width / 2 + x,
                            rect.y + rect.height / 2 + y,
                        );
                        if (!element.contains(hit))
                            errors.push(`${name} misses ${x},${y}`);
                    }
                    return errors;
                });
            },
            { area, touch },
        );
        expect.soft(problems).toEqual([]);
    } finally {
        await area?.dispose();
    }
}

const rowControls = (page: Page) =>
    names
        .map((name) => trigger(page, name))
        .reduce((row, button) => row.or(button), sort(page))
        .or(clearAll(page));

async function checkJoin(page: Page, name: string, size: number) {
    const button = trigger(page, name);
    const popup = dialog(page, name);
    const edge = await pageWidth(page);
    await expect
        .poll(async () => {
            const [p, b] = await Promise.all([boxOf(popup), boxOf(button)]);
            return Math.abs(p.x - Math.min(b.x, edge - size - p.width));
        })
        .toBeLessThan(1.25);
    const [p, b] = await Promise.all([boxOf(popup), boxOf(button)]);
    expect(b.y + b.height - p.y).toBeCloseTo(1, 0);
    await expect(button).toHaveCSS("border-bottom-width", "0px");
    // the control's fill covers the panel's top edge directly under it
    const joined = await button.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return element.contains(
            document.elementFromPoint(
                rect.x + rect.width / 2,
                rect.bottom - 0.5,
            ),
        );
    });
    expect(joined).toBe(true);
}

const windows: Record<number, number[]> = {
    12: [768, 1024, 1180, 1280, 1920, 1100],
    16: [1024, 1180, 1280, 1920, 1100],
    20: [1280, 1920],
    24: [1536, 1920],
};

for (const { size, test } of atTextSizes(12, 16, 20, 24)) {
    for (const { label, query } of [
        { label: "no filters", query: "" },
        { label: "all genres and certifications", query: `?${all}` },
        { label: "the longest values", query: `?${long}` },
    ]) {
        test(`fits the row and pop-ups with ${label} at ${size}px text`, async ({
            page,
        }) => {
            // up to six windows in one test
            test.setTimeout(60_000);
            await page.emulateMedia({ reducedMotion: "reduce" });
            for (const [i, width] of (
                windows[size] ?? [64 * size, 1920]
            ).entries()) {
                await page.setViewportSize({
                    width,
                    height: width === 1100 ? 320 : size * 45,
                });
                if (i === 0) {
                    await page.goto(`/browse${query}`);
                    await expect(page.locator("html")).toHaveCSS(
                        "font-size",
                        `${size}px`,
                    );
                    await expect(
                        page.getByRole("article").first(),
                    ).toBeVisible();
                    await page.evaluate(() =>
                        document.fonts.ready.then(() => undefined),
                    );
                }
                await expect(trigger(page, "Genre")).toBeVisible();
                // the row fits itself to a new width as the next frame is drawn, so it can be read too soon
                await expect
                    .poll(async () => {
                        const tops = await rowControls(page).evaluateAll(
                            (parts) =>
                                parts.map(
                                    (part) => part.getBoundingClientRect().y,
                                ),
                        );
                        return Math.max(...tops) - Math.min(...tops);
                    })
                    .toBeLessThan(1);
                await fit(rowControls(page), filterRow(page));
                for (const name of names) {
                    await open(page, name);
                    const popup = dialog(page, name);
                    await checkJoin(page, name, size);
                    const group = popup.getByRole("group", { name });
                    const items = choices(popup, name, true);
                    const menus = group.getByRole("combobox");
                    await fit(items.or(menus), popup);
                    for (const menu of await menus.all()) {
                        await menu.click();
                        const list = popup.getByRole("listbox");
                        await menuOpened(list);
                        await fit(list.getByRole("option"), list);
                        // the one in use changes nothing for the next window
                        await list
                            .getByRole("option", { selected: true })
                            .click();
                        await expect(list).toBeHidden();
                        await expect(popup).toBeVisible();
                    }
                    await page.keyboard.press("Escape");
                    await expect(popup).toBeHidden();
                }
                await sort(page).click();
                const sorts = page.getByRole("listbox", { name: "Sort by" });
                await menuOpened(sorts);
                await fit(sorts.getByRole("option"), sorts);
                await page.keyboard.press("Escape");
                await expect(sorts).toBeHidden();
            }
        });
    }
}

for (const { size, test: sized } of atTextSizes(16, 24)) {
    // headless Chromium hides scrollbars, and one takes its room from the row
    const test = sized.extend<object, object>({
        launchOptions: [
            async ({ launchOptions }, use) =>
                use({
                    ...launchOptions,
                    ignoreDefaultArgs: ["--hide-scrollbars"],
                }),
            { scope: "worker" },
        ],
    });
    test(`the longest values fit on one line beside a scrollbar where the row begins at ${size}px text`, async ({
        page,
    }) => {
        const width = 64 * size;
        await page.setViewportSize({ width, height: size * 45 });
        await page.goto(`/browse?${long}`);
        await expect(clearAll(page)).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await expect(page.locator("html")).toHaveCSS("font-size", `${size}px`);
        expect(
            await page.evaluate(() => document.documentElement.clientWidth),
        ).toBeLessThan(width);
        await expect
            .poll(async () => {
                const [first, last] = await Promise.all([
                    boxOf(trigger(page, "Genre")),
                    boxOf(sort(page)),
                ]);
                return Math.abs(last.y - first.y);
            })
            .toBeLessThan(1);
        await fit(rowControls(page), filterRow(page));
    });

    test(`gives up its room in the same order beside a scrollbar at ${size}px text`, ({
        page,
    }) => givesUpItsRoom(page, size));
}

/** narrows a wide row with the longest values to where a row begins, then gives its text WCAG's spacing */
async function givesUpItsRoom(page: Page, size: number) {
    const height = 50 * size;
    await page.setViewportSize({ width: 80 * size, height });
    await page.goto(`/browse?${long}`);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const words = filterRow(page).getByText("Sort by", { exact: true });
    const gap = async () => {
        const [clear, label] = await Promise.all([
            boxOf(clearAll(page)),
            boxOf(words),
        ]);
        return label.x - clear.x - clear.width;
    };
    const expectOneLineWithWords = async () => {
        await expect(words).toBeVisible();
        // a row that hasn't fitted itself yet can be wrapped
        await expect
            .poll(async () => {
                const [first, last] = await Promise.all([
                    boxOf(trigger(page, "Genre")),
                    boxOf(sort(page)),
                ]);
                return Math.abs(last.y - first.y);
            })
            .toBeLessThan(1);
    };
    const leastGap = size / 2;
    const roomyGap = await gap();
    expect(roomyGap).toBeGreaterThan(leastGap);
    await page.setViewportSize({ width: 67.5 * size, height });
    // the row fits itself to a new width as the next frame is drawn
    await expect.poll(gap).toBeLessThan(roomyGap);
    await expectOneLineWithWords();
    // the words stay until the gap is no wider than any other in the row
    const spare = (await gap()) - leastGap;
    await page.setViewportSize({
        width: Math.ceil(67.5 * size - spare),
        height,
    });
    await expect
        .poll(async () => Math.abs((await gap()) - leastGap))
        .toBeLessThan(1.5);
    await expectOneLineWithWords();
    await page.setViewportSize({ width: 64 * size, height });
    await expect(words).toBeHidden();
    await expect(sort(page)).toBeVisible();
    await page.addStyleTag({
        content:
            'nav[aria-label="Film filters"], nav[aria-label="Film filters"] * { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.5 !important; }',
    });
    await expect(words).toBeHidden();
    await expect(sort(page)).toBeVisible();
    const [first, last] = await Promise.all([
        boxOf(trigger(page, "Genre")),
        boxOf(sort(page)),
    ]);
    expect(last.y).toBeGreaterThan(first.y);
    await fit(rowControls(page), filterRow(page));
    for (const name of names) {
        await open(page, name);
        const popup = dialog(page, name);
        await checkJoin(page, name, size);
        await fit(choices(popup, name, true), popup);
        await page.keyboard.press("Escape");
    }
}

test("uses up the gap, then the Sort by words, then wraps whole controls with text spacing", ({
    page,
}) => givesUpItsRoom(page, 16));

test.describe("for all three browsers", () => {
    test.use({ hasTouch: true, reducedMotion: "reduce" });

    test("each dialog takes keyboard, mouse and tap, and Tab reaches every choice", async ({
        page,
    }) => {
        await page.goto("/browse");
        for (const [i, name] of names.entries()) {
            const button = trigger(page, name);
            const popup = dialog(page, name);
            await button.focus();
            await page.keyboard.press("Enter");
            const stops = choices(popup, name).or(popup.getByRole("combobox"));
            await expect(stops.first()).toBeFocused();
            for (const [stop, control] of (await stops.all()).entries()) {
                if (stop) await page.keyboard.press("Tab");
                await expect(control).toBeFocused();
            }
            await page.keyboard.press("Tab");
            const next = names[i + 1];
            await expect(next ? trigger(page, next) : sort(page)).toBeFocused();
            await expect(popup).toBeHidden();

            await open(page, name);
            await expect(stops.first()).toBeFocused();
            await page.keyboard.press("Escape");
            await expect(popup).toBeHidden();
            await expect(button).toBeFocused();

            await button.tap();
            await expect(popup).toBeVisible();
            await expect(stops.first()).toBeFocused();
            if (next) {
                await trigger(page, next).tap();
                await expect(dialog(page, next)).toBeVisible();
                await expect(popup).toBeHidden();
                await page.keyboard.press("Escape");
                await expect(trigger(page, next)).toBeFocused();
            } else {
                await button.tap();
                await expect(popup).toBeHidden();
                await expect(button).toBeFocused();
            }
        }
    });

    test("a second press straight after the first takes a choice off again", async ({
        page,
    }) => {
        await page.goto("/browse");
        for (const { name, twice, once, address, finger } of [
            {
                name: "Genre",
                twice: "Drama",
                once: "Comedy",
                address: /[?&]genres=35(?:&|$)/,
                finger: false,
            },
            {
                name: "Certification",
                twice: "PG-13",
                once: "R",
                address: /[?&]certifications=R(?:&|$)/,
                finger: true,
            },
        ]) {
            await open(page, name);
            const choice = (label: string) =>
                dialog(page, name).getByRole("checkbox", {
                    name: label,
                    exact: true,
                });
            const card = ancestor(choice(twice));
            await card.click({ trial: true });
            const { x, y, width, height } = await boxOf(card);
            const center = [x + width / 2, y + height / 2] as const;
            // pressed by place, since finding the card again would leave time for the first press to be drawn
            for (let press = 0; press < 2; press++)
                if (finger) await page.touchscreen.tap(...center);
                else await page.mouse.click(...center);
            // the address holds this one alone only if both presses before it counted
            await ancestor(choice(once)).click();
            await expect(page).toHaveURL(address);
            await expect(choice(once)).toBeChecked();
            await expect(choice(twice)).not.toBeChecked();
            await page.keyboard.press("Escape");
        }
    });

    test("an outside tap only closes, a scroll leaves it open and a click follows its link", async ({
        page,
    }) => {
        await page.goto("/browse");
        await open(page, "Rating");
        const popup = dialog(page, "Rating");
        const link = page.getByRole("link", { name: "Coming soon" });
        const heading = page.getByRole("heading", { level: 1 });
        await heading.click({ position: { x: 5, y: 5 } });
        await expect(popup).toBeHidden();
        await expect(trigger(page, "Rating")).toBeFocused();

        await open(page, "Rating");
        await link.tap();
        await expect(page).toHaveURL("/browse");
        await expect(popup).toBeHidden();
        await expect(trigger(page, "Rating")).toBeFocused();

        await open(page, "Rating");
        // a moved finger must not dismiss even when it started outside the pop-up
        await heading.dispatchEvent("pointerdown", {
            pointerType: "touch",
            clientX: 800,
            clientY: 600,
        });
        await jumpTo(page, 30);
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(30);
        await heading.dispatchEvent("pointerup", {
            pointerType: "touch",
            clientX: 800,
            clientY: 550,
        });
        await expect(popup).toBeVisible();
        await jumpTo(page, 0);

        await link.hover();
        await page.mouse.down();
        // check where the outside press puts focus before the click changes pages
        await expect(popup).toBeHidden();
        await expect(link).toBeFocused();
        await page.mouse.up();
        await expect(page).toHaveURL("/browse/upcoming");
    });

    test("typing finds a Year without applying it, and its list keys stay in the dialog", async ({
        page,
    }) => {
        const requests: string[] = [];
        await page.route("**/api/movies/browse?*", (route) => {
            const url = route.request().url();
            // a long list asks for its later pages by itself
            if (!new URL(url).searchParams.has("tmdb_page_start"))
                requests.push(url);
            return route.fallback();
        });
        await page.goto("/browse?minYear=1990&maxYear=2010");
        await expect(page.getByRole("article").first()).toBeVisible();
        await open(page, "Year");
        const popup = dialog(page, "Year");
        const from = popup.getByRole("combobox", { name: "From year" });
        const to = popup.getByRole("combobox", { name: "To year" });
        await from.focus();
        for (const key of ["Home", "End", "ArrowLeft", "ArrowRight"])
            await page.keyboard.press(key);
        await expect(from).toHaveAttribute("aria-expanded", "false");
        await expect(from).toHaveText("1990");
        await page.keyboard.type("2005");
        const fromList = popup.getByRole("listbox", { name: "From year" });
        await expect(fromList).toBeFocused();
        await expect(
            fromList.getByRole("option", { name: "2011", exact: true }),
        ).toHaveCount(0);
        const option = fromList.getByRole("option", {
            name: "2005",
            exact: true,
        });
        const id = await option.getAttribute("id");
        if (!id) throw new Error("Expected an addressable year option");
        await expect(fromList).toHaveAttribute("aria-activedescendant", id);
        expect(requests).toHaveLength(1);
        await expect(page).toHaveURL("/browse?minYear=1990&maxYear=2010");
        await page.keyboard.press("Enter");
        await expect(from).toHaveText("2005");
        await expect(page).toHaveURL("/browse?minYear=2005&maxYear=2010");
        await expect.poll(() => requests.length).toBe(2);

        await to.click();
        const toList = popup.getByRole("listbox", { name: "To year" });
        await expect(
            toList.getByRole("option", { name: "2004", exact: true }),
        ).toHaveCount(0);
        await page.keyboard.press("Escape");
        await expect(toList).toBeHidden();
        await expect(to).toBeFocused();
        expect(requests).toHaveLength(2);
        await to.click();
        await toList.getByRole("option", { name: "Any", exact: true }).click();
        await expect(from).toHaveText("2005");
        await expect(to).toHaveText("Any");
        await expect(page).toHaveURL("/browse?minYear=2005");
        await expect.poll(() => requests.length).toBe(3);
        await expect(popup).toBeVisible();
    });
});

for (const { size, test } of atTextSizes(12, 16, 24)) {
    const widths = size === 12 ? [768, 1180] : [Math.max(1180, size * 64)];
    for (const width of widths) {
        test.describe(`finger presses at ${size}px text and ${width}px wide`, () => {
            test.use({ hasTouch: true, reducedMotion: "reduce" });
            for (const filters of [names.slice(0, 3), names.slice(3)])
                test(`can reach ${filters.join(", ")} and the bar's controls`, async ({
                    page,
                }) => {
                    await page.setViewportSize({ width, height: size * 45 });
                    await page.goto("/browse");
                    await expect(page.locator("html")).toHaveCSS(
                        "font-size",
                        `${size}px`,
                    );
                    await expect(
                        page.getByRole("article").first(),
                    ).toBeVisible();
                    await fit(rowControls(page), filterRow(page), true);
                    for (const name of filters) {
                        await trigger(page, name).tap();
                        const popup = dialog(page, name);
                        await expect(popup).toBeVisible();
                        await checkJoin(page, name, size);
                        const control = trigger(page, name);
                        await fit(control, control, true);
                        const checkboxes = popup.getByRole("checkbox");
                        const buttons = popup
                            .getByRole("group", { name })
                            .getByRole("button");
                        const items = buttons.or(ancestor(checkboxes));
                        const centers = await items.evaluateAll((parts) =>
                            parts.map((part) => {
                                const { x, y, width, height } =
                                    part.getBoundingClientRect();
                                return [x + width / 2, y + height / 2];
                            }),
                        );
                        for (const [i, a] of centers.entries())
                            for (const b of centers.slice(i + 1)) {
                                const x = Math.abs((a[0] ?? 0) - (b[0] ?? 0));
                                const y = Math.abs((a[1] ?? 0) - (b[1] ?? 0));
                                expect
                                    .soft(Math.max(x, y))
                                    .toBeGreaterThanOrEqual(47.99);
                            }
                        await fit(
                            items.or(popup.getByRole("combobox")),
                            popup,
                            true,
                        );
                        for (const button of await buttons.all()) {
                            await button.tap();
                            await expect(button).toHaveAttribute(
                                "aria-pressed",
                                "true",
                            );
                        }
                        for (const checkbox of await checkboxes.all()) {
                            await ancestor(checkbox).tap();
                            await expect(checkbox).toBeChecked();
                        }
                        for (const menu of await popup
                            .getByRole("combobox")
                            .all()) {
                            await menu.tap();
                            const list = popup.getByRole("listbox");
                            await menuOpened(list);
                            await fit(list.getByRole("option"), list, true);
                            const option = list
                                .getByRole("option", { selected: false })
                                .last();
                            const words = await option.innerText();
                            await option.tap();
                            await expect(menu).toHaveText(words);
                            await expect(list).toBeHidden();
                            await expect(popup).toBeVisible();
                        }
                        await trigger(page, name).tap();
                        await expect(popup).toBeHidden();
                    }
                    await sort(page).tap();
                    const list = page.getByRole("listbox", { name: "Sort by" });
                    await menuOpened(list);
                    await fit(list.getByRole("option"), list, true);
                    await page.keyboard.press("Escape");
                    await fit(clearAll(page), filterRow(page), true);
                    await clearAll(page).tap();
                    await expect(clearAll(page)).toBeHidden();
                });
        });
    }
}

test.describe("a short touch window", () => {
    test.use({
        hasTouch: true,
        reducedMotion: "reduce",
        viewport: { width: 1100, height: 320 },
    });

    test("the pop-up scrolls in its own outline over the films", async ({
        page,
    }) => {
        await page.goto("/browse");
        await trigger(page, "Language").tap();
        const popup = dialog(page, "Language");
        await expect(popup).toBeVisible();
        const last = popup.getByRole("button", {
            name: "Persian",
            exact: true,
        });
        await checkJoin(page, "Language", 16);
        const outline = await boxOf(popup);
        expect(outline.y + outline.height).toBeLessThanOrEqual(320);
        const below = await boxOf(last);
        expect(below.y + below.height).toBeGreaterThan(
            outline.y + outline.height,
        );
        await last.tap();
        await expect(last).toHaveAttribute("aria-pressed", "true");
        await checkJoin(page, "Language", 16);
        const moved = await boxOf(popup);
        expect(moved).toMatchObject({
            y: outline.y,
            width: outline.width,
            height: outline.height,
        });
        expect((await boxOf(last)).y).toBeLessThan(below.y);
        expect(await page.evaluate(() => scrollY)).toBe(0);
    });

    test("a list with no room under it opens upwards, over both bars", async ({
        page,
    }) => {
        await page.goto("/browse");
        await trigger(page, "Rating").tap();
        const from = dialog(page, "Rating").getByRole("combobox", {
            name: "From rating",
            exact: true,
        });
        await from.tap();
        const list = page.getByRole("listbox", { name: "From rating" });
        await expect(list).toBeVisible();
        expect(await footOf(list)).toBeLessThanOrEqual(await topOf(from));
        expect(await topOf(list)).toBeLessThan(
            await footOf(page.getByRole("banner")),
        );
        await liesOnTop(list);
    });
});

test("a choice in the row has the new number of films announced", async ({
    page,
}) => {
    test.skip(target.name !== "local", "Serves its own browse results");
    await page.route("**/api/movies/browse?*", (route) => {
        const params = new URL(route.request().url()).searchParams;
        return route.fulfill({
            json: params.has("genres")
                ? moviePage(21, 3, null, 1970)
                : moviePage(1, 1),
        });
    });
    await page.goto("/browse");
    await expect(page.getByRole("article", { name: "Movie 1" })).toBeVisible();
    await open(page, "Genre");
    const drama = dialog(page, "Genre").getByRole("checkbox", {
        name: "Drama",
        exact: true,
    });
    await ancestor(drama).click();
    await expect(drama).toBeChecked();
    await expect(
        page.getByRole("status", { name: "", exact: true }),
    ).toHaveText("1,970 films");
});

test("search suggestions are drawn above the filter bar", async ({ page }) => {
    await page.goto("/browse");
    await open(page, "Language");
    const popup = dialog(page, "Language");
    const button = popup.getByRole("button", { name: "Persian", exact: true });
    await expect(button).toBeVisible();
    await button.hover();
    await page.keyboard.press("Escape");
    const search = page.getByRole("combobox", { name: "Search films" });
    await search.fill("Movie");
    const suggestions = page.getByRole("banner").getByRole("listbox");
    await expect(suggestions).toBeVisible();
    const panel = await boxOf(suggestions);
    const row = await boxOf(filterRow(page));
    expect(panel.y).toBeLessThan(row.y + row.height);
    expect(panel.y + panel.height).toBeGreaterThan(row.y + row.height);
    const onTop = await suggestions.evaluate((list) => {
        const rect = list.getBoundingClientRect();
        return list.contains(
            document.elementFromPoint(rect.x + rect.width / 2, rect.top + 20),
        );
    });
    expect(onTop).toBe(true);
});

for (const { test } of atTextSizes(16).slice(0, 1)) {
    test("a server error clears a wide filter pop-up and returns to its usual place", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 320 });
        await page.route("**/api/movies/browse?*language=*", (route) =>
            route.fulfill({ status: 500, json: { detail: "Unavailable" } }),
        );
        await page.goto("/browse");
        await expect(page.locator("html")).toHaveCSS("font-size", "16px");
        await open(page, "Language");
        const panel = dialog(page, "Language");
        await panel
            .getByRole("button", { name: "French", exact: true })
            .click();

        const notice = page.getByRole("status", {
            name: /^Something went wrong/,
        });
        await expect(notice).toBeInViewport({ ratio: 1 });
        await expect
            .poll(async () => (await topOf(panel)) - (await footOf(notice)))
            .toBeGreaterThanOrEqual(0);

        await page.keyboard.press("Escape");
        await expect(panel).toBeHidden();
        await expect.poll(() => footOf(notice)).toBeCloseTo(320 - 24, 0);
    });

    test("a wide filter pop-up lies over Back to top where they meet", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 332 });
        await page.goto("/browse");
        await expect(page.locator("html")).toHaveCSS("font-size", "16px");
        await expect(page.getByRole("article").first()).toBeVisible();
        await open(page, "Language");
        const panel = dialog(page, "Language");
        await menuOpened(panel);
        await jumpTo(page, 600);
        const backToTop = control(page, "button", "Scroll to top");
        await expect(backToTop).toBeVisible();
        const [a, b] = await Promise.all([boxOf(panel), boxOf(backToTop)]);
        const left = Math.max(a.x, b.x);
        const top = Math.max(a.y, b.y);
        const right = Math.min(a.x + a.width, b.x + b.width);
        const bottom = Math.min(a.y + a.height, b.y + b.height);
        expect(
            right - left,
            "The pop-up meets Back to top horizontally",
        ).toBeGreaterThan(0);
        expect(
            bottom - top,
            "The pop-up meets Back to top vertically",
        ).toBeGreaterThan(0);
        expect(
            await panel.evaluate(
                (element, { x, y }) =>
                    element.contains(document.elementFromPoint(x, y)),
                {
                    x: (left + right) / 2,
                    y: (top + bottom) / 2,
                },
            ),
        ).toBe(true);
    });
}

for (const colorScheme of ["light", "dark"] as const) {
    test(`the row and its Genre dialog pass accessibility and use their surfaces in ${colorScheme}`, async ({
        page,
    }, info) => {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto("/browse");
        await expect(page.locator("html")).toHaveClass(
            new RegExp(`\\b${colorScheme}\\b`),
        );
        await expect(trigger(page, "Genre")).toBeVisible();
        await scanPage(page, info);
        const button = trigger(page, "Genre");
        const token = (name: string) =>
            page.evaluate((name) => {
                const probe = document.createElement("div");
                probe.style.color =
                    name === "selected"
                        ? "color-mix(in srgb, var(--chakra-colors-imdb-gold) 28%, transparent)"
                        : `var(--chakra-colors-${name})`;
                document.body.append(probe);
                const resolved = getComputedStyle(probe).color;
                probe.remove();
                return resolved;
            }, name);
        await expect(button).toHaveCSS(
            "background-color",
            await token("field-02"),
        );
        await expect(button).toHaveCSS(
            "border-top-color",
            await token("button-outline"),
        );
        await open(page, "Genre");
        const popup = dialog(page, "Genre");
        await expect(button).toHaveCSS(
            "background-color",
            await token("layer-02"),
        );
        await expect(button).toHaveCSS(
            "border-top-color",
            await token("border-strong-02"),
        );
        await expect(button).toHaveCSS("color", await token("foreground"));
        await scanPage(page, info);
        for (const name of ["Science Fiction", "Thriller"])
            await ancestor(
                popup.getByRole("checkbox", { name, exact: true }),
            ).click();
        await expect(button).toHaveAccessibleDescription(
            "Science Fiction, Thriller",
        );
        await expect(button).toHaveCSS("color", await token("imdb-gold"));
        await expect(button).toHaveCSS(
            "background-color",
            await token("layer-02"),
        );
        await page.keyboard.press("Escape");
        await expect(button).toHaveCSS(
            "border-top-color",
            await token("imdb-gold"),
        );
        await expect(button).toHaveCSS("color", await token("foreground"));
        await expect(button).toHaveCSS(
            "background-color",
            await token("selected"),
        );
        await open(page, "Certification");
        for (const name of ["PG-13", "R"])
            await ancestor(
                dialog(page, "Certification").getByRole("checkbox", {
                    name,
                    exact: true,
                }),
            ).click();
        await page.keyboard.press("Escape");
        await expect(
            trigger(page, "Certification"),
        ).toHaveAccessibleDescription("PG-13, R");
        await scanPage(page, info);
        await open(page, "Genre");
        await expect(
            popup.getByRole("checkbox", { checked: true }),
        ).toHaveCount(2);
        await scanPage(page, info);
    });
}
