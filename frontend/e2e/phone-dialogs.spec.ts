import type { Locator, Page, TestInfo } from "@playwright/test";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { film, openLoggedFilm, signInAt } from "./film-log-fixture";
import { expect } from "./fixtures";
import {
    backdropOf,
    boxOf,
    dialogParts,
    overlaps,
    textLines,
    type Rect,
} from "./page-geometry";
import { atTextSizes } from "./text-size";
import { watchlistCard } from "./watchlist-cards-fixture";

/** one state of a dialog, reached from the state before it in its group */
type DialogState = {
    name: string;
    dialog: Locator;
    /** the widest the dialog gets, in pixels */
    maxWidth: number;
    /** its left, top, width and height at 16px text in a window of 820×1180 */
    wide: [number, number, number, number];
    /** opens the dialog, or with `changes` changes what the open one holds */
    reach: () => Promise<void>;
    changes?: true;
    /** checks what only this state shows, in a phone's layout */
    check?: () => Promise<void>;
};

const room = 16;

/** answers a path when `release` is called */
async function holdReply(page: Page, path: string, status: number, json = {}) {
    const reply = gate();
    await page.route(path, async (route) => {
        await reply.wait;
        await route.fulfill({ status, json });
    });
    return reply.release;
}

/** the dialogs a film's log opens. "Discard your review?" and "Still saving your review" open over the log dialog. */
async function logDialogs(page: Page, size: number): Promise<DialogState[]> {
    await openLoggedFilm(page);
    await holdReply(page, `**/api/user-movie-data/${film}/entries/*`, 503);
    const press = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
    const log = page.getByRole("dialog", { name: "Edit entry", exact: true });
    const date = log.getByLabel("Date watched", { exact: true });
    const turnDate = async (on: boolean) => {
        await log.getByRole("switch", { name: "Watched on" }).press("Space");
        await expect(date).toBeVisible({ visible: on });
    };
    const logDialog = { dialog: log, maxWidth: 560 };
    const question = (name: string, buttons: [string, string]) => {
        const dialog = page.getByRole("alertdialog", { name, exact: true });
        return {
            name,
            dialog,
            maxWidth: 28 * size,
            check: async () => {
                const { left, right } = await edgesOf(dialog);
                const boxes = [];
                for (const name of buttons)
                    boxes.push(
                        await edgesOf(
                            dialog.getByRole("button", { name, exact: true }),
                        ),
                    );
                expect
                    .soft(Math.min(...boxes.map((box) => box.left)), "buttons")
                    .toBeGreaterThanOrEqual(left + room);
                expect
                    .soft(Math.max(...boxes.map((box) => box.right)), "buttons")
                    .toBeCloseTo(right - room, 0);
            },
        };
    };
    return [
        {
            ...question("Delete this entry?", ["Cancel", "Delete"]),
            wide: [186, 488, 448, 204],
            reach: () => press("Delete entry 1, May 4, 2024"),
        },
        {
            ...logDialog,
            name: "The log dialog without a date",
            wide: [130, 314, 560, 552],
            reach: async () => {
                await press("Cancel");
                await press("Edit entry 2, undated");
                await expect(date).toBeHidden();
            },
        },
        {
            ...logDialog,
            name: "The log dialog given a date",
            wide: [130, 273, 560, 634],
            changes: true,
            reach: () => turnDate(true),
        },
        {
            ...logDialog,
            name: "The log dialog with a date",
            wide: [130, 273, 560, 634],
            reach: async () => {
                await press("Cancel");
                await press("Edit entry 1, May 4, 2024");
                await expect(date).toBeVisible();
            },
            check: async () => {
                if (size < 24 || page.viewportSize()?.height !== 640) return;
                const { hidden } = await dialogParts(log);
                expect.soft(hidden, "form to scroll to").toBeGreaterThan(room);
            },
        },
        {
            ...logDialog,
            name: "The log dialog with its date turned off",
            wide: [130, 314, 560, 552],
            changes: true,
            reach: () => turnDate(false),
        },
        {
            ...logDialog,
            name: "The log dialog without a date, opened again",
            wide: [130, 314, 560, 552],
            reach: async () => {
                await press("Cancel");
                await press("Edit entry 2, undated");
                await expect(date).toBeHidden();
            },
        },
        {
            ...logDialog,
            name: "The log dialog with a date turned on",
            wide: [130, 273, 560, 634],
            changes: true,
            reach: () => turnDate(true),
        },
        {
            ...logDialog,
            name: "The log dialog with that date turned off again",
            wide: [130, 314, 560, 552],
            changes: true,
            reach: () => turnDate(false),
        },
        {
            ...question("Discard your review?", ["Keep editing", "Discard"]),
            wide: [186, 498, 448, 184],
            reach: async () => {
                await log
                    .getByRole("textbox", { name: "Review", exact: true })
                    .fill("Better than I remembered.");
                await page.keyboard.press("Escape");
            },
        },
        {
            ...question("Still saving your review", ["Keep open", "Close"]),
            wide: [186, 498, 448, 184],
            reach: async () => {
                await press("Keep editing");
                await press("Save");
                const saving = log.getByRole("button", { name: "Saving…" });
                await expect(saving).toBeVisible();
                const { left, right } = await edgesOf(log);
                const cancel = log.getByRole("button", { name: "Cancel" });
                expect
                    .soft((await edgesOf(cancel)).left, "Cancel, saving")
                    .toBeGreaterThanOrEqual(left + room);
                expect
                    .soft((await edgesOf(saving)).right, "Saving…")
                    .toBeLessThanOrEqual(right - room);
                await press("Close");
            },
        },
    ];
}

/** a finished email or password dialog closes by itself after 1.5 seconds, too soon to be read */
async function keepFinishedDialogs(page: Page) {
    await page.addInitScript(() => {
        const wait = window.setTimeout.bind(window);
        const longer = (run: () => void, delay?: number) =>
            wait(run, delay === 1500 ? 60000 : delay);
        // Node's types, which the specs also see, give the timer a member no browser has
        window.setTimeout = longer as typeof window.setTimeout;
    });
}

async function emailDialogs(page: Page): Promise<DialogState[]> {
    await keepFinishedDialogs(page);
    const path = "**/api/verify-email/";
    const answer = await holdReply(page, path, 200, {
        message: "Email verified successfully!",
        email: "viewer@example.com",
    });
    const waiting = page.getByRole("dialog", {
        name: "Verify your email",
        exact: true,
    });
    const verify = () =>
        waiting.getByRole("button", { name: "Complete verification" }).click();
    return [
        {
            name: "The email dialog waiting",
            dialog: waiting,
            maxWidth: 400,
            wide: [210, 160, 400, 260],
            reach: async () => {
                await page.goto("/login?verify=first-key");
            },
        },
        {
            name: "The email dialog verifying",
            dialog: waiting,
            maxWidth: 400,
            wide: [210, 160, 400, 152],
            changes: true,
            reach: async () => {
                await verify();
                await expect(
                    waiting.getByText("Verifying your email..."),
                ).toBeVisible();
            },
        },
        {
            name: "The email dialog done",
            dialog: waiting,
            maxWidth: 400,
            wide: [210, 160, 400, 136],
            changes: true,
            reach: async () => {
                answer();
                await expect(
                    waiting.getByText("Email verified successfully!"),
                ).toBeVisible();
            },
        },
        {
            name: "The email dialog opened again",
            dialog: waiting,
            maxWidth: 400,
            wide: [210, 160, 400, 260],
            reach: async () => {
                await page.goto("/login?verify=second-key");
            },
        },
        {
            name: "The email dialog failed",
            dialog: page.getByRole("dialog", {
                name: "Verification failed",
                exact: true,
            }),
            maxWidth: 400,
            wide: [210, 160, 400, 252],
            changes: true,
            reach: async () => {
                await page.route(path, (route) =>
                    route.fulfill({
                        status: 400,
                        json: {
                            error: "This verification link is invalid or has expired. Please request a new one.",
                        },
                    }),
                );
                await verify();
            },
        },
    ];
}

async function passwordDialogs(page: Page): Promise<DialogState[]> {
    await keepFinishedDialogs(page);
    const path = "**/_allauth/browser/v1/auth/password/reset";
    const answer = await holdReply(page, path, 401);
    const form = page.getByRole("dialog", {
        name: "Set new password",
        exact: true,
    });
    const password = form.getByLabel("New password", { exact: true });
    const confirmation = form.getByLabel("Confirm password", { exact: true });
    const submit = form.getByRole("button", { name: "Reset password" });
    const send = async () => {
        await password.fill("Not-a-real-password!");
        await confirmation.fill("Not-a-real-password!");
        await submit.click();
    };
    /** checks that the messages under the fields don't lie over what follows them */
    const keepsClear = (messages: Locator[]) => async () => {
        const next = [
            await linesOf(form.getByText("Confirm password")),
            [await edgesOf(confirmation)],
            [await edgesOf(submit)],
        ].flat();
        for (const message of messages)
            expect
                .soft(
                    (await linesOf(message)).filter((line) =>
                        next.some((box) => overlaps(line, box)),
                    ),
                    `${await message.innerText()}: lines over what is under it`,
                )
                .toEqual([]);
    };
    const messages = [
        form.getByText("Password must be at least 8 characters"),
        form.getByText("Please confirm your password"),
    ];
    const refused = form.getByText(
        "This password is too common. This password is entirely numeric.",
    );
    return [
        {
            name: "The password dialog's form",
            dialog: form,
            maxWidth: 400,
            wide: [210, 160, 400, 432],
            reach: async () => {
                await page.goto("/login?reset=first-key");
            },
        },
        {
            name: "The password dialog's form with its longest messages",
            dialog: form,
            maxWidth: 400,
            wide: [210, 160, 400, 432],
            changes: true,
            reach: async () => {
                await password.fill("short");
                await submit.click();
                for (const message of messages)
                    await expect(message).toBeVisible();
            },
            check: keepsClear(messages),
        },
        {
            name: "The password dialog sending",
            dialog: form,
            maxWidth: 400,
            wide: [210, 160, 400, 152],
            changes: true,
            reach: async () => {
                await send();
                await expect(
                    form.getByText("Resetting your password..."),
                ).toBeVisible();
            },
        },
        {
            name: "The password dialog done",
            dialog: form,
            maxWidth: 400,
            wide: [210, 160, 400, 168],
            changes: true,
            reach: async () => {
                answer();
                await expect(
                    form.getByText("Password reset successfully!"),
                ).toBeVisible();
            },
        },
        {
            name: "The password dialog opened again",
            dialog: form,
            maxWidth: 400,
            wide: [210, 160, 400, 432],
            reach: async () => {
                await page.goto("/login?reset=second-key");
            },
        },
        {
            name: "The password dialog's form with a refused password",
            dialog: form,
            maxWidth: 400,
            wide: [210, 160, 400, 448],
            changes: true,
            reach: async () => {
                await page.route(path, (route) =>
                    route.fulfill({
                        status: 400,
                        json: {
                            errors: [
                                "This password is too common.",
                                "This password is entirely numeric.",
                            ].map((message) => ({
                                message,
                                param: "password",
                            })),
                        },
                    }),
                );
                await send();
                await expect(refused).toBeVisible();
                await expect(password).toBeFocused();
                await expect(password).toHaveAccessibleDescription(
                    "This password is too common. This password is entirely numeric.",
                );
            },
            check: keepsClear([refused]),
        },
        {
            name: "The password dialog failed",
            dialog: page.getByRole("dialog", {
                name: "Reset failed",
                exact: true,
            }),
            maxWidth: 400,
            wide: [210, 160, 400, 252],
            changes: true,
            reach: async () => {
                await page.route(path, (route) =>
                    route.fulfill({ status: 400, json: {} }),
                );
                await send();
            },
        },
    ];
}

const groups = {
    "a film's log": logDialogs,
    "an email link": emailDialogs,
    "a password link": passwordDialogs,
};

async function edgesOf(element: Locator): Promise<Rect> {
    const { x, y, width, height } = await boxOf(element);
    return { left: x, top: y, right: x + width, bottom: y + height };
}

const linesOf = (element: Locator): Promise<Rect[]> => textLines(element);

/** scrolls to each control in a dialog in turn, whose box and heading must stay where they are */
async function checkControls(dialog: Locator) {
    const heading = dialog.getByRole("heading", { level: 2 });
    const box = await edgesOf(dialog);
    const title = await edgesOf(heading);
    for (const role of [
        "button",
        "switch",
        "textbox",
        "radio",
        "checkbox",
    ] as const) {
        const found = dialog.getByRole(role);
        for (const control of await found.all()) {
            await control.scrollIntoViewIfNeeded();
            const { top, bottom } = await edgesOf(control);
            const name = await control.evaluate(
                ({ ariaLabel, textContent, id }) =>
                    ariaLabel || textContent || id,
            );
            // scrolling stops on whole pixels
            expect
                .soft(top, `${role} ${name}: top`)
                .toBeGreaterThanOrEqual(box.top - 1);
            expect
                .soft(bottom, `${role} ${name}: foot`)
                .toBeLessThanOrEqual(box.bottom + 1);
        }
    }
    expect.soft(await edgesOf(dialog), "after scrolling").toEqual(box);
    expect.soft(await edgesOf(heading), "after scrolling").toEqual(title);
}

/**
 * checks a state's room, place and height on a phone, where the highest the dialog's top edge has been since it opened
 * is `highest`. gives the edge's place now.
 */
async function checkPhoneLayout(
    page: Page,
    { dialog, maxWidth, changes, check }: DialogState,
    highest: number,
) {
    const window = page.viewportSize();
    if (!window) throw new Error("Expected a window with a size");
    const { left, top, right, bottom } = await edgesOf(dialog);
    const { sides, hidden, empty } = await dialogParts(dialog);
    const width = Math.min(window.width - 2 * room, maxWidth);
    const foot = window.height - room;
    const height = bottom - top;
    // two parts of the height left over go above it, three below
    const place = changes ? highest : room + (2 / 5) * (foot - room - height);

    expect.soft(right - left, "width").toBeCloseTo(width, 0);
    expect.soft(left, "left").toBeCloseTo((window.width - width) / 2, 0);
    expect
        .soft(top, "top")
        .toBeCloseTo(Math.max(room, Math.min(place, foot - height)), 0);
    expect.soft(bottom, "foot").toBeLessThanOrEqual(foot + 0.5);
    expect.soft(new Set(sides), "its own sides").toEqual(new Set(["16px"]));
    if (hidden > 0)
        expect
            .soft(height, "height with more to scroll to")
            .toBeCloseTo(foot - room, 0);
    else expect.soft(empty, "height left empty").toBeCloseTo(0, 0);
    await check?.();
    await checkControls(dialog);
    return top;
}

for (const { size, test } of atTextSizes(16, 24)) {
    const visit = async (
        page: Page,
        info: TestInfo,
        states: DialogState[],
        look: (state: DialogState) => Promise<void>,
    ) => {
        for (const state of states)
            await test.step(state.name, async () => {
                await state.reach();
                await expect(state.dialog).toBeVisible();
                // the scan waits until the dialog has finished opening
                await scanPage(page, info);
                await expect
                    .soft(backdropOf(state.dialog))
                    .toHaveCSS("backdrop-filter", "blur(4px)");
                await look(state);
            });
    };

    for (const [group, statesOf] of Object.entries(groups)) {
        for (const [width, height] of [
            [320, 640],
            // what a phone's browser shows of a 390×844 screen
            [390, 664],
            [390, 844],
            [820, 1180],
        ]) {
            // `md` is 48 times the text size
            if (width >= 48 * size) continue;
            test(`${group} opens dialogs with room around them in ${width}×${height} at ${size}px text`, async ({
                page,
            }, info) => {
                test.setTimeout(90000);
                await page.setViewportSize({ width, height });
                let highest = 0;
                await visit(
                    page,
                    info,
                    await statesOf(page, size),
                    async (state) => {
                        highest = await checkPhoneLayout(page, state, highest);
                    },
                );
            });
        }

        if (size !== 16) continue;
        test(`${group} opens dialogs at their full size and place at 820px`, async ({
            page,
        }, info) => {
            test.setTimeout(90000);
            await page.setViewportSize({ width: 820, height: 1180 });
            await visit(
                page,
                info,
                await statesOf(page, size),
                async ({ dialog, wide }) => {
                    const { x, y, width, height } = await boxOf(dialog);
                    const box = [x, y, width, height].map(Math.round);
                    expect.soft(box, "left, top, width, height").toEqual(wide);
                },
            );
        });
    }

    test(`the review's box grows with what is typed, then scrolls, at ${size}px text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openLoggedFilm(page);
        await page
            .getByRole("button", { name: "Edit entry 1, May 4, 2024" })
            .click();
        const log = page.getByRole("dialog", { name: "Edit entry" });
        const review = log.getByRole("textbox", { name: "Review" });
        await expect(review).toBeEnabled();
        const readBox = () =>
            review.evaluate((field) => {
                const { lineHeight, paddingTop, paddingBottom } =
                    getComputedStyle(field);
                const room =
                    field.clientHeight -
                    parseFloat(paddingTop) -
                    parseFloat(paddingBottom);
                return {
                    lines:
                        Math.round((10 * room) / parseFloat(lineHeight)) / 10,
                    scrolls: field.scrollHeight > field.clientHeight + 1,
                };
            });
        for (const [typed, lines] of [
            [0, 4],
            [4, 4],
            [7, 7],
            [10, 10],
            [12, 10],
        ]) {
            await review.fill(Array(typed).fill("A line.").join("\n"));
            expect
                .soft(await readBox(), `${typed} lines typed`)
                .toEqual({ lines, scrolls: typed > lines });
        }
        await scanPage(page, info);

        // the last line stays in view as it is typed, though the box and then the dialog have more to scroll to
        await page.keyboard.press("Control+End");
        await page.keyboard.type("\nThe last line.");
        const under = await review.evaluate(
            (field) =>
                field.scrollHeight - field.clientHeight - field.scrollTop,
        );
        const { bottom } = await edgesOf(review);
        // the box's own padding and border, less than a line together, can stay out of sight
        const lastLine = bottom + under - size;
        expect(lastLine).toBeLessThanOrEqual((await edgesOf(log)).bottom);
        expect(lastLine).toBeLessThanOrEqual(bottom);
    });

    if (size !== 16) continue;
    test("the page is blurred behind Arrange, which fills a phone", async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const ranked = createMockMoviePage([
            watchlistCard("First film", 1, true),
            watchlistCard("Second film", 2, true),
        ]);
        await page.route("**/api/user-movie-data/movies?*", (route) =>
            route.fulfill({ json: ranked }),
        );
        await signInAt(page, "/watchlist");
        await page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("button", { name: "Arrange", exact: true })
            .click();
        const arrange = page.getByRole("dialog", { name: "Arrange Next Up" });
        await expect(arrange).toBeVisible();
        await scanPage(page, info);
        expect(await edgesOf(arrange)).toEqual({
            left: 0,
            top: 0,
            right: 390,
            bottom: 844,
        });
        const blurred = ["backdrop-filter", "blur(4px)"] as const;
        await expect(backdropOf(arrange)).toHaveCSS(...blurred);

        await page.setViewportSize({ width: 820, height: 1180 });
        // the wide dialog replaces the phone's drawer, and between the two there is no box to read
        await expect(async () => {
            expect((await boxOf(arrange)).width).toBeLessThan(820);
        }).toPass();
        await expect(backdropOf(arrange)).toHaveCSS(...blurred);
    });

    test("the page stays sharp behind a phone's film pop-up", async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openLoggedFilm(page);
        await page.getByRole("button", { name: /^Your film:/ }).click();
        const sheet = page.getByRole("dialog", { name: "Your film" });
        await expect(sheet).toBeVisible();
        await scanPage(page, info);
        await expect(backdropOf(sheet)).toHaveCSS("backdrop-filter", "none");
    });
}
