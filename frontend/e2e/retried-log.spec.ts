import type { Page } from "@playwright/test";
import type { components } from "@/types/api";
import { expect, test } from "./tracking-fixture";
import { signIn } from "./tracking-input";

test.use({ viewport: { width: 1280, height: 900 }, actionTimeout: 10000 });

async function dropFirstSave(page: Page, film: number) {
    const path = `/api/user-movie-data/${film}/entries`;
    let authorization: string | undefined;
    await page.route(`**${path}`, async (route) => {
        if (route.request().method() !== "POST" || authorization) {
            await route.fallback();
            return;
        }
        authorization = (await route.request().allHeaders()).authorization;
        expect(authorization).toBeTruthy();
        const saved = await route.fetch();
        expect(saved.status()).toBe(201);
        await route.abort();
    });
    return async () => {
        const response = await page.request.get(path, {
            headers: authorization ? { authorization } : undefined,
        });
        expect(response.ok()).toBe(true);
        const log: components["schemas"]["MovieEntriesSchema"] =
            await response.json();
        return log;
    };
}

for (const action of ["retry", "close"] as const) {
    test(`${action} after a lost save response shows one viewing`, async ({
        page,
        tracking,
    }, info) => {
        test.setTimeout(90000);
        await signIn(page, "mouse", tracking.username, tracking.password, info);
        await page.goto(`/movie/${tracking.id}`);
        const log = page.getByRole("region", { name: "Your log", exact: true });
        const rows = log.getByRole("listitem");
        await expect(rows).toHaveCount(0);
        await page.getByRole("button", { name: "Review", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Review or log" });
        const save = dialog.getByRole("button", { name: "Save", exact: true });
        const dated = dialog.getByRole("switch", { name: "Watched on" });
        await expect(dated).toBeEnabled();
        await dated.press("Space");
        await expect(dated).toBeChecked();
        const readEntries = await dropFirstSave(page, tracking.id);
        await save.click();
        const failure = page.getByRole("status", {
            name: /^(Failed to save entry|Couldn't confirm the save)$/,
        });
        await expect(failure).toBeVisible();
        const feedback = await failure.innerText();
        if (action === "retry") await save.click();
        else
            await dialog
                .getByRole("button", { name: "Close", exact: true })
                .click();
        await expect(dialog).toBeHidden();
        await expect(rows).toHaveCount(1);
        expect((await readEntries()).entries).toHaveLength(1);
        expect(feedback).toContain("Couldn't confirm the save");
        expect(feedback).toContain(
            "Check your connection and save again. It won't be logged twice.",
        );
    });
}

async function openDatedLog(page: Page) {
    await page.getByRole("button", { name: "Review", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Review or log" });
    const dated = dialog.getByRole("switch", { name: "Watched on" });
    await expect(dated).toBeEnabled();
    await dated.press("Space");
    await expect(dated).toBeChecked();
    return dialog;
}

test("an edit waits for the lost save read and preserves Like", async ({
    page,
    tracking,
}, info) => {
    test.setTimeout(90000);
    await signIn(page, "mouse", tracking.username, tracking.password, info);
    await page.goto(`/movie/${tracking.id}`);
    const first = await openDatedLog(page);
    await first.getByRole("button", { name: "Save", exact: true }).click();
    await expect(first).toBeHidden();
    const older = page.getByRole("button", { name: /^Edit entry 1/ });
    await expect(older).toBeVisible();

    const second = await openDatedLog(page);
    const liked = second.getByRole("checkbox", { name: "Liked" });
    await liked.press("Space");
    await expect(liked).toBeChecked();
    const readLog = await dropFirstSave(page, tracking.id);
    await second.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
        page.getByRole("status", { name: "Couldn't confirm the save" }),
    ).toBeVisible();

    // the promise executor assigns the release function synchronously
    let releaseRead!: () => void;
    const holdRead = new Promise<void>((resolve) => {
        releaseRead = resolve;
    });
    let readStarted = false;
    const filmPath = `/api/user-movie-data/${tracking.id}`;
    await page.route(new RegExp(`${filmPath}(?:/entries)?$`), async (route) => {
        if (route.request().method() !== "GET" || readStarted)
            return route.fallback();
        readStarted = true;
        await holdRead;
        await route.continue();
    });
    const edit = page.getByRole("dialog", { name: "Edit entry" });
    const editLike = edit.getByRole("checkbox", { name: "Liked" });
    const review = edit.getByRole("textbox", { name: "Review" });
    const save = edit.getByRole("button", { name: "Save", exact: true });
    try {
        await second
            .getByRole("button", { name: "Close", exact: true })
            .click();
        await expect.poll(() => readStarted).toBe(true);
        await older.click();
        await expect.soft(review).toBeDisabled({ timeout: 1000 });
        await expect.soft(editLike).toBeDisabled({ timeout: 1000 });
        await expect
            .soft(edit.getByRole("switch", { name: "Watched on" }))
            .toBeDisabled({ timeout: 1000 });
        await expect(save).toBeDisabled();
    } finally {
        releaseRead();
    }
    await expect(editLike).toBeEnabled();
    await expect.soft(editLike).toBeChecked({ timeout: 1000 });
    await review.fill("Just correcting the older review");
    await save.click();
    await expect(edit).toBeHidden();
    const log = await readLog();
    expect(log.entries).toHaveLength(2);
    expect(log.entries[1]?.review).toBe("Just correcting the older review");
    expect(log.record.user_liked).toBe(true);
});

test("closing after a lost save refreshes marks and the next edit preserves them", async ({
    page,
    tracking,
}, info) => {
    test.setTimeout(90000);
    await signIn(page, "mouse", tracking.username, tracking.password, info);
    await page.goto(`/movie/${tracking.id}`);
    const panel = page.getByRole("region", { name: "Your film" });
    const watchlist = panel.getByRole("button", {
        name: "Watchlist",
        exact: true,
    });
    const joined = page.waitForResponse(
        (response) =>
            response.request().method() === "PATCH" &&
            response.url().endsWith(`/api/user-movie-data/${tracking.id}`),
    );
    await watchlist.click();
    expect((await joined).ok()).toBe(true);
    await expect(watchlist).toHaveAttribute("aria-pressed", "true");

    const dialog = await openDatedLog(page);
    const liked = dialog.getByRole("checkbox", { name: "Liked" });
    await liked.press("Space");
    await expect(liked).toBeChecked();
    const readLog = await dropFirstSave(page, tracking.id);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    const notice = page.getByRole("status", {
        name: "Couldn't confirm the save",
    });
    await expect(notice).toHaveAccessibleDescription(
        "Check your connection and save again. It won't be logged twice.",
    );
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(
        page.getByRole("region", { name: "Your log" }).getByRole("listitem"),
    ).toHaveCount(1);
    await expect
        .soft(notice)
        .toHaveAccessibleDescription(
            "Check the film's log before you log it again.",
            { timeout: 2000 },
        );
    for (const [mark, pressed] of [
        ["Watched", "true"],
        ["Like", "true"],
        ["Watchlist", "false"],
    ] as const) {
        await expect
            .soft(panel.getByRole("button", { name: mark, exact: true }))
            .toHaveAttribute("aria-pressed", pressed, { timeout: 1000 });
    }

    await page.getByRole("button", { name: /^Edit entry 1/ }).click();
    const edit = page.getByRole("dialog", { name: "Edit entry" });
    const editLike = edit.getByRole("checkbox", { name: "Liked" });
    await expect(editLike).toBeEnabled();
    await expect.soft(editLike).toBeChecked({ timeout: 1000 });
    await edit
        .getByRole("textbox", { name: "Review" })
        .fill("Just correcting my words");
    await edit.getByRole("button", { name: "Save", exact: true }).click();
    await expect(edit).toBeHidden();
    const updated = await readLog();
    expect(updated.entries[0]?.review).toBe("Just correcting my words");
    expect(updated.record.user_liked).toBe(true);
});

test("clearing the date after a lost save requires a date or review", async ({
    page,
    tracking,
}, info) => {
    test.setTimeout(90000);
    await signIn(page, "mouse", tracking.username, tracking.password, info);
    await page.goto(`/movie/${tracking.id}`);
    const dialog = await openDatedLog(page);
    const save = dialog.getByRole("button", { name: "Save", exact: true });
    await dropFirstSave(page, tracking.id);
    await save.click();
    await expect(
        page.getByRole("status", { name: "Couldn't confirm the save" }),
    ).toBeVisible();
    await dialog.getByRole("switch", { name: "Watched on" }).press("Space");
    await dialog.getByRole("checkbox", { name: "Liked" }).press("Space");
    await expect(dialog.getByRole("checkbox", { name: "Liked" })).toBeChecked();
    await expect.soft(save).toBeDisabled({ timeout: 1000 });
    await expect(dialog.getByRole("alert")).toHaveText(
        "An entry needs a date or a review.",
    );
});
