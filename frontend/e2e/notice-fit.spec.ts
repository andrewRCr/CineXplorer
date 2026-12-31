import type { Locator, Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { openLoggedFilm, signInAt } from "./film-log-fixture";
import { test, expect } from "./fixtures";
import {
    ancestor,
    boxesAtOnce,
    boxOf,
    footOf,
    overlaps,
    pageWidth,
    takesPresses,
    textLines,
    topOf,
} from "./page-geometry";
import { bottomBar, scrollPageBy } from "./phone-shell";
import { target } from "./target";
import { atTextSizes } from "./text-size";
import { watchlistCard } from "./watchlist-cards-fixture";

test.skip(
    target.name !== "local",
    "The notices' fit is checked before a merge, in the local stack",
);

type Marks = ReturnType<typeof createMockUserMovieData>;

const title = "Dune: Part Two";
const undoName = `Undo, ${title}`;

/** the notices at the window's foot, newest first */
const footNotices = (page: Page) =>
    page
        .getByRole("region", { name: /^Notifications, bottom-end/ })
        .getByRole("status");

/** waits until the place a notice comes to rest in is whole in the window. it slides in, so its own box moves first. */
async function expectWhole(notice: Locator) {
    const rest = () =>
        notice.evaluate((element) => {
            if (!(element instanceof HTMLElement) || !element.offsetParent)
                return { top: NaN, bottom: NaN, isWhole: false };
            // where the layout puts it, which the slide doesn't change
            const top =
                element.offsetParent.getBoundingClientRect().top +
                element.offsetTop;
            const bottom = top + element.offsetHeight;
            return { top, bottom, isWhole: top >= 0 && bottom <= innerHeight };
        });
    await expect.poll(rest).toMatchObject({ isWhole: true });
    return rest();
}

/** a film's marks after a save, with what else the server changes for it */
function saveMarks(before: Marks, changes: Partial<Marks>): Marks {
    const after = { ...before, ...changes };
    if (changes.user_favorite) after.user_liked = true;
    if (after.user_liked && !before.user_liked) after.user_watched = true;
    if (after.user_watched && !before.user_watched)
        after.user_on_watchlist = false;
    if (!after.user_watched) after.user_liked = false;
    if (!after.user_liked) after.user_favorite = false;
    if (changes.user_next_up) after.user_on_watchlist = true;
    if (!after.user_on_watchlist) after.user_next_up = false;
    return after;
}

/** answers a film's saves as the server does, or as a case sets */
async function serveMarks(page: Page, start: Partial<Marks> = {}) {
    const film = {
        marks: createMockUserMovieData(start),
        /** the server's reason to refuse every save while it is set */
        refusal: null as string | null,
        /** what the next save puts back, as a second press does */
        restores: null as Partial<Marks> | null,
    };
    await page.route("**/api/user-movie-data/1", (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        if (film.refusal)
            return route.fulfill({
                status: 409,
                json: { detail: film.refusal },
            });
        const {
            press: _press,
            undo: _undo,
            time_zone: _zone,
            ...changes
        } = route.request().postDataJSON() as Partial<Marks> & {
            press?: true;
            undo?: true;
            time_zone?: string;
        };
        const before = film.marks;
        const { restores } = film;
        film.marks = restores
            ? { ...before, ...changes, ...restores }
            : saveMarks(before, changes);
        film.restores = null;
        return route.fulfill({
            json: {
                ...mockMovieSave(film.marks, before),
                reversed: !!restores,
            },
        });
    });
    return film;
}

/** signs in on Explore, with one film whose marks are pressed by keyboard and others that never are */
async function openFilm(page: Page, start?: Partial<Marks>) {
    const film = await serveMarks(page, start);
    const listed = moviePage(1, 39);
    await page.route("**/api/movies/browse?*", (route) =>
        route.fulfill({
            json: {
                ...listed,
                results: [
                    createMockMovieListItem({
                        tmdb_id: 1,
                        title,
                        poster_path: null,
                        user_movie_data: film.marks,
                    }),
                    ...listed.results.slice(1),
                ],
            },
        }),
    );
    await signInAt(page, "/browse");
    const card = page.getByRole("article", { name: title, exact: true });
    await expect(card).toBeVisible();
    return {
        film,
        press: (mark: "Watched" | "Like" | "Watchlist" | "Next Up") =>
            card
                .getByRole("button", {
                    name: mark === "Next Up" ? `Add ${title} to Next Up` : mark,
                    exact: true,
                })
                .press("Enter"),
    };
}

/** the open notices at the window's foot, newest first, each with the height it is laid out at */
const showing = (page: Page) =>
    footNotices(page).evaluateAll((notices) =>
        notices.flatMap((notice) =>
            notice instanceof HTMLElement && notice.dataset.state === "open"
                ? [{ id: notice.id, height: notice.offsetHeight }]
                : [],
        ),
    );

type Shown = Awaited<ReturnType<typeof showing>>[number];

/** waits for a notice that wasn't among these, which is then the newest */
async function arrival(page: Page, earlier: Shown[]) {
    const known = earlier.map(({ id }) => id);
    await expect
        .poll(async () => {
            const [newest] = await showing(page);
            return !!newest?.height && !known.includes(newest.id);
        })
        .toBe(true);
    const [newest] = await showing(page);
    return newest;
}

// the space between two notices
const between = 16;

/** those of these notices, newest first, that stay once the oldest have left half the window to the rest */
function staying(arrived: Shown[], height: number, waiting?: string) {
    const kept = [...arrived];
    const stack = () =>
        kept.reduce((sum, notice) => sum + notice.height + between, -between);
    for (const oldest of arrived.slice(1).reverse())
        if (stack() > height / 2 && oldest.id !== waiting)
            kept.splice(kept.indexOf(oldest), 1);
    return kept.map(({ id }) => id);
}

const idsShowing = async (page: Page) =>
    (await showing(page)).map(({ id }) => id);

/** the newest notice, once it is the one that starts with these words */
async function newestNotice(page: Page, words: string) {
    const notice = footNotices(page).first();
    await expect(notice).toHaveAccessibleName(words);
    await expectWhole(notice);
    return notice;
}

/** a notice's block of text, which has no role or name of its own */
const textOf = (notice: Locator, words: string) =>
    ancestor(notice.getByText(words, { exact: true }));

/** how many lines a block of text is drawn on */
const lineCount = async (text: Locator) =>
    new Set((await textLines(text)).map(({ top }) => Math.round(top))).size;

/**
 * a notice is as wide as the window less its margins, up to 24rem, with all it holds inside it. "Undo" stands beside
 * its text only where that leaves the text 9rem, and any other button stands under it.
 */
async function expectNoticeFits(
    page: Page,
    words: string,
    button: string | null,
    size: number,
) {
    const notice = await newestNotice(page, words);
    const text = textOf(notice, words);
    const close = notice.getByRole("button", { name: "Dismiss notification" });
    const action = button
        ? notice.getByRole("button", { name: button, exact: true })
        : null;
    let beside = false;
    await expect(async () => {
        const [shown, room, block, pressed] = await boxesAtOnce(page, [
            notice,
            ancestor(text),
            text,
            action ?? text,
        ]);
        const across = await pageWidth(page);
        expect(shown.left).toBeGreaterThanOrEqual(0);
        expect(shown.right).toBeLessThanOrEqual(across);
        expect(shown.right - shown.left).toBeCloseTo(
            Math.min(across - 2 * size, 24 * size),
            0,
        );
        for (const part of [block, pressed]) {
            expect(part.left).toBeGreaterThan(shown.left);
            expect(part.right).toBeLessThan(shown.right);
            expect(part.top).toBeGreaterThan(shown.top);
            expect(part.bottom).toBeLessThan(shown.bottom);
        }
        if (await close.count()) {
            const [corner] = await boxesAtOnce(page, [close]);
            expect(overlaps(corner, block)).toBe(false);
            expect(overlaps(corner, pressed)).toBe(false);
        }
        if (!action) return;
        expect(overlaps(block, pressed)).toBe(false);
        beside = pressed.left >= block.right;
        const left =
            room.right -
            room.left -
            (pressed.right - pressed.left) -
            0.75 * size;
        // half a pixel either way is the browser's own rounding
        if (Math.abs(left - 9 * size) > 0.5)
            expect(beside).toBe(button === undoName && left > 9 * size);
        if (!beside) expect(pressed.top).toBeGreaterThanOrEqual(block.bottom);
    }).toPass({ timeout: 5000 });
    for (const line of await textLines(text)) {
        const { x, width } = await boxOf(text);
        expect(line.left).toBeGreaterThanOrEqual(x - 1);
        expect(line.right).toBeLessThanOrEqual(x + width + 1);
    }
    return { notice, beside };
}

for (const { size, test } of atTextSizes(16, 20, 24))
    for (const { width, height } of [
        { width: 320, height: 640 },
        { width: 1280, height: 800 },
    ])
        test(`a notice fits a ${width}px window, and its button leaves its text room, at ${size}px text`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width, height });
            const { film, press } = await openFilm(page);
            const isWide = width === 1280;

            await press("Watchlist");
            const added = await expectNoticeFits(
                page,
                "Added to watchlist.",
                undoName,
                size,
            );
            if (isWide || size > 16) expect(added.beside).toBe(isWide);
            const undo = added.notice.getByRole("button", { name: undoName });
            const borders = await undo.evaluate((button) => {
                const style = getComputedStyle(button);
                return [
                    style.borderTopColor,
                    style.borderRightColor,
                    style.borderBottomColor,
                    style.borderLeftColor,
                ];
            });
            expect(new Set(borders).size).toBe(1);
            await scanPage(page, info);

            await press("Like");
            await expectNoticeFits(page, "Liked.", undoName, size);

            film.restores = { user_watched: false, user_on_watchlist: true };
            await press("Like");
            await expectNoticeFits(
                page,
                "Like removed.",
                "Don't restore",
                size,
            );

            film.refusal = "Refused";
            await press("Like");
            await expectNoticeFits(
                page,
                "Couldn't save your changes.",
                null,
                size,
            );
            film.refusal = null;
            await press("Watchlist");
            const removed = await newestNotice(page, "Removed from watchlist.");
            film.refusal = "Refused";
            await removed.getByRole("button", { name: undoName }).click();
            await expectNoticeFits(
                page,
                "Couldn't update your watchlist.",
                "Try again",
                size,
            );
            await scanPage(page, info);
        });

for (const { size, test } of atTextSizes(12, 14))
    test(`a notice's close button is at least 24px tall at ${size}px text`, async ({
        page,
    }, info) => {
        const { film, press } = await openFilm(page);
        await press("Watchlist");
        const added = await newestNotice(page, "Added to watchlist.");
        film.refusal = "Refused";
        await added.getByRole("button", { name: undoName }).click();
        const failed = await newestNotice(
            page,
            "Couldn't update your watchlist.",
        );
        const { width, height } = await boxOf(
            failed.getByRole("button", { name: "Dismiss notification" }),
        );
        expect(height).toBeGreaterThanOrEqual(24);
        expect(width).toBeGreaterThanOrEqual(24);
        await scanPage(page, info);
    });

/**
 * presses a notice's close button, a moment after a newer notice's if one is given. gives how far the button takes a
 * press above the notice and to its right, and the sides of the button where another press there met the page, in each
 * frame before the notice was gone. `alone` counts the frames after the newer one had gone.
 */
async function closeTwice(notice: Locator, newer?: Locator) {
    const closeOf = (from: Locator) =>
        from
            .getByRole("button", { name: "Dismiss notification" })
            .elementHandle();
    const buttons = {
        close: await closeOf(notice),
        first: newer ? await closeOf(newer) : null,
    };
    return notice.evaluate(async (element, { close, first }) => {
        if (!(close instanceof HTMLElement))
            throw new Error("Expected a close button");
        await Promise.allSettled(
            element.getAnimations().map(({ finished }) => finished),
        );
        const { left, top, right, bottom } = close.getBoundingClientRect();
        const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
        const edge = (across: number, down: number) => {
            const at = (reach: number) => ({
                x: middle.x + across * reach,
                y: middle.y + down * reach,
            });
            const taken = ({ x, y }: { x: number; y: number }) =>
                close.contains(document.elementFromPoint(x, y));
            let reach = 0;
            while (taken(at(reach + 0.5))) reach += 0.5;
            return at(reach);
        };
        const sides = {
            top: edge(0, -1),
            right: edge(1, 0),
            bottom: edge(0, 1),
            left: edge(-1, 0),
        };
        const box = element.getBoundingClientRect();
        const past = {
            top: box.top - sides.top.y,
            right: sides.right.x - box.right,
        };
        if (first instanceof HTMLElement) {
            first.click();
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        close.click();
        const frames: string[][] = [];
        let alone = 0;
        while (element.isConnected) {
            if (element.getAttribute("data-state") === "closed") {
                if (first && !first.isConnected) alone++;
                frames.push(
                    Object.entries(sides).flatMap(([side, { x, y }]) =>
                        element.contains(document.elementFromPoint(x, y))
                            ? []
                            : [side],
                    ),
                );
            }
            await new Promise(requestAnimationFrame);
        }
        return { past, frames, alone };
    }, buttons);
}

// at 12px text the button reaches furthest past its notice
for (const { size, test } of atTextSizes(12, 16))
    test(`a second press on a leaving notice's close button doesn't reach the page at ${size}px text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const { film, press } = await openFilm(page);
        await press("Watchlist");
        const added = await newestNotice(page, "Added to watchlist.");
        film.refusal = "Refused";
        await added.getByRole("button", { name: undoName }).click();
        const failed = await newestNotice(
            page,
            "Couldn't update your watchlist.",
        );
        await scanPage(page, info);
        const { past, frames } = await closeTwice(failed);
        // larger text makes the notice's own room for the button larger too
        if (size <= 16) {
            expect(past.top).toBeGreaterThan(5);
            expect(past.right).toBeGreaterThan(5);
        }
        expect(frames.length).toBeGreaterThan(1);
        expect(frames.filter((missed) => missed.length)).toEqual([]);
    });

for (const reducedMotion of ["no-preference", "reduce"] as const)
    test(`a leaving notice keeps its place as a newer one goes, with ${reducedMotion === "reduce" ? "reduced" : "full"} motion`, async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion });
        await page.setViewportSize({ width: 390, height: 844 });
        await openFilm(page);
        // two films, since a film's newer notice takes the place of its last
        await page.route(/\/api\/user-movie-data\/[12]$/, (route) => {
            if (route.request().postDataJSON().undo)
                return route.fulfill({
                    status: 409,
                    json: { detail: "Refused" },
                });
            const { pathname } = new URL(route.request().url());
            const before = createMockUserMovieData({
                tmdb_id: Number(pathname.split("/").at(-1)),
            });
            const after = { ...before, user_on_watchlist: true };
            return route.fulfill({
                json: { ...mockMovieSave(after, before), reversed: false },
            });
        });
        const refused = footNotices(page).and(
            page.getByRole("status", {
                name: "Couldn't update your watchlist.",
            }),
        );
        for (const [index, name] of [title, "Movie 2"].entries()) {
            await page
                .getByRole("article", { name, exact: true })
                .getByRole("button", { name: "Watchlist", exact: true })
                .press("Enter");
            await page
                .getByRole("button", { name: `Undo, ${name}`, exact: true })
                .click();
            await expect(refused).toHaveCount(index + 1);
            // the stack comes to rest once the notice with Undo has gone from it
            await expect(footNotices(page)).toHaveCount(index + 1);
        }
        const [newer, older] = [refused.first(), refused.last()];
        const { frames, alone } = await closeTwice(older, newer);
        expect(alone).toBeGreaterThan(1);
        expect(frames.filter((missed) => missed.length)).toEqual([]);
    });

test.describe("in a window 360px wide", () => {
    test.use({ viewport: { width: 360, height: 780 } });

    test("a press with one further effect or none takes two lines at most, and anything longer three", async ({
        page,
    }, info) => {
        const { film, press } = await openFilm(page);
        const expectLines = async (
            words: string,
            description: string,
            most: number,
        ) => {
            const notice = await newestNotice(page, words);
            await expect(notice).toHaveAccessibleDescription(description);
            expect(
                await lineCount(textOf(notice, words)),
                `${words} ${description}`,
            ).toBeLessThanOrEqual(most);
        };

        await press("Next Up");
        await expectLines("Added to Next Up.", "Also on your watchlist.", 2);
        await press("Watched");
        await expectLines("Watched.", "Off your watchlist.", 2);
        film.refusal = "Clear the rating and delete this film's entries first.";
        await press("Watched");
        await expectLines("Couldn't change Watched.", film.refusal, 3);
        await scanPage(page, info);
        film.refusal = null;
        // another tab made the film a favorite
        film.marks = { ...film.marks, user_liked: true, user_favorite: true };
        await press("Watched");
        await expectLines("Not watched.", "Like and favorite removed.", 2);
        await press("Watchlist");
        await expectLines("Added to watchlist.", "", 2);
        await press("Like");
        await expectLines("Liked.", "Marked watched, off your watchlist.", 3);
    });

    test("an add to Favorites that changes three more marks takes three lines at most", async ({
        page,
    }, info) => {
        const film = await serveMarks(page, { user_on_watchlist: true });
        await page.route("**/api/user-movie-data/movies?*", (route) => {
            const { searchParams } = new URL(route.request().url());
            return route.fulfill({
                json: createMockMoviePage(
                    searchParams.get("favorite") === "false"
                        ? [
                              createMockMovieListItem({
                                  tmdb_id: 1,
                                  title,
                                  poster_path: null,
                                  user_movie_data: film.marks,
                              }),
                          ]
                        : [],
                ),
            });
        });
        await signInAt(page, "/library");
        await page
            .getByRole("combobox", { name: "Add a film to Favorites" })
            .click();
        await page.getByRole("option", { name: title }).click();
        const notice = await newestNotice(page, "Added to Favorites.");
        await expect(notice).toHaveAccessibleDescription(
            "Marked watched, off your watchlist, liked.",
        );
        await expect(
            notice.getByRole("button", { name: undoName }),
        ).toBeVisible();
        expect(
            await lineCount(textOf(notice, "Added to Favorites.")),
        ).toBeLessThanOrEqual(3);
        await scanPage(page, info);
    });
});

// each press shows a notice with Undo, some in more words than others
const round = ["Watchlist", "Like", "Watched"] as const;

for (const { size, test } of atTextSizes(16, 24))
    for (const { width, height } of [
        { width: 320, height: 640 },
        { width: 390, height: 844 },
        { width: 844, height: 390 },
        { width: 1280, height: 800 },
        { width: 1920, height: 1080 },
    ])
        test(`the oldest notices leave once they fill half a ${width}×${height} window, and the newest shows whole, at ${size}px text`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width, height });
            const { press } = await openFilm(page);
            const arrived: Shown[] = [];
            for (const mark of [...round, ...round]) {
                await press(mark);
                arrived.unshift(await arrival(page, arrived));
                await expectWhole(footNotices(page).first());
                await expect
                    .poll(() => idsShowing(page))
                    .toEqual(staying(arrived, height));
            }
            // where half the window holds them all, none has left before its time
            if (width === 1920 && size === 16)
                expect(await idsShowing(page)).toHaveLength(6);
            await scanPage(page, info);
        });

test("a notice that waits to be closed stays as others leave", async ({
    page,
}, info) => {
    const height = 844;
    await page.setViewportSize({ width: 390, height });
    const { film, press } = await openFilm(page);
    await press("Watchlist");
    const added = await newestNotice(page, "Added to watchlist.");
    film.refusal = "Refused";
    await added.getByRole("button", { name: undoName }).click();
    await newestNotice(page, "Couldn't update your watchlist.");
    await expect.poll(() => showing(page)).toHaveLength(1);
    const [waiting] = await showing(page);
    film.refusal = null;

    const arrived = [waiting];
    for (const mark of ["Like", "Watched", ...round, "Watchlist"] as const) {
        await press(mark);
        arrived.unshift(await arrival(page, arrived));
        await expect
            .poll(() => idsShowing(page))
            .toEqual(staying(arrived, height, waiting.id));
    }
    expect((await showing(page)).length).toBeLessThan(arrived.length);
    await expectWhole(footNotices(page).first());
    await scanPage(page, info);
});

test("a notice that leaves for another while it has focus returns focus to the dialog's control", async ({
    page,
}, info) => {
    // half of this window holds two of these notices
    await page.setViewportSize({ width: 844, height: 390 });
    const films = Array.from({ length: 5 }, (_, index) =>
        watchlistCard(`Film ${index + 1}`, index + 1, true),
    );
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const { searchParams } = new URL(route.request().url());
        const ranked = searchParams.get("sort") === "place";
        return route.fulfill({
            json: createMockMoviePage(
                films.filter(
                    ({ user_movie_data }) =>
                        !!user_movie_data?.user_next_up === ranked,
                ),
            ),
        });
    });
    const third = gate();
    await page.route(/\/api\/user-movie-data\/\d+$/, async (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        const id = Number(
            new URL(route.request().url()).pathname.split("/").at(-1),
        );
        if (id === 3) await third.wait;
        const before = films[id - 1].user_movie_data;
        const record = createMockUserMovieData({
            ...before,
            user_next_up: false,
        });
        films[id - 1] = { ...films[id - 1], user_movie_data: record };
        return route.fulfill({ json: mockMovieSave(record, before) });
    });
    await signInAt(page, "/watchlist");
    await page
        .getByRole("region", { name: "Next Up", exact: true })
        .getByRole("button", { name: "Arrange", exact: true })
        .click();
    const dialog = page.getByRole("dialog", {
        name: "Arrange Next Up",
        exact: true,
    });
    const removeButton = (id: number) =>
        dialog.getByRole("button", {
            name: `Move Film ${id} out of Next Up`,
            exact: true,
        });
    const undo = (id: number) =>
        page.getByRole("button", { name: `Undo, Film ${id}`, exact: true });
    for (const id of [1, 2]) {
        await removeButton(id).press("Enter");
        await expect(removeButton(id)).toHaveCount(0);
        await expect(undo(id)).toBeVisible();
    }
    await removeButton(3).press("Enter");
    // from the last control: the newer notice, its Undo, and then the older notice and its Undo
    await removeButton(5).focus();
    for (let stop = 0; stop < 4; stop++) await page.keyboard.press("Tab");
    await expect(undo(1)).toBeFocused();
    third.release();
    await expect(undo(3)).toBeVisible();
    await expect(undo(1)).toHaveCount(0);
    await expect(undo(2)).toBeVisible();
    await expect(removeButton(5)).toBeFocused();
    await expect(dialog).toBeVisible();
    await scanPage(page, info);
});

for (const { size, test } of atTextSizes(16, 24)) {
    for (const [width, height] of [
        [320, 640],
        [390, 664],
        [390, 844],
        [412, 732],
        [430, 740],
        [844, 390],
        [1280, 720],
    ])
        for (const [what, name, open, path, status, words] of [
            [
                "edit",
                "Edit entry",
                "Edit entry 1, May 4, 2024",
                "**/api/user-movie-data/1/entries/*",
                409,
                "This review was changed elsewhere.",
            ],
            [
                "new log",
                "Review or log",
                "Review or log",
                "**/api/user-movie-data/1/entries",
                502,
                "Couldn't confirm the save.",
            ],
        ] as const)
            test(`a failed ${what}'s notice leaves Save free to press again in ${width}×${height} at ${size}px text`, async ({
                page,
            }) => {
                await page.setViewportSize({ width, height });
                await openLoggedFilm(page);
                let saves = 0;
                await page.route(path, (route) => {
                    if (route.request().method() === "GET")
                        return route.fallback();
                    saves++;
                    return route.fulfill({
                        status,
                        json: { detail: "This review was changed elsewhere." },
                    });
                });
                // below `lg`, 64 times the text size, a new log opens from the film's pop-up
                if (what === "new log" && width < 64 * size)
                    await page
                        .getByRole("button", { name: /^Your film: / })
                        .click();
                await page
                    .getByRole("button", { name: open, exact: true })
                    .click();
                const dialog = page.getByRole("dialog", { name, exact: true });
                const review = dialog.getByRole("textbox", { name: "Review" });
                await expect(review).toBeEnabled();
                await review.fill(`A review that fails with ${status}.`);
                const save = dialog.getByRole("button", {
                    name: "Save",
                    exact: true,
                });
                await save.click();
                await newestNotice(page, words);
                await expect(save).toBeEnabled();
                await save.scrollIntoViewIfNeeded();
                await expect.poll(() => takesPresses(save)).toBe(true);
                await save.click();
                await expect.poll(() => saves).toBe(2);
                await expect(save).toBeEnabled();
            });
}

/** follows an email's link while signed in, whose notice shows at the top of the page. Home opens soon after. */
async function raisePriorityNotice(page: Page) {
    // a refusal of what Home reads would sign this made-up visitor out and load the page again
    await page.route(/\/api\/user-movie-data\/(movies|entries)\?/, (route) =>
        route.fulfill({ json: createMockMoviePage([]) }),
    );
    await page.route("**/api/verify-email/", (route) =>
        route.fulfill({ json: { email: "reader@example.com" } }),
    );
    await page.evaluate(() => {
        history.pushState({}, "", "/login?verify=fixture-key");
        dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.getByRole("button", { name: "Complete verification" }).click();
    const verified = page
        .getByRole("region", { name: /^Notifications, top-end/ })
        .getByRole("status", { name: "Email verified." });
    await expect(verified).toBeVisible();
    return verified;
}

test("the notices at the top of the page and at its foot are counted apart", async ({
    page,
}, info) => {
    // half of this window holds two notices, and not three
    await page.setViewportSize({ width: 844, height: 390 });
    const { press } = await openFilm(page);
    const verified = await raisePriorityNotice(page);
    // under the pointer it keeps its time
    await verified.hover();
    await page.goBack();
    await press("Watchlist");
    const first = await arrival(page, []);
    await press("Watchlist");
    const second = await arrival(page, [first]);
    await newestNotice(page, "Removed from watchlist.");
    expect(await idsShowing(page)).toEqual([second.id, first.id]);
    await expect(verified).toBeInViewport({ ratio: 1 });
    const three = first.height + second.height + (await boxOf(verified)).height;
    expect(three + 2 * between).toBeGreaterThan(390 / 2);
    await scanPage(page, info);
});

// a notice is too tall for this window only at the largest text, so a size added to a run is left out
for (const { size, test } of atTextSizes(24).slice(0, 1))
    test(`a notice too tall for the room above the bottom bar shows whole, over the bar, at ${size}px text`, async ({
        page,
    }, info) => {
        const height = 240;
        await page.setViewportSize({ width: 320, height });
        const { press } = await openFilm(page);
        await press("Watchlist");
        await newestNotice(page, "Added to watchlist.");
        await press("Like");
        const { bottom } = await expectWhole(
            await newestNotice(page, "Liked."),
        );
        // the open bar's top edge, whether or not the page's scroll has folded it
        expect(bottom).toBeGreaterThan(height - (3 * size + 24));
        await scanPage(page, info);
    });

for (const { width, height } of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
])
    test(`a notice rests near the foot of a ${width}px window, and above back to top while that shows`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height });
        const { press } = await openFilm(page);
        await press("Watchlist");
        const notice = await newestNotice(page, "Added to watchlist.");
        const isWide = width === 1280;
        const foot = isWide ? height - 24 : (await topOf(bottomBar(page))) - 12;
        await expect.poll(() => footOf(notice)).toBe(foot);

        await scrollPageBy(page, 900);
        const backToTop = page.getByRole("button", {
            name: "Scroll to top",
            exact: true,
        });
        await expect(backToTop).toBeVisible();
        // a narrow window's button moves as the bars fold, and its notice keeps clear of where it is over the open bar
        const button = isWide ? await topOf(backToTop) : foot - 48;
        await expect.poll(() => footOf(notice)).toBe(button - 12);
        await scanPage(page, info);
    });

test("a priority notice rests at the top of a wide window", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openFilm(page);
    const verified = await raisePriorityNotice(page);
    await expect.poll(() => topOf(verified)).toBe(65 + 16);
    await expect(page).toHaveURL("/");
    await scanPage(page, info);
});
