import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { submitLogin } from "./login";
import { target } from "./target";

const caret = (field: Locator) =>
    field.evaluate((input: HTMLInputElement) => [
        input.selectionStart,
        input.selectionEnd,
    ]);

// The list focuses its field in an animation frame after it opens. Waiting two frames reads the caret after that move.
const afterNextFrame = (page: Page) =>
    page.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );

test("Log's film picker keeps the caret where it was put", async ({
    page,
}, info) => {
    test.skip(
        target.name === "staging",
        "Edits text against the local catalogue's suggestions",
    );
    await page.goto("/login?next=%2Fbrowse");
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
    const banner = page.getByRole("banner");
    await expect(
        banner.getByRole("button", { name: target.username, exact: true }),
    ).toBeVisible();
    // Signing in sends the page on to /browse, whose layout replaces the sign-in page's along with any dialog open in
    // it. Opening Log once the results show puts the dialog in the layout that stays.
    await expect(page).toHaveURL(new URL("/browse", target.baseURL).href);
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    await banner.getByRole("button", { name: "Log", exact: true }).click();
    const dialog = page.getByRole("dialog", {
        name: "Review or log",
        exact: true,
    });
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
