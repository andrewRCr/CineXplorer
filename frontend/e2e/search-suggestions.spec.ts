import { waitForFilmReady } from "./film-ready";
import type { Locator, Page } from "@playwright/test";
import type { components } from "@/types/api";
import { gate } from "../tests/helpers/web-locks";
import { createMockMovieSuggestion } from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { boxesAtOnce, compositeOpacity, paintsAt } from "./page-geometry";
import {
    bottomBar,
    expectShellOpen,
    foldShell,
    noteSearchChange,
} from "./phone-shell";
import { expectLongCreditInside, servePosters } from "./suggestion-rows";
import { target } from "./target";
import { tabTo } from "./tracking-input";

type Film = components["schemas"]["MovieSuggestionSchema"];

const filmOptionName = (film: Film) => {
    if (film.directors.length === 0) return `${film.title} ${film.year}`;
    const credit =
        film.directors.length > 2
            ? [...film.directors.slice(0, 2), "et al."]
            : film.directors;
    return [`${film.title} (${film.year})`, ...credit].join(", ");
};

const titlePart = "movie";
const nextTitlePart = "star";
const suggestionURL = (url: URL, text: string) =>
    url.origin === new URL(target.baseURL).origin &&
    url.pathname === "/api/movies/suggestions" &&
    url.searchParams.get("query") === text;

const banner = (page: Page) => page.getByRole("banner");
const field = (page: Page) =>
    banner(page).getByRole("combobox", { name: "Search films", exact: true });
const list = (page: Page) => banner(page).getByRole("listbox");
const searchRow = (page: Page, text: string) =>
    list(page).getByRole("option", {
        name: `Search for “${text}”`,
        exact: true,
    });
const results = (page: Page) => page.getByText(/^\d[\d,]*\+? results$/);

async function openBrowse(page: Page) {
    await page.goto("/browse");
    await expect(results(page)).toBeVisible();
    await expect(
        banner(page).getByRole("link", { name: "Sign in", exact: true }),
    ).toBeVisible();
}

function suggestionResponse(page: Page, text: string) {
    return page.waitForResponse(
        (answer) =>
            answer.request().method() === "GET" &&
            suggestionURL(new URL(answer.url()), text),
    );
}

async function holdAnswer(page: Page, text: string) {
    const held = gate();
    const intercepted = gate();
    await page.route(
        (url) => suggestionURL(url, text),
        async (route) => {
            intercepted.release();
            await held.wait;
            await route.fallback();
        },
    );
    return { requested: intercepted.wait, release: held.release };
}

async function firstFilm(
    answer: Awaited<ReturnType<typeof suggestionResponse>>,
) {
    expect(answer.ok(), `Suggestions returned HTTP ${answer.status()}`).toBe(
        true,
    );
    const [film]: Film[] = await answer.json();
    if (!film) throw new Error("The suggestion answer must contain a film");
    return film;
}

function firstFilmRow(page: Page) {
    return list(page).getByRole("option").first();
}

async function expectHighlighted(page: Page, row: Locator) {
    await expect(row).toHaveAttribute("aria-selected", "true");
    const rowId = await row.evaluate((element) => element.id);
    expect(rowId).not.toBe("");
    await expect(field(page)).toHaveAttribute("aria-activedescendant", rowId);
}

async function expectNothingHighlighted(page: Page) {
    await expect(
        list(page).getByRole("option", { selected: true }),
    ).toHaveCount(0);
    await expect(field(page)).not.toHaveAttribute("aria-activedescendant");
}

async function bounds(control: Locator) {
    const box = await control.boundingBox();
    if (!box) throw new Error("The control must have a layout box");
    return box;
}

async function expectAligned(page: Page) {
    const [input, button, popup] = await Promise.all([
        bounds(field(page)),
        bounds(
            banner(page).getByRole("button", { name: "Search", exact: true }),
        ),
        bounds(list(page)),
    ]);
    expect(Math.abs(popup.x - input.x), "Left edges align").toBeLessThan(1);
    expect(
        Math.abs(popup.x + popup.width - button.x - button.width),
        "The list reaches the search button's right edge",
    ).toBeLessThan(1);
    expect(popup.y, "List starts below the field").toBeGreaterThanOrEqual(
        input.y + input.height,
    );
}

async function expectResults(page: Page, text: string) {
    await expect(page).toHaveURL(`/search?query=${encodeURIComponent(text)}`);
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: `Search results for “${text}”`,
            exact: true,
        }),
    ).toBeVisible();
    await expect(results(page)).toHaveCSS("opacity", "1");
}

async function tabBackToSearch(page: Page, input: Locator) {
    // the results follow the navbar in tab order and can contain many film links
    for (let step = 0; step < 80; step++) {
        if (
            await input.evaluate(
                (element) => element === document.activeElement,
            )
        )
            return;
        await page.keyboard.press("Shift+Tab");
    }
    await expect(input).toBeFocused();
}

for (const phone of [false, true]) {
    test.describe(phone ? "phone" : "desktop", () => {
        test.use({
            viewport: { width: phone ? 360 : 1280, height: 800 },
            hasTouch: phone,
        });

        test("opens a suggested film, returns to its results, then searches", async ({
            page,
        }, info) => {
            const local = target.name === "local";
            if (local) await servePosters(page);
            await openBrowse(page);
            const input = field(page);
            const openSearch = async () => {
                if (phone)
                    await banner(page)
                        .getByRole("button", {
                            name: "Search films",
                            exact: true,
                        })
                        .tap();
                else await tabTo(page, input);
                await expect(input).toBeFocused();
            };

            await openSearch();
            const held = phone ? undefined : await holdAnswer(page, titlePart);
            const answer = suggestionResponse(page, titlePart);
            try {
                if (held) {
                    await page.keyboard.type(titlePart);
                    await held.requested;
                    await expect(list(page)).toHaveCount(0);
                    await page.keyboard.press("ArrowLeft");
                    expect(
                        await input.evaluate((element: HTMLInputElement) => [
                            element.selectionStart,
                            element.selectionEnd,
                        ]),
                    ).toEqual([titlePart.length - 1, titlePart.length - 1]);
                } else await input.fill(titlePart);
            } finally {
                held?.release();
            }

            const film = await firstFilm(await answer);
            const option = firstFilmRow(page);
            await expect(option).toBeVisible();
            await expect(option).toHaveAccessibleName(filmOptionName(film));
            if (!phone) {
                await expect(input).toBeFocused();
                expect(
                    await input.evaluate((element: HTMLInputElement) => [
                        element.selectionStart,
                        element.selectionEnd,
                    ]),
                    "Opening suggestions preserves the caret",
                ).toEqual([titlePart.length - 1, titlePart.length - 1]);
            }
            await expectAligned(page);
            if (local)
                await expectLongCreditInside(list(page), { clipped: phone });
            await scanPage(page, info);
            // Axe's name rule skips listboxes controlled by a combobox
            await expect(list(page)).toHaveAccessibleName("Suggestions");

            if (phone) await option.tap();
            else {
                await page.keyboard.press("ArrowDown");
                await expectHighlighted(page, option);
                await page.keyboard.press("Enter");
            }
            await expect(page).toHaveURL(
                `/movie/${film.tmdb_id}?from=search&query=${titlePart}`,
            );
            await expect(
                page.getByRole("heading", {
                    level: 1,
                    name: film.title,
                    exact: true,
                }),
            ).toBeVisible();
            await waitForFilmReady(page);
            await scanPage(page, info);

            const back = page.getByRole("link", {
                name: "Back to Results",
                exact: true,
            });
            if (phone) await back.tap();
            else {
                await tabTo(page, back);
                await page.keyboard.press("Enter");
            }
            await expectResults(page, titlePart);
            await scanPage(page, info);

            if (phone) {
                await openSearch();
                await input.fill(nextTitlePart);
            } else {
                await tabBackToSearch(page, input);
                await page.keyboard.type(nextTitlePart);
            }
            const search = searchRow(page, nextTitlePart);
            await expect(search).toBeVisible();
            await expectNothingHighlighted(page);
            if (phone) await search.tap();
            else await page.keyboard.press("Enter");
            await expectResults(page, nextTitlePart);
            await scanPage(page, info);
        });
    });
}

for (const press of ["tap", "click"] as const) {
    test.describe(press, () => {
        test.use({ hasTouch: press === "tap" });

        test(`a ${press} on a film row opens it and keeps focus in the wide field`, async ({
            page,
        }) => {
            await openBrowse(page);
            const input = field(page);
            await tabTo(page, input);
            const answer = suggestionResponse(page, titlePart);
            await page.keyboard.type(titlePart);
            const film = await firstFilm(await answer);
            const option = firstFilmRow(page);
            await expect(option).toHaveAccessibleName(filmOptionName(film));
            await (press === "tap" ? option.tap() : option.click());
            await expect(page).toHaveURL(
                `/movie/${film.tmdb_id}?from=search&query=${titlePart}`,
            );
            await expect(input).toHaveValue("");
            await expect(input).toBeFocused();
        });
    });
}

test("Tab keeps focus on Search when the held suggestions arrive", async ({
    page,
}) => {
    await openBrowse(page);
    const input = field(page);
    const submit = banner(page).getByRole("button", {
        name: "Search",
        exact: true,
    });
    const held = await holdAnswer(page, titlePart);

    await tabTo(page, input);
    const expansion = await input.evaluateHandle((element) => {
        let openedEarly = false;
        let arrow: KeyboardEvent | undefined;
        const observer = new MutationObserver((changes) => {
            if (arrow?.defaultPrevented) {
                observer.disconnect();
            } else if (
                element.getAttribute("aria-expanded") === "true" ||
                changes.some((change) => change.oldValue === "true")
            ) {
                openedEarly = true;
            }
        });
        observer.observe(element, {
            attributes: true,
            attributeFilter: ["aria-expanded"],
            attributeOldValue: true,
        });
        element.addEventListener("keydown", (event) => {
            // React handles the key as it bubbles. read its final state when the list changes.
            if (event instanceof KeyboardEvent && event.key === "ArrowDown")
                arrow = event;
        });
        return () => ({
            openedEarly,
            handled: arrow?.defaultPrevented === true,
        });
    });
    try {
        const answer = suggestionResponse(page, titlePart);
        await page.keyboard.type(titlePart);
        await held.requested;
        await expect(list(page)).toHaveCount(0);
        await page.keyboard.press("Tab");
        await expect(submit).toBeFocused();
        held.release();

        const film = await firstFilm(await answer);
        await page.evaluate(async () => {
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
        });
        await expect(submit).toBeFocused();
        await expect(list(page)).toHaveCount(0);

        await page.keyboard.press("Shift+Tab");
        await expect(input).toBeFocused();
        // the same answer is ready to show when the visitor asks for it
        await page.keyboard.press("ArrowDown");
        const option = firstFilmRow(page);
        await expect(option).toBeVisible();
        await expect(option).toHaveAccessibleName(filmOptionName(film));
        expect(await expansion.evaluate((read) => read())).toEqual({
            openedEarly: false,
            handled: true,
        });
        await expect(option).toHaveAttribute("aria-selected", "true");
        const optionId = await option.evaluate((row) => row.id);
        expect(optionId).not.toBe("");
        await expect(input).toHaveAttribute("aria-activedescendant", optionId);
    } finally {
        held.release();
        await expansion.dispose();
    }
});

test("ArrowUp scrolls the short suggestion list without moving the page", async ({
    page,
}) => {
    await openBrowse(page);
    await tabTo(page, field(page));
    await page.keyboard.type(titlePart);
    await expect(list(page)).toBeVisible();
    const height = 112;
    await page.setViewportSize({ width: 1280, height });
    await expect
        .poll(async () => {
            const popup = await bounds(list(page));
            return popup.y + popup.height;
        })
        .toBeLessThanOrEqual(height);
    const last = searchRow(page, titlePart);
    await expect(last).not.toBeInViewport({ ratio: 1 });

    await page.evaluate(() => window.scrollTo(0, 160));
    const scrollY = () => page.evaluate(() => window.scrollY);
    await expect.poll(scrollY).toBe(160);
    await page.keyboard.press("ArrowUp");
    await expectHighlighted(page, last);
    await expect(last).toBeInViewport({ ratio: 0.99 });
    expect(await scrollY()).toBe(160);
});

test("shrinking the window keeps the keyboard-highlighted row in view", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openBrowse(page);
    await tabTo(page, field(page));
    await page.keyboard.type(titlePart);
    const last = searchRow(page, titlePart);
    await expect(last).toBeInViewport({ ratio: 0.99 });

    await page.evaluate(() => window.scrollTo(0, 160));
    const scrollY = () => page.evaluate(() => window.scrollY);
    await expect.poll(scrollY).toBe(160);
    await page.keyboard.press("ArrowUp");
    await expect(last).toHaveAttribute("aria-selected", "true");
    await expect(last).toBeInViewport({ ratio: 0.99 });
    const rowId = await last.evaluate((row) => row.id);
    expect(rowId).not.toBe("");
    await expect(field(page)).toHaveAttribute("aria-activedescendant", rowId);

    await page.setViewportSize({ width: 1280, height: 112 });
    await expect(last).toBeInViewport({ ratio: 0.99 });
    await expect(last).toHaveAttribute("aria-selected", "true");
    await expect(last).toHaveAttribute("id", rowId);
    await expect(field(page)).toHaveAttribute("aria-activedescendant", rowId);
    expect(await scrollY()).toBe(160);
});

test("suggestions that reach the bottom bar on a phone are drawn over it", async ({
    page,
}) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const title =
        "A Long and Winding Account of the Voyage Home as Told by Those Who Waited";
    await page.route(
        (url) => suggestionURL(url, titlePart),
        (route) =>
            route.fulfill({
                json: Array.from({ length: 8 }, (_, index) =>
                    createMockMovieSuggestion({
                        tmdb_id: index + 1,
                        title: `${title}, Part ${index + 1}`,
                    }),
                ),
            }),
    );
    await openBrowse(page);
    await banner(page).getByRole("button", { name: "Search films" }).click();
    await field(page).fill(titlePart);
    await expect(list(page)).toBeVisible();
    const [rows, bar] = await Promise.all([
        bounds(list(page)),
        bounds(bottomBar(page)),
    ]);
    const meeting = {
        x: rows.x + rows.width / 2,
        y: bar.y + bar.height / 2,
    };
    expect(rows.y + rows.height).toBeGreaterThan(meeting.y);
    expect(await paintsAt(list(page), meeting)).toBe(true);
});

for (const width of [390, 820]) {
    test.describe(`search in a ${width}px window`, () => {
        test.use({ viewport: { width, height: 800 } });

        const opener = (page: Page) =>
            banner(page).getByRole("button", {
                name: "Search films",
                exact: true,
            });
        const others = (page: Page) =>
            ["CineXplorer", "Sign in"].map((name) =>
                banner(page).getByRole("link", { name, exact: true }),
            );
        const form = (page: Page) => banner(page).getByRole("search");

        test("grows from its button as the row fades, and closes at once", async ({
            page,
        }, info) => {
            await openBrowse(page);
            const [button] = await boxesAtOnce(page, [opener(page)]);
            const opening = await noteSearchChange(page, "click", others(page));
            await opener(page).click();
            const { focus, durations, moments } = await opening.evaluate(
                ({ change }) => change,
            );
            expect(focus, "The first frame has focus in it").toBe("field");
            expect(durations.length).toBeGreaterThan(0);
            expect([...new Set(durations)]).toEqual([240]);
            const [start, halfway, end] = moments.map(
                ({ left, right, others }) => {
                    if (left === null || right === null)
                        throw new Error("The field must have a box");
                    return { left, right, width: right - left, others };
                },
            );
            expect(start.left).toBeCloseTo(button.left, 0);
            expect(start.right).toBeCloseTo(button.right, 0);
            expect(halfway.left).toBeLessThan(start.left);
            expect(halfway.left).toBeGreaterThan(end.left);
            expect(halfway.width).toBeGreaterThan(start.width);
            expect(halfway.width).toBeLessThan(end.width);
            expect(start.others).toEqual([1, 1]);
            for (const opacity of halfway.others) {
                expect(opacity).toBeGreaterThan(0);
                expect(opacity).toBeLessThan(1);
            }
            expect(end.others).toEqual([0, 0]);

            for (const control of others(page))
                await expect(control).toHaveCount(0);
            await field(page).fill(titlePart);
            await expect(list(page)).toBeVisible();
            await expectAligned(page);
            await scanPage(page, info);

            await page.keyboard.press("Escape");
            await expect(list(page)).toHaveCount(0);
            await expect(field(page)).toBeFocused();
            const closing = await noteSearchChange(page, "keydown", []);
            await page.keyboard.press("Escape");
            expect(
                await closing.evaluate(({ change }) => change),
            ).toMatchObject({ focus: "Search films", durations: [] });
            await expect(form(page)).toHaveCount(0);
            for (const control of others(page))
                expect(await compositeOpacity(control)).toBe(1);
        });

        test("opens at once with reduced motion", async ({ page }) => {
            await page.emulateMedia({ reducedMotion: "reduce" });
            await openBrowse(page);
            const opening = await noteSearchChange(page, "click", others(page));
            await opener(page).click();
            const { focus, durations, moments } = await opening.evaluate(
                ({ change }) => change,
            );
            expect(focus).toBe("field");
            expect(durations).toEqual([]);
            const [end] = await boxesAtOnce(page, [form(page)]);
            expect(moments[0]).toEqual({
                left: end.left,
                right: end.right,
                others: [0, 0],
            });
        });
    });
}

test("search and its suggestions are 600px wide on a tablet", async ({
    page,
}) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await openBrowse(page);
    await banner(page).getByRole("button", { name: "Search films" }).click();
    await field(page).fill(titlePart);
    await expect(list(page)).toBeVisible();
    await expect(async () => {
        const [form, suggestions] = await boxesAtOnce(page, [
            banner(page).getByRole("search"),
            list(page),
        ]);
        expect(form.right - form.left).toBe(600);
        // the list lies inside the field's 1px border
        expect(suggestions.left - form.left).toBe(1);
        expect(form.right - suggestions.right).toBe(1);
    }).toPass({ timeout: 5000 });
});

const failedWords = "alein";

/** a search that finds nothing, for a film whose name is misspelled */
async function openFailedSearch(page: Page) {
    await page.route(
        (url) =>
            url.origin === new URL(target.baseURL).origin &&
            url.pathname === "/api/movies/search",
        (route) =>
            route.fulfill({
                json: {
                    page: 1,
                    results: [],
                    total_pages: 0,
                    total_results: 0,
                    next_tmdb_page_start: null,
                } satisfies components["schemas"]["MovieListResponseSchema"],
            }),
    );
    await page.goto(`/search?query=${failedWords}`);
    await expect(
        page.getByText(`No films match “${failedWords}”.`, { exact: true }),
    ).toBeVisible();
    await expect(
        banner(page).getByRole("link", { name: "Sign in", exact: true }),
    ).toBeVisible();
}

const searchAgain = (page: Page) =>
    page.getByRole("button", { name: "Search again", exact: true });

for (const width of [390, 820, 1280]) {
    test(`Search again puts the failed words back in the field in a ${width}px window`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height: 800 });
        await openFailedSearch(page);
        await scanPage(page, info);
        if (width < 1024) await expect(field(page)).toHaveCount(0);

        await searchAgain(page).click();
        await expect(field(page)).toBeFocused();
        await expect(field(page)).toHaveValue(failedWords);
        await scanPage(page, info);

        // the caret is after the words, so a visitor can go on from them
        for (let letter = 0; letter < 3; letter++)
            await page.keyboard.press("Backspace");
        await page.keyboard.type("ien");
        await expect(field(page)).toHaveValue("alien");
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL("/search?query=alien");
    });
}

test("Search again brings a phone's folded bars back with its field", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 560 });
    await openFailedSearch(page);
    await foldShell(page, 100);
    await searchAgain(page).click();
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue(failedWords);
    await expectShellOpen(page);
    await expect(field(page)).toBeInViewport({ ratio: 1 });
});
