import type { Locator, Page, TestInfo } from "@playwright/test";
import type { components } from "@/types/api";
import type { MovieListItem } from "@/types/movie";
import {
    historyChanges,
    historyEntry,
    type HistoryPage,
    historyPage,
} from "../tests/helpers/history";
import { gate } from "../tests/helpers/web-locks";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import {
    fullMovieDetail,
    serveTopFilm,
    topFilm,
    useHomeCatalogue,
} from "./catalogue";
import {
    film,
    openFilmControls,
    openLoggedFilm,
    openRatedFilm,
    serveSession,
    signInAt,
} from "./film-log-fixture";
import { filmControls, waitForFilmReady } from "./film-ready";
import { expect } from "./fixtures";
import { submitLogin } from "./login";
import {
    ancestor,
    boxesAtOnce,
    boxOf,
    decorativeImages,
    drawnStar,
    letters,
    menuOpened,
    motionEnded,
    overlaps,
    pageWidth,
    type Rect,
    textLines,
} from "./page-geometry";
import { pageLink } from "./phone-shell";
import { target } from "./target";
import { atTextSizes } from "./text-size";
import {
    serveWatchlistCards,
    signInForWatchlist,
    watchlistCard,
} from "./watchlist-cards-fixture";

for (const { size, test } of atTextSizes(12, 24)) {
    test(`the top bar turns wide at 64 times ${size}px default text`, async ({
        page,
    }, info) => {
        const wide = 64 * size;
        const explore = page
            .getByRole("banner")
            .getByRole("link", { name: "Explore", exact: true });
        // only the narrow window's bottom bar has a link to Home
        const home = pageLink(page, "Home");
        await page.setViewportSize({ width: wide, height: 800 });
        await page.goto("/privacy");
        await expect(page.locator("html")).toHaveCSS("font-size", `${size}px`);
        await expect(explore).toBeVisible();
        await expect(home).toBeHidden();
        await scanPage(page, info);

        await page.setViewportSize({ width: wide - 1, height: 800 });
        await expect(home).toBeVisible();
        await expect(explore).toBeHidden();
        await scanPage(page, info);
    });
}

const longTitle = "The Assassination of Jesse James by the Coward Robert Ford";

/** serves a ranked list whose rows differ in title length, poster and year, and keeps each move */
async function serveRankedFilms(page: Page) {
    const ranked = [
        { ...watchlistCard(longTitle, 1, true), poster_path: "/one.jpg" },
        watchlistCard("Heat", 2, true),
        { ...watchlistCard(`${longTitle} 2`, 3, true), release_date: null },
        { ...watchlistCard("Ran", 4, true), poster_path: "/four.jpg" },
        watchlistCard(`${longTitle} 3`, 5, true),
    ];
    const moves: { id: number; position: number }[] = [];
    await page.route("https://image.tmdb.org/t/p/w92/**", (route) =>
        route.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="138"><rect width="92" height="138" fill="#333"/></svg>',
        }),
    );
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const { searchParams } = new URL(route.request().url());
        return route.fulfill({
            json: createMockMoviePage(
                searchParams.get("sort") === "place" ? ranked : [],
            ),
        });
    });
    await page.route("**/api/user-movie-data/*/place", (route) => {
        const { pathname } = new URL(route.request().url());
        const id = Number(pathname.split("/").at(-2));
        const { position } = route.request().postDataJSON() as {
            position: number;
        };
        moves.push({ id, position });
        const from = ranked.findIndex((film) => film.tmdb_id === id);
        const [film] = ranked.splice(from, 1);
        ranked.splice(position - 1, 0, film);
        return route.fulfill({ json: film.user_movie_data });
    });
    return { ranked, moves };
}

async function edgesOf(element: Locator): Promise<Rect> {
    const { x, y, width, height } = await boxOf(element);
    return { left: x, top: y, right: x + width, bottom: y + height };
}

for (const { size, test } of atTextSizes(20, 24)) {
    test(`a film's title keeps its room in Arrange on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        const { ranked, moves } = await serveRankedFilms(page);
        await signInForWatchlist(page, info);
        await page.setViewportSize({ width: 320, height: 844 });
        await page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("button", { name: "Arrange", exact: true })
            .click();
        const dialog = page.getByRole("dialog", {
            name: "Arrange Next Up",
            exact: true,
        });
        const list = dialog.getByRole("list");
        const rows = list.getByRole("listitem");

        for (const width of [320, 390]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expect(rows).toHaveCount(ranked.length);
                // the scan waits until the dialog has finished opening
                await scanPage(page, info);

                const rowBoxes = [];
                for (const row of await rows.all())
                    rowBoxes.push(await edgesOf(row));
                const [first, second] = rowBoxes;
                const stride = second.top - first.top;
                for (const [index, box] of rowBoxes.entries()) {
                    expect(box.bottom - box.top).toBeCloseTo(
                        first.bottom - first.top,
                        1,
                    );
                    expect(box.top - first.top).toBeCloseTo(index * stride, 1);
                }

                for (const [index, film] of ranked.entries()) {
                    const row = rows.nth(index);
                    const text = row.getByText(film.title, { exact: true });
                    const title = await edgesOf(text);
                    // lines past the title's limit are laid out below its box, where they aren't drawn, and an
                    // ellipsis is a box of its own on the last line
                    const lines = new Set(
                        (await textLines(text))
                            .filter((line) => line.bottom <= title.bottom + 1)
                            .map((line) => Math.round(line.top)),
                    );
                    expect
                        .soft(lines.size, `${film.title}: lines`)
                        .toBe(film.title.startsWith(longTitle) ? 2 : 1);
                    expect
                        .soft(title.right - title.left, `${film.title}: width`)
                        .toBeGreaterThanOrEqual(3.5 * size);
                    expect
                        .soft(
                            rowBoxes.filter(
                                (box, other) =>
                                    other !== index && overlaps(title, box),
                            ),
                            `${film.title}: other rows under it`,
                        )
                        .toEqual([]);
                    expect
                        .soft(
                            overlaps(
                                title,
                                await edgesOf(row.getByRole("textbox")),
                            ),
                            `${film.title}: over its place`,
                        )
                        .toBe(false);
                }

                const [film] = ranked;
                const remove = await edgesOf(
                    rows.first().getByRole("button", {
                        name: `Move ${film.title} out of Next Up`,
                        exact: true,
                    }),
                );
                // the drag handle, hidden from assistive technology, fills the row's end after the remove button
                const x = (remove.right + first.right) / 2;
                const y = (remove.top + remove.bottom) / 2;
                await page.mouse.move(x, y);
                await page.mouse.down();
                await page.mouse.move(x, y + stride, { steps: 8 });
                await page.mouse.up();
                await expect(
                    rows.nth(1).getByRole("textbox", {
                        name: `Place of ${film.title} in Next Up`,
                        exact: true,
                    }),
                ).toHaveValue("2");
                await expect
                    .poll(() => moves.at(-1))
                    .toEqual({ id: film.tmdb_id, position: 2 });
                await expect(rows).toHaveCount(ranked.length);
            });
        }
        expect(moves).toHaveLength(2);
    });
}

/** fails softly when a box passes another's edge by more than a rounded pixel */
function expectInside(inner: Rect, outer: Rect, name: string) {
    const past = {
        left: outer.left - inner.left,
        top: outer.top - inner.top,
        right: inner.right - outer.right,
        bottom: inner.bottom - outer.bottom,
    };
    for (const [edge, distance] of Object.entries(past))
        expect
            .soft(distance, `${name}: past the ${edge} edge`)
            .toBeLessThanOrEqual(1);
}

/** the window across, less any room kept for a scrollbar, and the page's whole height */
async function windowAcross(page: Page): Promise<Rect> {
    return {
        left: 0,
        top: -Infinity,
        right: await pageWidth(page),
        bottom: Infinity,
    };
}

// the Library's heading, filters, sort menu and add button

/** serves a Library of two favorites and three more watched films */
async function serveLibrary(page: Page) {
    const film = (id: number, favorite: boolean) =>
        createMockMovieListItem({
            tmdb_id: id,
            title: `Film ${id}`,
            poster_path: null,
            user_movie_data: createMockUserMovieData({
                tmdb_id: id,
                user_watched: true,
                user_liked: favorite,
                user_favorite: favorite,
            }),
        });
    const favorites = [film(1, true), film(2, true)];
    const watched = [...favorites, film(3, false), film(4, false)];
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const { searchParams } = new URL(route.request().url());
        const films =
            searchParams.get("favorite") === "true"
                ? favorites
                : searchParams.get("watched") === "true"
                  ? watched
                  : [];
        return route.fulfill({ json: createMockMoviePage(films) });
    });
}

function watchedHeading(page: Page) {
    const films = page.getByRole("region", { name: "Films", exact: true });
    return {
        title: films.getByRole("heading", { name: "Watched", exact: true }),
        filters: ["Liked", "Rated"].map((name) =>
            films.getByRole("button", { name, exact: true }),
        ),
        sort: films.getByRole("combobox", { name: "Sort by", exact: true }),
    };
}

/** the heading's controls keep to the window, apart from each other, with the sort menu's choice whole */
async function expectHeadingFits(page: Page, isPhone: boolean) {
    const { title, filters, sort } = watchedHeading(page);
    await expect(sort).toBeVisible();
    const choice = sort.getByText("Date added: newest", { exact: true });
    const across = await windowAcross(page);
    const [sortBox, choiceBox, ...others] = await boxesAtOnce(page, [
        sort,
        choice,
        title,
        ...filters,
    ]);
    for (const [index, box] of [...others, sortBox].entries())
        expectInside(
            box,
            across,
            ["Watched", "Liked", "Rated", "Sort by"][index],
        );
    expect.soft(overlaps(others[1], others[2]), "filters apart").toBe(false);
    if (isPhone)
        expect
            .soft(sortBox.top, "the sort menu's own line")
            .toBeGreaterThanOrEqual(
                Math.max(...others.map(({ bottom }) => bottom)),
            );

    expectInside(choiceBox, sortBox, "the sort menu's choice");
    expect
        .soft(
            await choice.evaluate(
                ({ scrollWidth, clientWidth }) => scrollWidth - clientWidth,
            ),
            "the sort menu's choice: width cut off",
        )
        .toBeLessThanOrEqual(1);
}

for (const { size, test } of atTextSizes(12, 14, 16, 20, 24)) {
    test(`the Library's filters and sort menu fit the window at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveLibrary(page);
        await signInForWatchlist(page, info);
        await page.goto("/library");
        for (const width of [1280, 390, 320])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expectHeadingFits(page, width < 48 * size);
                await scanPage(page, info);
            });

        await watchedHeading(page).sort.click();
        const list = page.getByRole("listbox", { name: "Sort by" });
        await menuOpened(list);
        const listBox = await edgesOf(list);
        expectInside(listBox, await windowAcross(page), "the open sort menu");
        for (const option of await list.getByRole("option").all())
            for (const line of await textLines(option))
                expectInside(line, listBox, "a sort menu's option");
        await scanPage(page, info);
    });
}

for (const { size, test } of atTextSizes(16)) {
    test(`the Library's filters and sort menu fit the window with wide text spacing at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveLibrary(page);
        await signInForWatchlist(page, info);
        await page.goto("/library");
        await page.addStyleTag({
            content:
                "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }",
        });
        for (const width of [1280, 390, 320])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expectHeadingFits(page, width < 48 * size);
                await scanPage(page, info);
            });
    });
}

for (const { size, test } of atTextSizes(24)) {
    test(`the buttons beside Favorites fit a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveLibrary(page);
        await signInForWatchlist(page, info);
        await page.goto("/library");
        await page.setViewportSize({ width: 320, height: 844 });
        const favorites = page.getByRole("region", {
            name: "Favorites",
            exact: true,
        });
        const across = await windowAcross(page);
        const names = ["Arrange", "Add a film to Favorites"];
        const boxes = await boxesAtOnce(
            page,
            names.map((name) =>
                favorites.getByRole("button", { name, exact: true }),
            ),
        );
        for (const [index, box] of boxes.entries())
            expectInside(box, across, names[index]);
        expect(overlaps(boxes[0], boxes[1])).toBe(false);
        await scanPage(page, info);
    });
}

// a card's touch menu

for (const { size, test: sized } of atTextSizes(16, 20, 24)) {
    const test = sized.extend({ hasTouch: true });
    test(`a card's touch menu shows every action whole on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveWatchlistCards(page);
        await signInForWatchlist(page, info);
        await page.setViewportSize({ width: 320, height: 844 });
        await page
            .getByRole("button", { name: "Actions for Pool film", exact: true })
            .tap();
        const menu = page.getByRole("menu");
        await menuOpened(menu);
        const menuBox = await edgesOf(menu);
        expectInside(menuBox, await windowAcross(page), "the menu");

        const boxes = [];
        for (const [role, name, text] of [
            ["menuitemcheckbox", "Watched", "Watched"],
            ["menuitemcheckbox", "Like", "Like"],
            ["menuitemcheckbox", "Watchlist", "Watchlist"],
            ["menuitem", "Review or log", "Log"],
            ["menuitem", "Add to Next Up", "Add to Next Up"],
        ] as const) {
            const item = menu.getByRole(role, { name, exact: true });
            await expect(item).toHaveText(text);
            const box = await edgesOf(item);
            expectInside(box, menuBox, text);
            const lines = await textLines(item);
            expect.soft(lines, `${text}: lines`).toHaveLength(1);
            expectInside(lines[0], box, `${text}: its word`);
            boxes.push(box);
        }
        const nextUp = boxes.pop();
        expect
            .soft(nextUp?.top, "Add to Next Up: under the rest")
            .toBeGreaterThanOrEqual(
                Math.max(...boxes.map(({ bottom }) => bottom)) - 1,
            );
        // at 20px the four fit one row with little to spare, so their rows are counted only on either side of it
        const rows = new Set(boxes.map(({ top }) => Math.round(top))).size;
        if (size !== 20)
            expect.soft(rows, "rows of the four").toBe(size > 20 ? 2 : 1);
        await scanPage(page, info);
    });
}

// History's rows

const longWord = "Supercalifragilisticexpialidocious";

/** opens History with these rows in a window this wide */
async function openHistory(
    page: Page,
    info: TestInfo,
    width: number,
    rows: HistoryPage["results"],
) {
    await page.setViewportSize({ width, height: 844 });
    await page.route("https://image.tmdb.org/t/p/w92/**", (route) =>
        route.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="138"/>',
        }),
    );
    await page.route("**/api/user-movie-data/history?*", (route) =>
        route.fulfill({ json: historyPage(rows) }),
    );
    await page.goto("/login?next=%2Fhistory");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
    await expect(page.getByRole("article").first()).toBeVisible();
    await scanPage(page, info);
}

/** checks that nothing given ends past the row's right edge */
async function expectEndsInside(row: Locator, parts: Locator) {
    const { x, width } = await boxOf(row);
    for (const part of await parts.all()) {
        const box = await boxOf(part);
        expect.soft(box.x + box.width).toBeLessThanOrEqual(x + width + 1);
    }
}

for (const { size, test } of atTextSizes(16, 20)) {
    test(`a logged film in History fits a 320px window at ${size}px default text`, async ({
        page,
    }, info) => {
        const review = historyEntry(1, {
            kind: "review",
            title: longWord,
            rating: 10,
            review: "Precociously good",
            poster_path: "/one.jpg",
        });
        await openHistory(page, info, 320, [
            review,
            historyEntry(2, { poster_path: "/two.jpg" }),
        ]);
        const first = page.getByRole("article", { name: longWord });
        const link = first.getByRole("link", { name: longWord, exact: true });
        await expectEndsInside(first, link);
        await expectEndsInside(first, first.getByRole("img"));
        await expectEndsInside(
            first,
            first.getByText("Review", { exact: true }),
        );
        const lines = await textLines(link);
        expect(lines.length).toBeGreaterThan(1);
        const { x, width } = await boxOf(first);
        for (const line of lines)
            expect.soft(line.right).toBeLessThanOrEqual(x + width + 1);

        const day = await boxOf(first.getByText("Nov 14", { exact: true }));
        const picture = await boxOf(decorativeImages(first));
        if (size === 16) {
            expect(picture.x).toBeGreaterThanOrEqual(day.x + day.width);
            expect(picture.y).toBeCloseTo(day.y, 0);
        } else {
            expect(picture.x).toBeCloseTo(day.x, 0);
            expect(picture.y).toBeGreaterThanOrEqual(day.y + day.height);
        }

        // a later film of the same day has no day, and no empty line in its place
        const second = page.getByRole("article", { name: "Entry 2" });
        const padding = 0.75 * size;
        expect(
            (await boxOf(decorativeImages(second))).y - (await boxOf(second)).y,
        ).toBeCloseTo(padding, 0);
    });
}

for (const { size, test } of atTextSizes(20, 24)) {
    test(`a group's posters and a change's title wrap inside History's rows at ${size}px default text`, async ({
        page,
    }, info) => {
        const change = historyChanges("watchlist", [9]);
        await openHistory(page, info, 320, [
            historyChanges("liked", [8, 7, 6, 5, 4, 3, 2, 1]),
            { ...change, films: [{ ...change.films[0], title: longWord }] },
        ]);
        const group = page.getByRole("group", { name: /^Liked 8 films:/ });
        const posters = decorativeImages(group);
        const added = page.getByRole("article", {
            name: `Added to your watchlist: ${longWord}`,
        });
        for (const width of [320, 390]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expect(posters).toHaveCount(8);
                await expectEndsInside(group, posters);
                await expectEndsInside(added, added.getByRole("link"));
                await expectEndsInside(group, group.getByRole("button"));
                await scanPage(page, info);
            });
        }
    });
}

for (const { size, test } of atTextSizes(12)) {
    test(`a film's link in History is at least 24px tall at ${size}px default text`, async ({
        page,
    }, info) => {
        await openHistory(page, info, 390, [
            historyEntry(1),
            historyChanges("liked", [2]),
        ]);
        for (const name of ["Entry 1", "Film 2"]) {
            const link = page.getByRole("link", { name, exact: true });
            expect
                .soft((await boxOf(link)).height, name)
                .toBeGreaterThanOrEqual(24);
        }
    });
}

// text that was set in pixels, and the forms' errors

const nextUpFilm = "Next Up film";
const watchedFilm = "Heat";

/** serves the visitor's lists: Next Up in its order, and the same films wherever else a list is read */
async function serveLists(page: Page, films: () => MovieListItem[]) {
    await page.route("**/api/user-movie-data/movies?*", (route) =>
        route.fulfill({ json: createMockMoviePage(films()) }),
    );
}

/** compares each text's size with the one it has at 16px default text, scaled as the default text is */
async function expectTextSizes(
    size: number,
    texts: [name: string, text: Locator, at16: number][],
) {
    const drawn: Record<string, string> = {};
    const expected: Record<string, string> = {};
    for (const [name, text, at16] of texts) {
        await expect(text, name).toBeVisible();
        drawn[name] = await text.evaluate(
            (element) => getComputedStyle(element).fontSize,
        );
        expected[name] = `${(at16 * size) / 16}px`;
    }
    expect.soft(drawn).toEqual(expected);
}

// each page's form, with the longest message its fields' validation has
const forms = [
    {
        path: "/login",
        submit: "Sign in",
        labels: ["Username or email address", "Password"],
        message: "Required",
    },
    {
        path: "/register",
        submit: "Create account",
        labels: ["Email address", "CineXplorer username", "Password"],
        message: "Required",
    },
    {
        path: "/forgot-password",
        submit: "Send reset link",
        labels: ["Email address"],
        message: "Invalid email address",
    },
];

/** opens a page's form and finds its labels, fields, links and buttons, all of which an error could reach */
async function openForm(
    page: Page,
    { path, submit, labels }: (typeof forms)[number],
) {
    await page.goto(path);
    const form = page.locator("form").filter({
        has: page.getByRole("button", { name: submit, exact: true }),
    });
    await expect(form).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const rest = [
        ...labels.flatMap((label) => [
            form.getByText(label, { exact: true }),
            form.getByLabel(label, { exact: true }),
        ]),
        ...(await form.getByRole("link").all()),
        ...(await form.getByRole("button").all()),
    ];
    return { form, rest };
}

/** leaves every field with its message showing, and finds the messages */
async function showErrors(
    form: Locator,
    { labels, message }: (typeof forms)[number],
) {
    for (const label of labels) {
        const field = form.getByLabel(label, { exact: true });
        // an address without its "@" is invalid; an empty field is missing
        await field.fill(message === "Required" ? "" : "nobody");
        await field.focus();
        await field.blur();
        await expect(field).toHaveAccessibleDescription(message);
    }
    const errors = form.getByText(message, { exact: true });
    await expect(errors).toHaveCount(labels.length);
    return errors.all();
}

for (const { size, test } of atTextSizes(16, 24)) {
    test(`the sign-in forms' text follows ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const heading = page.getByRole("heading", { level: 1 });
        const button = (name: string) =>
            page.getByRole("button", { name, exact: true });

        const signIn = await openForm(page, forms[0]);
        // a field reads 14px where the pointer can hover, and at least 16px where it can't
        const field = (await page.evaluate(
            () => window.matchMedia("(hover: none)").matches,
        ))
            ? 16
            : 14;
        await expectTextSizes(size, [
            ["Sign in's heading", heading, 20],
            ...signIn.rest
                .slice(0, 4)
                .map((text, index): [string, Locator, number] => [
                    `Sign in's text ${index}`,
                    text,
                    index % 2 ? field : 16,
                ]),
            [
                "Forgot password?",
                page.getByRole("link", {
                    name: "Forgot password?",
                    exact: true,
                }),
                14,
            ],
            ["Remember me", page.getByText("Remember me", { exact: true }), 16],
            ["Sign in", button("Sign in"), 16],
            [
                "the divider",
                page.getByText("or continue with", { exact: true }),
                14,
            ],
            ["Google", button("Google"), 16],
            ["GitHub", button("GitHub"), 16],
            [
                "Create account",
                page.getByRole("link", { name: "Create account", exact: true }),
                16,
            ],
        ]);
        await scanPage(page, info);

        await openForm(page, forms[1]);
        await expectTextSizes(size, [
            ["Register's heading", heading, 20],
            [
                "Email address",
                page.getByText("Email address", { exact: true }),
                16,
            ],
            ["Create account's button", button("Create account"), 16],
            [
                "the way to Sign in",
                page.getByText("Already have an account?"),
                16,
            ],
        ]);
        await scanPage(page, info);

        await page.route("**/auth/password/request", (route) =>
            route.fulfill({ json: { status: 200 } }),
        );
        await openForm(page, forms[2]);
        await expectTextSizes(size, [
            ["Reset your password", heading, 20],
            ["what to enter", page.getByText(/^Enter your email address/), 16],
            ["Send reset link", button("Send reset link"), 16],
            ["the way back", page.getByText("Remember your password?"), 16],
        ]);
        await scanPage(page, info);
        await page
            .getByLabel("Email address", { exact: true })
            .fill("visitor@example.com");
        await button("Send reset link").click();
        await expect(heading).toHaveText("Check your email");
        await expectTextSizes(size, [
            ["Check your email", heading, 20],
            ["what was sent", page.getByText(/^If an account exists/), 16],
            [
                "Back to sign in",
                page.getByRole("link", {
                    name: "Back to sign in",
                    exact: true,
                }),
                16,
            ],
        ]);
        await scanPage(page, info);
    });

    test(`the credit, the score, the place number and the sort menu follow ${size}px default text`, async ({
        page,
    }, info) => {
        // wide enough at both sizes for the tagline
        await page.setViewportSize({ width: 1600, height: 900 });
        await serveTopFilm(page);
        await page.goto("/");
        await expectTextSizes(size, [
            [
                "the top film's title",
                page.getByRole("link", { name: topFilm, exact: true }),
                17,
            ],
            ["its director and year", page.getByText(/^David Lean/), 16],
            ["its tagline", page.getByText("A mighty motion picture."), 15],
        ]);
        await scanPage(page, info);

        await page.goto("/movie/1");
        const score = page.getByText("TMDB rating: 8.0", { exact: true });
        await expectTextSizes(size, [["the film page's score", score, 12]]);
        await scanPage(page, info);

        await serveLists(page, () => [
            {
                ...watchlistCard(nextUpFilm, 1, true),
                vote_average: 8,
                vote_count: 20,
            },
        ]);
        await signInForWatchlist(page, info);
        await expectTextSizes(size, [
            [
                "the place number",
                page
                    .getByRole("button", {
                        name: `Place of ${nextUpFilm} in Next Up: 1`,
                        exact: true,
                    })
                    .getByText("1", { exact: true }),
                13,
            ],
            [
                "the sort menu",
                page.getByRole("combobox", { name: "Sort by", exact: true }),
                14,
            ],
        ]);
        // the lines under a poster have a fixed height, so their text keeps its size
        await expect(score.first()).toHaveCSS("font-size", "12px");
        await scanPage(page, info);
    });
}

for (const { size, test } of atTextSizes(24)) {
    for (const entry of forms)
        test(`the errors on ${entry.path} have their own room on a small phone at ${size}px default text`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width: 320, height: 844 });
            const { form, rest } = await openForm(page, entry);
            const errors = await showErrors(form, entry);
            for (const [index, error] of errors.entries()) {
                await expect
                    .soft(error)
                    .toHaveCSS("font-size", `${(14 * size) / 16}px`);
                const box = await edgesOf(error);
                for (const other of rest)
                    expect
                        .soft(
                            overlaps(box, await edgesOf(other)),
                            `Error ${index + 1} lies over ${other}`,
                        )
                        .toBe(false);
            }
            for (const button of await form.getByRole("button").all()) {
                const edges = await edgesOf(button);
                for (const line of await textLines(button)) {
                    expect
                        .soft(line.left, `${button}`)
                        .toBeGreaterThanOrEqual(edges.left);
                    expect
                        .soft(line.right, `${button}`)
                        .toBeLessThanOrEqual(edges.right);
                }
            }
            await scanPage(page, info);
        });
}

for (const { size, test } of atTextSizes(16)) {
    for (const entry of forms)
        test(`one-line errors on ${entry.path} move nothing on a phone at ${size}px default text`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width: 390, height: 844 });
            const { form, rest } = await openForm(page, entry);
            const places = () => Promise.all(rest.map(edgesOf));
            const before = await places();
            await showErrors(form, entry);
            expect(await places()).toEqual(before);
            await scanPage(page, info);
        });
}

// links and buttons outside running text

for (const { size, test } of atTextSizes(12, 14)) {
    test(`links and place numbers are at least 24px tall at ${size}px default text`, async ({
        page,
    }, info) => {
        // eight pages, each scanned
        test.setTimeout(90000);
        const link = (name: string) =>
            page.getByRole("link", { name, exact: true });
        const expectTall = async (control: Locator, name: string) =>
            expect
                .soft((await boxOf(control)).height, `${name}'s height`)
                .toBeGreaterThanOrEqual(24);

        await page.goto("/login");
        await expectTall(link("Forgot password?"), "Forgot password?");
        await scanPage(page, info);

        await page.route("**/auth/password/request", (route) =>
            route.fulfill({ json: { status: 200 } }),
        );
        await page.goto("/forgot-password");
        await page
            .getByLabel("Email address", { exact: true })
            .fill("visitor@example.com");
        await page
            .getByRole("button", { name: "Send reset link", exact: true })
            .click();
        await expectTall(link("Back to sign in"), "Back to sign in");
        await scanPage(page, info);

        await serveTopFilm(page);
        await page.goto("/");
        await expectTall(link(topFilm), "The top film's title");
        await expectTall(
            ancestor(link("Create account")).getByRole("link", {
                name: "Sign in",
                exact: true,
            }),
            "Home's Sign in",
        );
        await scanPage(page, info);

        await page.goto("/browse");
        for (const name of ["All films", "In theaters", "Coming soon"])
            await expectTall(link(name), name);
        await scanPage(page, info);

        let films: MovieListItem[] = [];
        await serveLists(page, () => films);
        await signInForWatchlist(page, info);
        await expectTall(link("Explore films"), "Explore films");
        await scanPage(page, info);

        await page.route("**/api/user-movie-data/history?*", (route) =>
            route.fulfill({ json: historyPage([]) }),
        );
        await page.goto("/history");
        await expectTall(link("Explore films"), "History's Explore films");
        await scanPage(page, info);

        films = [watchlistCard(nextUpFilm, 1, true)];
        await page.goto("/watchlist");
        const place = page.getByRole("button", {
            name: `Place of ${nextUpFilm} in Next Up: 1`,
            exact: true,
        });
        await expectTall(place, "The place number's button");
        // where the pointer can't hover the button is larger than the number it shows
        await expectTall(
            place.getByText("1", { exact: true }),
            "The place number",
        );
        await scanPage(page, info);

        await page.route("**/api/user-movie-data/entries?*", (route) =>
            route.fulfill({
                json: {
                    page: 1,
                    total_pages: 1,
                    total_results: 1,
                    results: [
                        {
                            id: 1,
                            tmdb_id: 2,
                            title: watchedFilm,
                            watched_on: "2024-05-05",
                            release_date: "1995-12-15",
                            poster_path: null,
                            rating: 8,
                            review: null,
                            rewatch: false,
                        },
                    ],
                } satisfies components["schemas"]["PaginatedResponse_ActivityEntrySchema_"],
            }),
        );
        await page.goto("/");
        await expectTall(link(watchedFilm), "A film in Recently watched");
        await scanPage(page, info);
    });
}

// the alert above a form

/** the letters of an alert's message that lie under its close button */
async function lettersUnder(button: Locator, message: Locator) {
    const cover = await edgesOf(button);
    return (await letters(message))
        .filter((letter) => overlaps(letter, cover))
        .map(({ letter }) => letter)
        .join("");
}

for (const { size, test } of atTextSizes(16, 24)) {
    test(`a refused sign-up's alert shows whole above the form on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const { form, rest } = await openForm(page, forms[1]);
        for (const [label, value] of [
            ["Email address", "visitor@example.com"],
            ["CineXplorer username", "visitor"],
            ["Password", "Fresh-pass-42"],
        ])
            await form.getByLabel(label, { exact: true }).fill(value);

        for (const refusal of [
            "Username already associated with an existing account.",
            "Email address already associated with an existing account.",
            "This password is too common. This password is entirely numeric.",
            "We couldn't send your verification email, so no account was created. Try again in a few minutes.",
        ]) {
            await page.route("**/api/register/", (route) =>
                route.fulfill({ status: 409, json: { detail: refusal } }),
            );
            await form
                .getByRole("button", { name: "Create account", exact: true })
                .click();
            const alert = page.getByRole("alert").filter({ hasText: refusal });
            const message = alert.getByText(refusal, { exact: true });
            const dismiss = alert.getByRole("button", {
                name: "Dismiss",
                exact: true,
            });
            await expect(message).toBeVisible();

            for (const width of [320, 390]) {
                await test.step(`${refusal} ${width}px wide`, async () => {
                    await page.setViewportSize({ width, height: 844 });
                    await scanPage(page, info);
                    const across = await windowAcross(page);
                    const box = await edgesOf(alert);
                    expectInside(box, across, "the alert");
                    expectInside(
                        await edgesOf(dismiss),
                        across,
                        "the close button",
                    );
                    for (const other of rest)
                        expect
                            .soft(
                                overlaps(box, await edgesOf(other)),
                                `The alert lies over ${other}`,
                            )
                            .toBe(false);
                    expect
                        .soft(
                            await lettersUnder(dismiss, message),
                            "letters under the close button",
                        )
                        .toBe("");
                });
            }
        }
    });
}

for (const { size, test } of atTextSizes(20, 24)) {
    test(`an unverified address's alert keeps its text in its column on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.route("**/api/token/", (route) =>
            route.fulfill({
                status: 403,
                json: {
                    error: "Please verify your email address before logging in. Check your email for the verification link.",
                    email: "v***@example.com",
                    resend_token: "a".repeat(64),
                },
            }),
        );
        await page.setViewportSize({ width: 390, height: 844 });
        const { form } = await openForm(page, forms[0]);
        for (const [label, value] of [
            ["Username or email address", "visitor"],
            ["Password", "Fresh-pass-42"],
        ])
            await form.getByLabel(label, { exact: true }).fill(value);
        await form
            .getByRole("button", { name: "Sign in", exact: true })
            .click();

        // the card's copy: the app's live region, outside the app root, repeats it for screen readers
        const message = page
            .locator("#root")
            .getByText(
                "Verify your email address to sign in. Use the link we sent to v***@example.com when you signed up, or get a new one below. We delete accounts that aren't verified within 14 days of signing up.",
                { exact: true },
            );
        const alert = ancestor(message, 2);
        const button = (name: string) =>
            alert.getByRole("button", { name, exact: true });
        const resend = button("Resend verification");
        await expect(resend).toBeVisible();

        for (const width of size === 20 ? [375] : [390, 320]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await scanPage(page, info);
                const box = await edgesOf(alert);
                const resendBox = await edgesOf(resend);
                expect
                    .soft(
                        await lettersUnder(button("Dismiss"), message),
                        "letters under the close button",
                    )
                    .toBe("");
                for (const line of await textLines(message))
                    expectInside(line, box, "the message");
                expectInside(
                    resendBox,
                    await windowAcross(page),
                    "Resend verification",
                );
                for (const line of await textLines(resend))
                    expectInside(
                        line,
                        resendBox,
                        "Resend verification's words",
                    );
                // from 21px text its longest word can be wider than the alert's room in a window under 375px
                if (size < 21 || width >= 375)
                    expectInside(resendBox, box, "Resend verification");
            });
        }
    });
}

// the log dialog's form

/** opens a new log from an empty Library, for a rated film with a long title chosen in the form */
async function openNewLog(page: Page) {
    await page.route("**/api/user-movie-data/movies?*", (route) =>
        route.fulfill({ json: createMockMoviePage([]) }),
    );
    await page.route("**/api/movies/suggestions?*", (route) =>
        route.fulfill({
            json: [
                {
                    tmdb_id: film,
                    title: longTitle,
                    year: 2007,
                    poster_path: "",
                    directors: [],
                },
            ] satisfies components["schemas"]["MovieSuggestionSchema"][],
        }),
    );
    await page.route(`**/api/user-movie-data/${film}/entries`, (route) =>
        route.fulfill({
            json: {
                record: createMockUserMovieData({
                    tmdb_id: film,
                    user_rating: 8,
                }),
                entries: [],
            },
        }),
    );
    await signInAt(page, "/library");
    await page.getByRole("button", { name: "Log a film", exact: true }).click();
    const log = page.getByRole("dialog", { name: "Review or log" });
    await log.getByRole("combobox", { name: "Film" }).fill("jesse");
    await log.getByRole("option").click();
    await expect(log.getByRole("button", { name: "Clear" })).toBeVisible();
    return log;
}

for (const { size, test } of atTextSizes(20, 24)) {
    test(`the log dialog's rows wrap inside it on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 844 });
        const log = await openNewLog(page);
        const button = (name: string) =>
            log.getByRole("button", { name, exact: true });
        const rewatch = ancestor(log.getByText("Rewatch", { exact: true }));
        for (const width of size === 24 ? [320, 390] : [320])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await scanPage(page, info);
                // the review's box is as wide as the form
                const form = {
                    ...(await edgesOf(
                        log.getByRole("textbox", { name: "Review" }),
                    )),
                    top: -Infinity,
                    bottom: Infinity,
                };

                const title = log.getByText(longTitle, { exact: true });
                const change = await edgesOf(button("Change"));
                expectInside(await edgesOf(title), form, "the title");
                expectInside(change, form, "Change");
                expect
                    .soft(change.top, "Change under the title")
                    .toBeGreaterThanOrEqual((await edgesOf(title)).bottom);

                const date = await edgesOf(log.getByLabel("Date watched"));
                const box = await edgesOf(rewatch);
                expectInside(date, form, "the date");
                expectInside(box, form, "Rewatch");
                expect
                    .soft(box.top, "Rewatch under the date")
                    .toBeGreaterThanOrEqual(date.bottom);

                const clear = await edgesOf(button("Clear"));
                const [rating] = await textLines(
                    log.getByText("Rating", { exact: true }),
                );
                expectInside(clear, form, "Clear");
                const middle = (rating.top + rating.bottom) / 2;
                expect
                    .soft(
                        Math.abs((clear.top + clear.bottom) / 2 - middle),
                        "Clear off the middle of Rating's line",
                    )
                    .toBeLessThanOrEqual(1);
                for (const star of await log.getByRole("radio").all()) {
                    const place = await edgesOf(star);
                    expectInside(await edgesOf(drawnStar(star)), form, "star");
                    expect
                        .soft(place.top, "a star under Clear")
                        .toBeGreaterThanOrEqual(clear.bottom);
                }
            });
    });
}

for (const { size, test } of atTextSizes(16)) {
    test(`the log dialog's first star and Rewatch line up on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openLoggedFilm(page);
        await page
            .getByRole("button", { name: "Edit entry 1, May 4, 2024" })
            .click();
        const log = page.getByRole("dialog", { name: "Edit entry" });
        const date = log.getByLabel("Date watched");
        await expect(date).toBeEnabled();
        await scanPage(page, info);

        const star = await edgesOf(drawnStar(log.getByRole("radio").first()));
        for (const label of ["Date watched", "Rating", "Review"]) {
            const { left } = await edgesOf(
                log.getByText(label, { exact: true }),
            );
            expect.soft(star.left, `level with ${label}`).toBeCloseTo(left, 0);
        }
        const field = await edgesOf(date);
        const box = await edgesOf(
            ancestor(log.getByText("Rewatch", { exact: true })),
        );
        expect.soft(box.left, "beside the date").toBeGreaterThan(field.right);
        expect
            .soft((box.top + box.bottom) / 2, "centered on the date")
            .toBeCloseTo((field.top + field.bottom) / 2, 0);
    });
}

for (const { size, test } of atTextSizes(16, 20, 24)) {
    test(`the film pop-up's marks are whole on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 844 });
        await openRatedFilm(page);
        const popUp = await openFilmControls(page, "pop-up");
        for (const width of [320, 390])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                // the scan waits until the pop-up has finished opening
                await scanPage(page, info);
                await expectWholeMarks(popUp, size === 24 && width === 320);
            });
    });
}

/** checks that the pop-up's marks and "Add to Next Up" show whole, the marks in one row or in two of two */
async function expectWholeMarks(popUp: Locator, twoRows: boolean) {
    const button = (name: string) =>
        popUp.getByRole("button", { name, exact: true });
    const sheet = await edgesOf(popUp);
    const places: Rect[] = [];
    const words: Rect[] = [];
    for (const [name, label] of [
        ["Watched", "Watched"],
        ["Like", "Like"],
        ["Watchlist", "Watchlist"],
        ["Review or log", "Log"],
    ]) {
        const mark = button(name);
        const place = await edgesOf(mark);
        expectInside(place, sheet, label);
        const lines = await textLines(mark.getByText(label, { exact: true }));
        expect.soft(lines, `${label} on one line`).toHaveLength(1);
        expectInside(lines[0], sheet, `${label}'s words`);
        places.push(place);
        words.push(...lines);
    }
    for (const [what, boxes] of Object.entries({ places, words }))
        for (const [index, box] of boxes.entries())
            for (const other of boxes.slice(index + 1))
                expect
                    .soft(overlaps(box, other), `${what} over each other`)
                    .toBe(false);

    const tops = places.map(({ top }) => Math.round(top));
    const [first, , third] = tops;
    expect
        .soft(tops, "the marks' rows")
        .toEqual(
            twoRows
                ? [first, first, third, third]
                : [first, first, first, first],
        );
    if (twoRows) expect.soft(third).toBeGreaterThan(first);

    const nextUp = button("Add to Next Up");
    const row = await edgesOf(nextUp);
    expectInside(row, sheet, "Add to Next Up");
    for (const line of await textLines(nextUp))
        expectInside(line, row, "Add to Next Up's words");
    const foot = Math.max(...places.map(({ bottom }) => bottom));
    expect.soft(row.top, "under the marks").toBeGreaterThanOrEqual(foot);
    expect
        .soft(row.left, "as wide as the marks' row")
        .toBeCloseTo(Math.min(...places.map(({ left }) => left)), 0);
    expect
        .soft(row.right, "as wide as the marks' row")
        .toBeCloseTo(Math.max(...places.map(({ right }) => right)), 0);
}

// the account menu

for (const { size, test } of atTextSizes(20, 24)) {
    test(`the account menu stays in a phone's window at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveLists(page, () => []);
        await signInAt(page, "/watchlist");
        // the shell is drawn anew after a sign-in, so hide the footer only once the list shows
        await expect(
            page.getByRole("link", { name: "Explore films", exact: true }),
        ).toBeVisible();
        // a development build's footer has a row of debug links that is wider than the narrowest window
        await page.getByRole("contentinfo").evaluate((footer) => {
            footer.style.display = "none";
        });
        const menu = page.getByRole("menu");
        for (const width of size === 24 ? [320, 390] : [320])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await page
                    .getByRole("banner")
                    .getByRole("button", {
                        name: "browser-viewer",
                        exact: true,
                    })
                    .click();
                await menuOpened(menu);
                await scanPage(page, info);

                const across = await windowAcross(page);
                const signOut = menu.getByRole("menuitem", {
                    name: "Sign out",
                    exact: true,
                });
                const item = await edgesOf(signOut);
                expectInside(await edgesOf(menu), across, "the menu");
                expectInside(item, across, "Sign out");
                for (const line of await textLines(signOut))
                    expectInside(line, item, "Sign out's text");
                expect
                    .soft(
                        await page.evaluate(
                            () => document.documentElement.scrollWidth,
                        ),
                        "the page's width",
                    )
                    .toBeLessThanOrEqual(across.right);

                await page.keyboard.press("Escape");
                await expect(menu).toBeHidden();
            });
    });
}

// the wide bar's links and a section's "See all"

for (const { size, test } of atTextSizes(12, 14)) {
    test(`the wide bar's links and "See all" are at least 24px tall at ${size}px default text`, async ({
        page,
    }, info) => {
        await useHomeCatalogue(page, target.baseURL);
        await serveLists(page, () => [watchlistCard(nextUpFilm, 1, true)]);
        await page.route("**/api/user-movie-data/entries?*", (route) =>
            route.fulfill({
                json: {
                    page: 1,
                    total_pages: 1,
                    total_results: 0,
                    results: [],
                } satisfies components["schemas"]["PaginatedResponse_ActivityEntrySchema_"],
            }),
        );
        await signInAt(page, "/");
        const links = page
            .getByRole("banner")
            .getByRole("navigation", { name: "Main", exact: true })
            .getByRole("link");
        await expect(links).toHaveText([
            "Explore",
            "Watchlist",
            "Library",
            "History",
        ]);
        // beside the watchlist and Home's two rows of films
        const seeAll = page.getByRole("link", { name: "See all", exact: true });
        await expect(seeAll).toHaveCount(3);
        await scanPage(page, info);
        for (const link of [...(await links.all()), ...(await seeAll.all())])
            expect
                .soft(
                    (await boxOf(link)).height,
                    `${await link.textContent()}'s height`,
                )
                .toBeGreaterThanOrEqual(24);
    });
}

// the footer's links and the site's name

for (const { size, test } of atTextSizes(12, 14, 16)) {
    test(`the footer's links are at least 24px tall at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.goto("/privacy");
        const footer = page.getByRole("contentinfo");
        for (const width of [1280, 390])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await scanPage(page, info);
                for (const name of ["Privacy", "Terms"])
                    expect
                        .soft(
                            (
                                await boxOf(
                                    footer.getByRole("link", {
                                        name,
                                        exact: true,
                                    }),
                                )
                            ).height,
                            `${name}'s height`,
                        )
                        .toBeGreaterThanOrEqual(24);
                expect
                    .soft(
                        (
                            await boxOf(
                                footer.getByRole("img", {
                                    name: "TMDB logo",
                                    exact: true,
                                }),
                            )
                        ).height,
                        "the logo's height",
                    )
                    .toBe(12);
                await expect(
                    footer.getByRole("link").filter({
                        // looked for inside each link, so it can't start from the footer
                        has: page.getByRole("img", {
                            name: "TMDB logo",
                            exact: true,
                        }),
                    }),
                ).toHaveCount(0);
            });
    });
}

for (const { size, test } of atTextSizes(12)) {
    for (const { bar, width } of [
        { bar: "narrow", width: 390 },
        { bar: "wide", width: 1280 },
    ])
        test(`the site's name in the ${bar} top bar is at least 24px tall at ${size}px default text`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width, height: 844 });
            await page.goto("/privacy");
            const name = page
                .getByRole("banner")
                .getByRole("link", { name: "CineXplorer", exact: true });
            await expect(name).toBeVisible();
            await scanPage(page, info);
            expect((await boxOf(name)).height).toBeGreaterThanOrEqual(24);
        });
}

// a long word in a title on Home

for (const { size, test } of atTextSizes(16, 20, 24)) {
    test(`a long word in a recently watched title stays in a phone's window at ${size}px default text`, async ({
        page,
    }, info) => {
        await useHomeCatalogue(page, target.baseURL);
        await serveLists(page, () => []);
        await page.route("**/api/user-movie-data/entries?*", (route) =>
            route.fulfill({
                json: {
                    page: 1,
                    total_pages: 1,
                    total_results: 1,
                    results: [
                        {
                            id: 1,
                            tmdb_id: 1,
                            title: longWord,
                            release_date: "1994-09-02",
                            poster_path: null,
                            watched_on: "2024-05-04",
                            rating: 7,
                            review: null,
                            rewatch: true,
                        },
                    ],
                } satisfies components["schemas"]["PaginatedResponse_ActivityEntrySchema_"],
            }),
        );
        await signInAt(page, "/");
        const title = page
            .getByRole("region", { name: "Recently watched", exact: true })
            .getByRole("link", { name: longWord, exact: true });
        await expect(title).toBeVisible();
        for (const width of size === 16 ? [320] : [320, 390])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await scanPage(page, info);
                const across = await windowAcross(page);
                expectInside(await edgesOf(title), across, "the title's link");
                for (const line of await textLines(title))
                    expectInside(line, across, "the title");
            });
    });
}

// links that stand alone in the wide bar and on a film's page

for (const { size, test } of atTextSizes(12, 14)) {
    test(`the wide bar's "Sign in" and a film's TMDB links are at least 24px tall at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.route(`**/api/movies/${film}`, (route) =>
            route.fulfill({
                json: { ...fullMovieDetail(film), poster_path: null },
            }),
        );
        await page.goto(`/movie/${film}`);
        const banner = page.getByRole("banner");
        const signIn = banner.getByRole("link", {
            name: "Sign in",
            exact: true,
        });
        for (const [name, link] of [
            ["Sign in", signIn],
            [
                "More on TMDB",
                page.getByRole("link", { name: /^More on TMDB,/ }),
            ],
            [
                "Full cast and crew",
                page.getByRole("link", { name: /^Full cast and crew,/ }),
            ],
        ] as const) {
            await expect(link).toBeVisible();
            expect
                .soft((await boxOf(link)).height, `${name}'s height`)
                .toBeGreaterThanOrEqual(24);
        }
        expectInside(await edgesOf(signIn), await edgesOf(banner), "Sign in");
        await scanPage(page, info);
    });
}

// the log dialog's film suggestions

const suggestionWindows: Record<number, [width: number, height: number][]> = {
    // a 1280px window at 200% zoom
    16: [[640, 400]],
    20: [[320, 640]],
    24: [
        [320, 640],
        [1280, 800],
    ],
};

for (const { size, test } of atTextSizes(16, 20, 24)) {
    for (const [width, height] of suggestionWindows[size] ?? [[320, 640]])
        test(`the last film the log dialog suggests is reached by scrolling in ${width}×${height} at ${size}px default text`, async ({
            page,
        }, info) => {
            const titles = Array.from(
                { length: 8 },
                (_, index) => `Suggested film ${index + 1}`,
            );
            await serveLists(page, () => []);
            await page.route("**/api/movies/suggestions?*", (route) =>
                route.fulfill({
                    json: titles.map((title, index) => ({
                        tmdb_id: index + 1,
                        title,
                        year: 2007,
                        poster_path: `/film-${index + 1}.svg`,
                        directors: ["Mira Nair"],
                    })) satisfies components["schemas"]["MovieSuggestionSchema"][],
                }),
            );
            await page.route("https://image.tmdb.org/t/p/w92/**", (route) =>
                route.fulfill({
                    contentType: "image/svg+xml",
                    body: '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="138"><rect width="92" height="138" fill="#333"/></svg>',
                }),
            );
            await page.route("**/api/user-movie-data/*/entries", (route) =>
                route.fulfill({
                    json: {
                        record: createMockUserMovieData({ tmdb_id: 8 }),
                        entries: [],
                    },
                }),
            );
            await page.setViewportSize({ width, height });
            await signInAt(page, "/library");
            await page
                .getByRole("banner")
                .getByRole("button", { name: "Log a film", exact: true })
                .click();
            const log = page.getByRole("dialog", { name: "Review or log" });
            await log.getByRole("combobox", { name: "Film" }).fill("suggested");
            const list = log.getByRole("listbox");
            const options = list.getByRole("option");
            await expect(options).toHaveCount(titles.length);
            // the scan waits until the dialog has finished opening
            await scanPage(page, info);

            await options.first().hover();
            await page.mouse.wheel(0, 2000);
            const last = options.last();
            await expect(async () => {
                const { bottom } = await edgesOf(last);
                expect(bottom).toBeLessThanOrEqual(height);
                expect(bottom).toBeLessThanOrEqual(
                    (await edgesOf(list)).bottom,
                );
            }).toPass({ timeout: 5000 });
            const { left, right, top, bottom } = await edgesOf(last);
            await page.mouse.click((left + right) / 2, (top + bottom) / 2);
            await expect(
                log.getByText(titles[titles.length - 1], { exact: true }),
            ).toBeVisible();
            await expect(
                log.getByRole("button", { name: "Change", exact: true }),
            ).toBeVisible();
        });
}

// a film's title and year in Arrange with a reader's own spacing

for (const { size, test } of atTextSizes(16)) {
    test(`a film's title and year stay in their row in Arrange with wide text spacing at ${size}px default text`, async ({
        page,
    }, info) => {
        const { ranked } = await serveRankedFilms(page);
        await signInForWatchlist(page, info);
        await page.addStyleTag({
            content:
                "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }",
        });
        for (const width of [320, 390, 1280])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await page
                    .getByRole("region", { name: "Next Up", exact: true })
                    .getByRole("button", { name: "Arrange", exact: true })
                    .click();
                const dialog = page.getByRole("dialog", {
                    name: "Arrange Next Up",
                    exact: true,
                });
                const rows = dialog.getByRole("listitem");
                await expect(rows).toHaveCount(ranked.length);
                await scanPage(page, info);
                const heights = new Set<number>();
                for (const [
                    index,
                    { title, release_date },
                ] of ranked.entries()) {
                    const row = await edgesOf(rows.nth(index));
                    heights.add(Math.round(row.bottom - row.top));
                    const name = await edgesOf(
                        rows.nth(index).getByText(title, { exact: true }),
                    );
                    expectInside(name, row, title);
                    if (!release_date) continue;
                    const year = await edgesOf(
                        rows.nth(index).getByText(release_date.slice(0, 4), {
                            exact: true,
                        }),
                    );
                    expectInside(year, row, `${title}'s year`);
                    expect
                        .soft(year.top, `${title}'s year under it`)
                        .toBeGreaterThanOrEqual(name.bottom - 1);
                }
                expect.soft(heights.size, "the rows' heights").toBe(1);
                await dialog
                    .getByRole("button", { name: "Done", exact: true })
                    .click();
                await expect(dialog).toBeHidden();
            });
    });
}

// the hint in the field that adds a film to a ranked list

/** how wide a field's hint is, and the room the field has for it */
function hintIn(field: Locator) {
    return field.evaluate((input: HTMLInputElement) => {
        const style = getComputedStyle(input);
        const words = document.createElement("span");
        words.textContent = input.placeholder;
        words.style.position = "absolute";
        words.style.whiteSpace = "nowrap";
        for (const property of [
            "fontFamily",
            "fontSize",
            "fontWeight",
            "letterSpacing",
            "wordSpacing",
        ] as const)
            words.style.setProperty(
                property.replace(
                    /[A-Z]/g,
                    (letter) => `-${letter.toLowerCase()}`,
                ),
                style[property],
                "important",
            );
        document.body.append(words);
        const hint = words.getBoundingClientRect().width;
        words.remove();
        return {
            hint,
            room:
                input.clientWidth -
                parseFloat(style.paddingLeft) -
                parseFloat(style.paddingRight),
        };
    });
}

for (const { size, test } of atTextSizes(16, 20, 24)) {
    test(`the hint in the field beside Favorites shows whole on a phone at ${size}px default text`, async ({
        page,
    }, info) => {
        await serveLibrary(page);
        await signInForWatchlist(page, info);
        const name = "Add a film to Favorites";
        for (const width of [320, 360, 390])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await page.goto("/library");
                await page.getByRole("button", { name, exact: true }).click();
                const field = page.getByRole("combobox", { name, exact: true });
                await expect(field).toBeFocused();
                await scanPage(page, info);
                let hint = 0;
                let room = 0;
                await expect(async () => {
                    ({ hint, room } = await hintIn(field));
                    expect(hint).toBeGreaterThan(0);
                    expect(hint).toBeLessThanOrEqual(room);
                }).toPass({ timeout: 5000 });

                // it takes a line of its own only where the two don't fit side by side
                const heading = await edgesOf(
                    page.getByRole("heading", {
                        name: "Favorites",
                        exact: true,
                    }),
                );
                const box = await edgesOf(field);
                const across = await windowAcross(page);
                expectInside(box, across, "the field");
                if (box.left < heading.right) {
                    expect
                        .soft(box.top, "under the heading")
                        .toBeGreaterThanOrEqual(heading.bottom);
                    const beside =
                        across.right - heading.left - heading.right - size / 2;
                    const needed = hint + box.right - box.left - room;
                    expect
                        .soft(beside, "the room left beside the heading")
                        .toBeLessThan(needed + size / 2);
                }
                if (width === 390)
                    expect
                        .soft(box.left, "beside the heading")
                        .toBeGreaterThanOrEqual(heading.right);
            });
    });
}

// a long word where a page repeats what was typed

const wideSpacing =
    "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";

for (const { size, test } of atTextSizes(16, 24)) {
    test(`a long search and a long address break inside a phone's window at ${size}px default text`, async ({
        page,
    }, info) => {
        // it opens nine pages
        test.setTimeout(90000);
        await page.route("**/api/movies/search?*", (route) =>
            route.fulfill({ json: createMockMoviePage([]) }),
        );
        const address = "/movies/thelordoftheringsthefellowshipofthering";
        for (const [path, words] of [
            [
                `/search?query=${longWord}`,
                page.getByRole("heading", { level: 1, name: longWord }),
            ],
            [
                "/search?query=koyaanisqatsi",
                page.getByRole("heading", { level: 1, name: "koyaanisqatsi" }),
            ],
            [address, page.getByText(`The page ${address} doesn't exist`)],
        ] as const)
            for (const width of [320, 360, 390])
                await test.step(`${path}, ${width}px wide`, async () => {
                    await page.setViewportSize({ width, height: 844 });
                    await page.goto(path);
                    await expect(words).toBeVisible();
                    await scanPage(page, info);
                    const across = await windowAcross(page);
                    for (const line of await textLines(words))
                        expectInside(line, across, "a line");
                    expect
                        .soft(
                            await page.evaluate(
                                () =>
                                    document.documentElement.scrollWidth -
                                    document.documentElement.clientWidth,
                            ),
                            "what the page scrolls sideways",
                        )
                        .toBeLessThanOrEqual(0);
                });
    });

    test(`the 404 page's message ends with more than one word at ${size}px default text`, async ({
        page,
    }, info) => {
        for (const address of [
            "/archive/films/the-lord-of-the-rings-th",
            "/browse/1984/restorations/once-upon-a-time-in-america",
        ])
            for (const width of [320, 390])
                await test.step(`${address}, ${width}px wide`, async () => {
                    await page.setViewportSize({ width, height: 844 });
                    await page.goto(address);
                    const message = page.getByText(`The page ${address}`);
                    await expect(message).toBeVisible();
                    await scanPage(page, info);
                    for (const spacing of ["", wideSpacing]) {
                        if (spacing)
                            await page.addStyleTag({ content: spacing });
                        const last = await message.evaluate((element) => {
                            const text = element.lastChild as Text;
                            const topOf = (word: string) => {
                                const range = document.createRange();
                                const at = text.data.lastIndexOf(word);
                                range.setStart(text, at);
                                range.setEnd(text, at + word.length);
                                return range.getBoundingClientRect().top;
                            };
                            return [topOf("been"), topOf("moved.")];
                        });
                        expect
                            .soft(last[1], spacing && "with wide spacing")
                            .toBe(last[0]);
                    }
                });
    });
}

// "Clear rating", which a mouse over the stars shows in the wide film panel

for (const { size, test } of atTextSizes(12, 14, 16, 20, 24)) {
    test(`"Clear rating" is at least 24px and inside the film panel at ${size}px default text`, async ({
        page,
    }, info) => {
        // the panel shows from 64rem
        await page.setViewportSize({
            width: Math.max(1280, 64 * size),
            height: 900,
        });
        await openRatedFilm(page);
        const panel = await openFilmControls(page, "panel");
        const stars = panel.getByRole("radiogroup", {
            name: "Your rating",
            exact: true,
        });
        await scanPage(page, info);
        await stars.hover();
        const clear = panel.getByRole("button", {
            name: "Clear rating",
            exact: true,
        });
        await expect(clear).toHaveCSS("opacity", "1");
        const { width, height } = await boxOf(clear);
        expect.soft(width, "width").toBeGreaterThanOrEqual(24);
        expect.soft(height, "height").toBeGreaterThanOrEqual(24);
        const box = await edgesOf(clear);
        const edges = await edgesOf(panel);
        expect
            .soft(box.left, "beside the stars")
            .toBeGreaterThanOrEqual((await edgesOf(stars)).right);
        expect
            .soft(box.right, "inside the panel")
            .toBeLessThanOrEqual(edges.right);
    });
}

// a long name beside the wide bar's search

for (const { size, test: sized } of atTextSizes(12, 16, 20))
    for (const hasTouch of [false, true]) {
        const test = sized.extend({ hasTouch, isMobile: hasTouch });

        test(`search keeps room for its hint and for words beside a long name ${hasTouch ? "on a touch screen " : ""}at ${size}px default text`, async ({
            page,
        }, info) => {
            await serveSession(page, "independentcinematographyreviews");
            // the narrowest window with the wide bar
            await page.setViewportSize({ width: 64 * size, height: 800 });
            await page.goto("/privacy");
            const banner = page.getByRole("banner");
            const account = banner.getByRole("button", {
                name: "independentcinematographyreviews",
                exact: true,
            });
            await expect(account).toBeVisible();
            await scanPage(page, info);
            expect(
                await page.evaluate(() => matchMedia("(hover: none)").matches),
            ).toBe(hasTouch);
            const field = banner.getByRole("combobox", {
                name: "Search films",
            });
            for (const spacing of size === 16 ? ["", wideSpacing] : [""])
                await test.step(
                    spacing ? "with wide spacing" : "as it is",
                    async () => {
                        if (spacing)
                            await page.addStyleTag({ content: spacing });
                        await expect(async () => {
                            const { hint, room } = await hintIn(field);
                            expect(hint).toBeGreaterThan(0);
                            expect(hint).toBeLessThanOrEqual(room);
                        }).toPass({ timeout: 5000 });
                        expectInside(
                            await edgesOf(account),
                            await windowAcross(page),
                            "the account button",
                        );
                        // the first letter stays beside the name, however short the name is cut
                        expect
                            .soft(
                                (await boxOf(account)).width,
                                "the account button",
                            )
                            .toBeGreaterThanOrEqual(40);
                    },
                );
        });
    }

for (const { size, test: sized } of atTextSizes(16, 20))
    for (const hasTouch of [false, true]) {
        const test = sized.extend({ hasTouch, isMobile: hasTouch });

        test(`a name of ordinary length shows whole beside search ${hasTouch ? "on a touch screen " : ""}at ${size}px default text`, async ({
            page,
        }) => {
            await serveSession(page, "browser-viewer");
            await page.setViewportSize({ width: 64 * size, height: 800 });
            await page.goto("/privacy");
            const name = page
                .getByRole("banner")
                .getByRole("button", { name: "browser-viewer", exact: true })
                .locator("p");
            await expect(name).toBeVisible();
            await expect(async () => {
                const cut = await name.evaluate(
                    (text) => text.scrollWidth - text.clientWidth,
                );
                expect(cut).toBeLessThanOrEqual(0);
            }).toPass({ timeout: 5000 });
        });
    }

// the log dialog's date

/** how wide a date field's text is, and the room for it, which only the browser's own tools can read */
async function dateTextIn(date: Locator) {
    const session = await date.page().context().newCDPSession(date.page());
    const { root } = await session.send("DOM.getDocument");
    const { nodeId } = await session.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: "input[type=date]",
    });
    const { node } = await session.send("DOM.describeNode", {
        nodeId,
        depth: -1,
        pierce: true,
    });
    const parts = [...(node.shadowRoots ?? [])];
    let measured = { text: 0, room: 0 };
    for (const part of parts) {
        parts.push(...(part.children ?? []));
        if (!part.attributes?.includes("-webkit-datetime-edit")) continue;
        const { object } = await session.send("DOM.resolveNode", {
            backendNodeId: part.backendNodeId,
        });
        const { result } = await session.send("Runtime.callFunctionOn", {
            objectId: object.objectId,
            functionDeclaration:
                "function () { return { text: this.scrollWidth, room: this.clientWidth }; }",
            returnByValue: true,
        });
        measured = result.value as typeof measured;
    }
    await session.detach();
    return measured;
}

for (const { size, test: sized } of atTextSizes(16)) {
    const test = sized.extend({ hasTouch: true, locale: "en-US" });

    test(`the date watched shows its whole year with wide spacing at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await openLoggedFilm(page);
        await page
            .getByRole("button", { name: "Edit entry 1, May 4, 2024" })
            .tap();
        const date = page.getByLabel("Date watched", { exact: true });
        await expect(date).toBeVisible();
        await scanPage(page, info);
        await page.addStyleTag({ content: wideSpacing });
        for (const width of [320, 326, 330, 335, 340, 390])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 640 });
                const { text, room } = await dateTextIn(date);
                expect(text).toBeGreaterThan(0);
                expect.soft(text).toBeLessThanOrEqual(room);
            });
    });
}

// a demo's account menu, whose line has to wrap

for (const { size, test } of atTextSizes(12, 24)) {
    test(`a demo's account menu stays in a phone's window at ${size}px default text`, async ({
        page,
    }, info) => {
        const demo = {
            id: 123,
            username: "demo-0123456789abcdef",
            email: "",
            first_name: "",
            last_name: "",
            email_verified: false,
            full_name: null,
            demo_ends_at: new Date(Date.now() + 36 * 3_600_000).toISOString(),
        };
        const claims = Buffer.from(
            JSON.stringify({
                exp: Math.floor(Date.now() / 1000) + 3600,
                user_id: demo.id,
                demo: true,
            }),
        ).toString("base64url");
        await page.addInitScript(
            (token) => localStorage.setItem("access_token", token),
            `e30.${claims}.fixture`,
        );
        await page.route("**/api/profile/", (route) =>
            route.fulfill({ json: demo }),
        );
        await page.setViewportSize({ width: 320, height: 844 });
        await page.goto("/privacy");
        await page.getByRole("button", { name: "Demo account" }).click();
        const menu = page.getByRole("menu");
        await menuOpened(menu);
        await scanPage(page, info);

        const across = await windowAcross(page);
        const box = await edgesOf(menu);
        expectInside(box, across, "the menu");
        const line = menu.getByText(/^Your demo lasts until /);
        const lines = await textLines(line);
        expect(
            new Set(lines.map(({ top }) => Math.round(top))).size,
        ).toBeGreaterThan(1);
        for (const words of lines) expectInside(words, box, "the demo's line");
        for (const name of ["Create account", "Sign out"]) {
            const item = menu.getByRole("menuitem", { name, exact: true });
            for (const words of await textLines(item))
                expectInside(words, box, name);
        }
    });
}

// the demo offered as words in a sentence

for (const { size, test } of atTextSizes(12, 24)) {
    test(`the demo's words fit a film's controls and the sign-in page at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 844 });
        const answered = gate();
        await page.route("**/api/demo/", async (route) => {
            await answered.wait;
            await route.abort();
        });
        const across = {
            left: 0,
            top: -Infinity,
            right: 320,
            bottom: Infinity,
        };
        const expectFits = async (sentence: Locator) => {
            await expect(sentence).toBeVisible();
            for (const line of await textLines(sentence))
                expectInside(line, across, "the sentence");
        };

        await page.goto("/movie/1");
        await waitForFilmReady(page);
        await filmControls(page).click();
        const watched = page.getByRole("button", {
            name: "Watched",
            exact: true,
        });
        await expect(watched).toBeFocused();
        await expect(watched).toBeInViewport({ ratio: 1 });
        const popup = page.getByRole("dialog", { name: "Your film" });
        await motionEnded(popup);
        await watched.click({ force: true });
        const note = popup.getByText(/^Sign in to mark films watched/);
        await expectFits(note);
        await scanPage(page, info);
        await note.getByRole("button", { name: "try the demo" }).click();
        await expect(note).toHaveText(/Sign in or making your demo…$/);
        await expectFits(note);
        await scanPage(page, info);

        await page.goto("/login");
        const line = page.getByText(/^Just looking\?/);
        await expectFits(line);
        await line.getByRole("button", { name: "Try the demo" }).click();
        await expect(line).toHaveText("Just looking? Making your demo…");
        await expectFits(line);
        await scanPage(page, info);
        answered.release();
    });
}

// signed-out Home's actions, and the line under them

// at 16px and 320px wide the longest message takes a line more than the resting words, and at the others it takes as many
for (const { size, test } of atTextSizes(12, 16, 24)) {
    test(`Home's actions fit, and its line changes without moving the page, at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 844 });
        await useHomeCatalogue(page, target.baseURL);
        const refusals = [
            { status: 429, says: "The demo is busy. Try again later." },
            { status: 503, says: "The demo couldn't start. Try again later." },
        ];
        let answer = 429;
        let answered = gate();
        await page.route("**/api/demo/", async (route) => {
            await answered.wait;
            await route.fulfill({ status: answer, json: { detail: "" } });
        });
        const main = page.getByRole("main");
        const start = main.getByRole("button", {
            name: "Try the demo",
            exact: true,
        });
        const fits = async (element: Locator) => {
            await expect(element).toBeVisible();
            const { left, right } = await edgesOf(element);
            expect(left).toBeGreaterThanOrEqual(0);
            expect(right).toBeLessThanOrEqual(320);
        };
        const nextSection = () =>
            page
                .getByRole("heading", {
                    name: "Popular in theaters",
                    exact: true,
                })
                .evaluate(
                    (heading) => heading.getBoundingClientRect().top + scrollY,
                );

        await page.goto("/");
        await fits(start);
        for (const name of ["Create account", "Sign in"])
            await fits(main.getByRole("link", { name, exact: true }));
        await fits(main.getByText("The demo needs no sign-up."));
        await scanPage(page, info);
        const place = await nextSection();

        for (const { status, says } of refusals) {
            answer = status;
            answered = gate();
            await start.click();
            await fits(main.getByText("Making your demo…", { exact: true }));
            expect(await nextSection()).toBeCloseTo(place, 0);
            answered.release();
            await fits(main.getByText(says, { exact: true }));
            expect(await nextSection()).toBeCloseTo(place, 0);
        }

        await page.goto("/?demo_ended=true");
        await fits(
            main.getByText("Your demo has ended. You can start a new one."),
        );
        expect(await nextSection()).toBeCloseTo(place, 0);
        await scanPage(page, info);
    });
}

for (const { test } of atTextSizes(16)) {
    test("nothing on Home moves while a demo is made, on a phone whose row of actions is full", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await useHomeCatalogue(page, target.baseURL);
        const answered = gate();
        await page.route("**/api/demo/", async (route) => {
            await answered.wait;
            await route.fulfill({ status: 429, json: { detail: "" } });
        });
        await page.goto("/");
        const main = page.getByRole("main");
        const start = main.getByRole("button", {
            name: "Try the demo",
            exact: true,
        });
        const places = () =>
            boxesAtOnce(page, [
                start,
                main.getByRole("link", { name: "Create account", exact: true }),
                main.getByRole("link", { name: "Sign in", exact: true }),
                main.getByRole("heading", {
                    name: "Popular in theaters",
                    exact: true,
                }),
            ]);
        await expect(start).toBeVisible();
        const before = await places();
        await start.click();
        await expect(main.getByText("Making your demo…")).toBeVisible();
        expect(await places()).toEqual(before);
        answered.release();
        await expect(
            main.getByText("The demo is busy. Try again later."),
        ).toBeVisible();
        expect(await places()).toEqual(before);
    });
}

for (const { test } of atTextSizes(24)) {
    test("Home's opening keeps its film's name in view on a phone held sideways at 24px default text", async ({
        page,
    }, info) => {
        await useHomeCatalogue(page, target.baseURL);
        await serveTopFilm(page);
        for (const viewport of [
            { width: 667, height: 375 },
            { width: 844, height: 390 },
        ]) {
            await page.setViewportSize(viewport);
            await page.goto("/");
            const main = page.getByRole("main");
            const name = main.getByRole("link", { name: topFilm, exact: true });
            await expect(name).toBeVisible();
            const [hero, credit, line] = await boxesAtOnce(page, [
                main.locator('[data-hero-presentation="full"]'),
                name,
                main.getByText("The demo needs no sign-up."),
            ]);
            expect(credit.top).toBeGreaterThanOrEqual(hero.top);
            expect(line.bottom).toBeLessThanOrEqual(hero.bottom);
        }
        await scanPage(page, info);
    });
}
