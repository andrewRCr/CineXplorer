import type { Page } from "@playwright/test";
import type { components } from "@/types/api";
import { expect, test } from "./tracking-fixture";
import { signIn } from "./tracking-input";

test.use({ viewport: { width: 1280, height: 900 }, actionTimeout: 10000 });

/** keeps the first save from being confirmed, once the server has made it: its answer is lost, or a gateway fails */
async function dropFirstSave(
    page: Page,
    film: number,
    answer: "lost" | "failed" = "lost",
) {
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
        if (answer === "lost") await route.abort();
        else
            await route.fulfill({
                status: 502,
                json: { detail: "Bad gateway" },
            });
    });
    return async () => {
        const response = await page.request.get(path, {
            headers: authorization ? { authorization } : undefined,
        });
        expect(response.ok()).toBe(true);
        const log: components["schemas"]["MovieEntriesSchema"] =
            await response.json();
        return log.entries;
    };
}

for (const [action, answer] of [
    ["retry", "lost"],
    ["close", "lost"],
    ["retry", "failed"],
    ["close", "failed"],
] as const) {
    test(`${action} after a save whose response is ${answer} shows one viewing`, async ({
        page,
        tracking,
    }, info) => {
        test.setTimeout(90000);
        await signIn(page, "mouse", tracking.username, tracking.password, info);
        await page.goto(`/movie/${tracking.id}`);
        const log = page.getByRole("region", { name: "Your log", exact: true });
        const rows = log.getByRole("listitem");
        await expect(rows).toHaveCount(0);
        await page
            .getByRole("button", { name: "Review or log", exact: true })
            .click();
        const dialog = page.getByRole("dialog", { name: "Review or log" });
        const save = dialog.getByRole("button", { name: "Save", exact: true });
        const dated = dialog.getByRole("switch", { name: "Watched on" });
        await expect(dated).toBeEnabled();
        await dated.press("Space");
        await expect(dated).toBeChecked();
        const readEntries = await dropFirstSave(page, tracking.id, answer);
        await save.click();
        const failure = page.getByRole("status", {
            name: /^(Couldn't save your changes|Couldn't confirm the save)\.$/,
        });
        await expect(failure).toBeVisible();
        const feedback = await failure.innerText();
        if (action === "retry") await save.click();
        else
            await dialog
                .getByRole("button", { name: "Close", exact: true })
                .click();
        await expect(dialog).toBeHidden();
        if (action === "close")
            await expect(failure).toHaveAccessibleDescription(
                "Check the film's log before you log it again.",
            );
        await expect(rows).toHaveCount(1);
        await expect(
            page
                .getByRole("region", { name: "Your film" })
                .getByRole("button", { name: "Watched", exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(await readEntries()).toHaveLength(1);
        expect(feedback).toContain("Couldn't confirm the save.");
        expect(feedback).toContain(
            "Check your connection and save again. It won't be logged twice.",
        );
    });
}

async function openDatedLog(page: Page) {
    await page
        .getByRole("button", { name: "Review or log", exact: true })
        .click();
    const dialog = page.getByRole("dialog", { name: "Review or log" });
    const dated = dialog.getByRole("switch", { name: "Watched on" });
    await expect(dated).toBeEnabled();
    await dated.press("Space");
    await expect(dated).toBeChecked();
    return dialog;
}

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
        page.getByRole("status", { name: "Couldn't confirm the save." }),
    ).toBeVisible();
    await dialog.getByRole("switch", { name: "Watched on" }).press("Space");
    await dialog.getByRole("checkbox", { name: "Liked" }).press("Space");
    await expect(dialog.getByRole("checkbox", { name: "Liked" })).toBeChecked();
    await expect.soft(save).toBeDisabled({ timeout: 1000 });
    await expect(dialog.getByRole("alert")).toHaveText(
        "An entry needs a date or a review.",
    );
});
