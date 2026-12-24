import type { Locator, Page } from "@playwright/test";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { signInAt } from "./film-log-fixture";
import { test, expect } from "./fixtures";
import {
    ancestor,
    boxesAtOnce,
    boxOf,
    overlaps,
    pageWidth,
    textLines,
} from "./page-geometry";
import { target } from "./target";
import { atTextSizes } from "./text-size";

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

/** waits until the place a notice comes to rest in is whole in the window. it slides in, so its own box moves first */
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
 * its text only where that leaves the text 9rem, and any other button stands under it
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
