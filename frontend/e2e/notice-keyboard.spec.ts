import type { Locator, Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import {
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { movieDetail } from "./catalogue";
import { film as filmId, signInAt } from "./film-log-fixture";
import { test, expect } from "./fixtures";
import { target } from "./target";
import { watchlistCard } from "./watchlist-cards-fixture";

test.skip(
    target.name !== "local",
    "The keyboard's way to a notice is checked before a merge, in the local stack",
);

type Record = ReturnType<typeof createMockUserMovieData>;

/** the notices showing at the window's foot, newest first */
function noticesAt(page: Page) {
    const region = page.getByRole("region", {
        name: /^Notifications, bottom-end/,
    });
    return {
        all: region.getByRole("status"),
        undo: region.getByRole("button", { name: /^Undo/ }),
        close: region.getByRole("button", { name: "Dismiss notification" }),
    };
}

const holdsFocus = (part: Locator) =>
    part.evaluate((element) => element.contains(document.activeElement));

/** saves a film's marks as the server does, and fails an Undo while `failUndo` is set */
async function serveSaves(
    page: Page,
    recordOf: (id: number) => Record,
    keep: (id: number, record: Record) => void,
) {
    const answers = { failUndo: false };
    await page.route(/\/api\/user-movie-data\/\d+$/, (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        const id = Number(
            new URL(route.request().url()).pathname.split("/").at(-1),
        );
        const {
            press: _press,
            undo,
            time_zone: _zone,
            ...changes
        } = route.request().postDataJSON() as Partial<Record> & {
            press?: true;
            undo?: true;
            time_zone?: string;
        };
        if (undo && answers.failUndo)
            return route.fulfill({ status: 409, json: { detail: "Refused" } });
        const before = recordOf(id);
        const record = { ...before, ...changes };
        if (changes.user_watched) {
            record.user_on_watchlist = false;
            record.user_next_up = false;
        }
        keep(id, record);
        return route.fulfill({ json: mockMovieSave(record, before) });
    });
    return answers;
}

/** opens Arrange over a Next Up of `count` films, all of them whole in its list */
async function openArrange(page: Page, count: number) {
    const films = Array.from({ length: count }, (_, index) =>
        watchlistCard(`Film ${index + 1}`, index + 1, true),
    );
    // the next reads of the list wait for this once it is set
    const list = { held: null as Promise<void> | null };
    await page.route("**/api/user-movie-data/movies?*", async (route) => {
        const ranked =
            new URL(route.request().url()).searchParams.get("sort") === "place";
        if (ranked) await list.held;
        await route.fulfill({
            json: createMockMoviePage(
                films.filter(
                    ({ user_movie_data }) =>
                        !!user_movie_data?.user_next_up === ranked,
                ),
            ),
        });
    });
    const answers = await serveSaves(
        page,
        (id) => films[id - 1].user_movie_data ?? createMockUserMovieData(),
        (id, record) => {
            films[id - 1] = { ...films[id - 1], user_movie_data: record };
        },
    );
    await signInAt(page, "/watchlist");
    await page
        .getByRole("region", { name: "Next Up", exact: true })
        .getByRole("button", { name: "Arrange", exact: true })
        .click();
    const dialog = page.getByRole("dialog", {
        name: "Arrange Next Up",
        exact: true,
    });
    const done = dialog.getByRole("button", { name: "Done", exact: true });
    await expect(done).toBeFocused();
    const removeButton = (id: number) =>
        dialog.getByRole("button", {
            name: `Move Film ${id} out of Next Up`,
            exact: true,
        });
    await expect(removeButton(count)).toBeVisible();
    /** removes a film by keyboard and waits for its row to go */
    const remove = async (id: number) => {
        await removeButton(id).focus();
        await page.keyboard.press("Enter");
        await expect(removeButton(id)).toHaveCount(0);
    };
    /** holds the list's next reads until the returned release */
    const holdReads = () => {
        const reply = gate();
        list.held = reply.wait;
        return () => {
            list.held = null;
            reply.release();
        };
    };
    return { dialog, done, removeButton, remove, holdReads, answers };
}

/** opens a phone's film pop-up on a film in Next Up, and marks it Watched, which shows a notice with Undo */
async function openPopupWithNotice(page: Page) {
    let record = createMockUserMovieData({
        tmdb_id: filmId,
        user_on_watchlist: true,
        user_next_up: true,
    });
    await page.route(`**/api/movies/${filmId}`, (route) =>
        route.fulfill({
            json: {
                ...movieDetail(filmId),
                poster_path: null,
                user_movie_data: record,
            },
        }),
    );
    await page.route(`**/api/user-movie-data/${filmId}/entries`, (route) =>
        route.fulfill({ json: { record, entries: [] } }),
    );
    await serveSaves(
        page,
        () => record,
        (_, next) => {
            record = next;
        },
    );
    await signInAt(page, `/movie/${filmId}`);
    await page.getByRole("button", { name: /^Your film:/ }).click();
    const popup = page.getByRole("dialog", { name: "Your film", exact: true });
    const watched = popup.getByRole("button", { name: "Watched", exact: true });
    await expect(watched).toBeFocused();
    await page.keyboard.press("Enter");
    const notices = noticesAt(page);
    await expect(notices.undo).toBeVisible();
    return {
        popup,
        watched,
        notices,
        close: popup.getByRole("button", { name: "Close", exact: true }),
    };
}

for (const { width, height } of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
])
    test.describe(`in Arrange at ${width}px`, () => {
        test.use({ viewport: { width, height } });

        test("Tab goes from its last control through the notices to its first, and Shift+Tab back", async ({
            page,
        }, info) => {
            const { dialog, done, removeButton, remove } = await openArrange(
                page,
                5,
            );
            const { all, undo } = noticesAt(page);
            await remove(2);
            await remove(3);
            await expect(undo).toHaveCount(2);

            const last = removeButton(5);
            await last.focus();
            const stops = [
                all.nth(0),
                undo.nth(0),
                all.nth(1),
                undo.nth(1),
                done,
            ];
            for (const stop of stops) {
                await page.keyboard.press("Tab");
                await expect(stop).toBeFocused();
            }
            for (const stop of [...stops.slice(0, -1).reverse(), last]) {
                await page.keyboard.press("Shift+Tab");
                await expect(stop).toBeFocused();
            }
            await page.keyboard.press("Tab");
            await expect(all.nth(0)).toBeFocused();
            await scanPage(page, info);
            await expect(dialog).toBeVisible();
        });

        test("Escape and Undo in a notice return focus to the control it came from", async ({
            page,
        }) => {
            const { dialog, done, removeButton, remove } = await openArrange(
                page,
                5,
            );
            const { all, undo } = noticesAt(page);
            await remove(2);
            await remove(3);

            // Escape leaves the notices showing
            await removeButton(5).focus();
            await page.keyboard.press("Tab");
            await expect(all.first()).toBeFocused();
            await page.keyboard.press("Escape");
            await expect(removeButton(5)).toBeFocused();
            await expect(undo).toHaveCount(2);
            await expect(dialog).toBeVisible();

            // with another notice showing
            await page.keyboard.press("Tab");
            await page.keyboard.press("Tab");
            await expect(undo.first()).toBeFocused();
            await page.keyboard.press("Enter");
            await expect(removeButton(3)).toBeVisible();
            await expect(removeButton(5)).toBeFocused();

            // with the Undo's own notice, and from the dialog's first control
            await done.focus();
            await page.keyboard.press("Shift+Tab");
            // the pressed notice can still be on its way out above the one that is left
            await expect(undo.last()).toBeFocused();
            await page.keyboard.press("Enter");
            await expect(removeButton(2)).toBeVisible();
            await expect(done).toBeFocused();

            // the notices that are left go in their own time
            await expect(all).toHaveCount(0, { timeout: 12_000 });
            await expect(done).toBeFocused();
            await expect(dialog).toBeVisible();
        });

        test("closing a failed Undo's notice returns focus to the control it came from", async ({
            page,
        }) => {
            const { dialog, removeButton, remove, answers } = await openArrange(
                page,
                4,
            );
            const { undo, close } = noticesAt(page);
            answers.failUndo = true;
            await remove(1);
            await removeButton(4).focus();
            await page.keyboard.press("Tab");
            await page.keyboard.press("Tab");
            await expect(undo).toBeFocused();
            await page.keyboard.press("Enter");
            await expect(close).toBeVisible();
            await expect(removeButton(4)).toBeFocused();

            for (let tab = 0; tab < 3; tab++) await page.keyboard.press("Tab");
            await expect(close).toBeFocused();
            await page.keyboard.press("Enter");
            await expect(close).toHaveCount(0);
            await expect(removeButton(4)).toBeFocused();
            await expect(dialog).toBeVisible();
        });

        test("the next film's control takes over when its film leaves while a notice has focus", async ({
            page,
        }) => {
            const { removeButton, remove, holdReads } = await openArrange(
                page,
                4,
            );
            const { all, undo } = noticesAt(page);
            await remove(1);
            const release = holdReads();
            await removeButton(4).focus();
            await page.keyboard.press("Enter");
            await expect(undo).toHaveCount(2);
            await page.keyboard.press("Tab");
            await expect(all.first()).toBeFocused();
            release();
            await expect(removeButton(4)).toHaveCount(0);
            await expect(all.first()).toBeFocused();
            await page.keyboard.press("Escape");
            await expect(removeButton(3)).toBeFocused();
        });

        test("focus goes on from a notice when removing the last film closes it", async ({
            page,
        }) => {
            const { dialog, removeButton, remove, holdReads } =
                await openArrange(page, 2);
            const { all, undo } = noticesAt(page);
            await remove(1);
            const release = holdReads();
            await removeButton(2).focus();
            await page.keyboard.press("Enter");
            await expect(undo).toHaveCount(2);
            await page.keyboard.press("Tab");
            await expect(all.first()).toBeFocused();
            release();
            await expect(dialog).toBeHidden();
            await expect(
                page.getByRole("button", { name: "Add a film to Next Up" }),
            ).toBeFocused();
        });

        test("Undo pressed with a mouse leaves focus where it was", async ({
            page,
        }) => {
            const { dialog, removeButton, remove } = await openArrange(page, 4);
            await remove(2);
            await expect(removeButton(3)).toBeFocused();
            await noticesAt(page).undo.click();
            await expect(removeButton(2)).toBeVisible();
            await expect(removeButton(3)).toBeFocused();
            await expect(dialog).toBeVisible();
        });
    });

test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("the film pop-up lets the keyboard into its notice and back", async ({
        page,
    }, info) => {
        const { popup, watched, close, notices } =
            await openPopupWithNotice(page);
        const { all, undo } = notices;
        await close.focus();
        const stops = [all, undo, watched];
        for (const stop of stops) {
            await page.keyboard.press("Tab");
            await expect(stop).toBeFocused();
        }
        for (const stop of [undo, all, close]) {
            await page.keyboard.press("Shift+Tab");
            await expect(stop).toBeFocused();
        }
        await page.keyboard.press("Tab");
        await expect(all).toBeFocused();
        await scanPage(page, info);

        await page.keyboard.press("Escape");
        await expect(close).toBeFocused();
        await expect(undo).toBeVisible();
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        await page.keyboard.press("Enter");
        await expect(watched).toHaveAttribute("aria-pressed", "false");
        await expect(close).toBeFocused();
        await expect(popup).toBeVisible();
    });

    test("widening the window from a notice hands focus to the film panel", async ({
        page,
    }) => {
        const { popup, close, notices } = await openPopupWithNotice(page);
        await close.focus();
        await page.keyboard.press("Tab");
        await expect(notices.all).toBeFocused();
        await page.setViewportSize({ width: 1280, height: 800 });
        await expect(popup).toBeHidden();
        await expect(
            page
                .getByRole("region", { name: "Your film", exact: true })
                .getByRole("button", { name: "Watched", exact: true }),
        ).toBeFocused();
    });

    test("the log dialog keeps the keyboard from a notice raised before it", async ({
        page,
    }) => {
        const { popup, notices } = await openPopupWithNotice(page);
        await popup.getByRole("button", { name: "Review or log" }).click();
        const log = page.getByRole("dialog", {
            name: "Review or log",
            exact: true,
        });
        await expect(log).toBeVisible();
        await expect.poll(() => holdsFocus(log)).toBe(true);
        for (let tab = 0; tab < 15; tab++) {
            await page.keyboard.press("Tab");
            expect(await holdsFocus(log)).toBe(true);
        }
        await expect(notices.undo).toBeVisible();
    });
});

test.describe("with touch", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test("Undo pressed by a finger leaves focus in Arrange", async ({
        page,
    }) => {
        const { dialog, removeButton } = await openArrange(page, 4);
        await removeButton(2).tap();
        await expect(removeButton(2)).toHaveCount(0);
        await noticesAt(page).undo.tap();
        await expect(removeButton(2)).toBeVisible();
        await expect.poll(() => holdsFocus(dialog)).toBe(true);
    });
});

test.describe("on a tablet", () => {
    test.use({ viewport: { width: 820, height: 1000 } });

    test("the film pop-up stays open as its notice's Undo is pressed by keyboard", async ({
        page,
    }) => {
        const { popup, watched, notices } = await openPopupWithNotice(page);
        await notices.undo.focus();
        await page.keyboard.press("Enter");
        await expect(watched).toHaveAttribute("aria-pressed", "false");
        await expect(popup).toBeVisible();
    });
});
