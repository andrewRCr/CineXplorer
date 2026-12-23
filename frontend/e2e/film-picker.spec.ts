import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";
import { submitLogin } from "./login";
import { expectLongCreditInside, servePosters } from "./suggestion-rows";
import { target } from "./target";

const caret = (field: Locator) =>
    field.evaluate((input: HTMLInputElement) => [
        input.selectionStart,
        input.selectionEnd,
    ]);

// the list focuses its field in an animation frame after it opens. waiting two frames reads the caret after that move.
const afterNextFrame = (page: Page) =>
    page.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );

async function openLog(page: Page, info: TestInfo, { phone = false } = {}) {
    await page.goto("/login?next=%2Fbrowse");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
    const banner = page.getByRole("banner");
    if (!phone)
        await expect(
            banner.getByRole("button", { name: target.username, exact: true }),
        ).toBeVisible();
    // signing in sends the page on to /browse, whose layout replaces the sign-in page's along with any dialog open in
    // it. opening Log once the results show puts the dialog in the layout that stays.
    await expect(page).toHaveURL(new URL("/browse", target.baseURL).href);
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    if (phone) {
        await banner
            .getByRole("button", { name: "Open menu", exact: true })
            .click();
        await page
            .getByRole("button", { name: "Log a film", exact: true })
            .click();
    } else
        await banner.getByRole("button", { name: "Log", exact: true }).click();
    return page.getByRole("dialog", { name: "Review or log", exact: true });
}

test("Log's film picker keeps the caret where it was put", async ({
    page,
}, info) => {
    test.skip(
        target.name === "staging",
        "Edits text against the local catalogue's suggestions",
    );
    const dialog = await openLog(page, info);
    const field = dialog.getByRole("combobox", { name: "Film", exact: true });
    const list = dialog.getByRole("listbox");

    await field.click();
    await page.keyboard.type("aln");
    await expect(list).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("i");
    await expect(list).toBeVisible();
    await afterNextFrame(page);
    expect(await caret(field)).toEqual([3, 3]);
    await page.keyboard.type("e");
    await expect(field).toHaveValue("alien");

    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    const box = await field.boundingBox();
    if (!box) throw new Error("Missing film field box");
    await field.click({ position: { x: 4, y: box.height / 2 } });
    await expect(list).toBeVisible();
    await afterNextFrame(page);
    expect(await caret(field)).toEqual([0, 0]);

    await expect(list.getByRole("option").first()).toBeVisible();
    for (const [key, at] of [
        ["End", 5],
        ["Home", 0],
    ] as const) {
        await page.keyboard.press(key);
        await afterNextFrame(page);
        expect(await caret(field)).toEqual([at, at]);
        await expect(list).toBeVisible();
        await expect(field).not.toHaveAttribute("aria-activedescendant");
    }
    await page.keyboard.press("ArrowDown");
    await expect(field).toHaveAttribute("aria-activedescendant", /.+/);
    await expect(field).toHaveValue("alien");
});

test("a long director credit stays inside Log's film list on a phone", async ({
    page,
}, info) => {
    test.skip(
        target.name === "staging",
        "Reads the local catalogue's suggestions",
    );
    await page.setViewportSize({ width: 360, height: 800 });
    await servePosters(page);
    const dialog = await openLog(page, info, { phone: true });
    await dialog
        .getByRole("combobox", { name: "Film", exact: true })
        .fill("film");
    await expectLongCreditInside(dialog.getByRole("listbox"), {
        clipped: true,
    });
});
