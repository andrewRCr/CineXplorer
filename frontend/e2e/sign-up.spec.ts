import { scanPage } from "./axe";
import { randomUUID } from "node:crypto";
import type { Locator } from "@playwright/test";
import { test, expect } from "./fixtures";
import { pageRoom } from "./phone-shell";
import { target } from "./target";

test("sign up and reach the email verification notice", async ({
    page,
}, info) => {
    test.skip(
        target.name === "staging",
        "Staging uses an existing verified account",
    );
    const username = `smoke_${randomUUID().replaceAll("-", "").slice(0, 16)}`;
    await page.goto("/register");
    await expect(
        page.getByLabel("Email address", { exact: true }),
    ).toBeVisible();
    await scanPage(page, info);
    await page
        .getByLabel("Email address", { exact: true })
        .fill(`${username}@example.com`);
    await page
        .getByLabel("CineXplorer username", { exact: true })
        .fill(username);
    await page
        .getByLabel("Password", { exact: true })
        .fill(`Smoke-${randomUUID()}!`);
    await page
        .getByRole("button", { name: "Create account", exact: true })
        .click();
    await expect(page).toHaveURL(new URL("/login", target.baseURL).href);
    const created =
        "Account created! Check your email to verify your account before signing in. We delete accounts that aren't verified within 14 days.";
    // shown in the sign-in card, and announced through the app's live region outside the app root
    await expect(
        page.locator("#root").getByText(created, { exact: true }),
    ).toBeVisible();
    await expect(
        page.getByRole("status").filter({ hasText: created }),
    ).toHaveText(created);
    await scanPage(page, info);
});

test("a refused sign-up says why in view on a phone held sideways", async ({
    page,
}) => {
    const reasons =
        "This password is too common. This password is entirely numeric.";
    await page.route("**/api/register/", (route) =>
        route.fulfill({ status: 400, json: { detail: reasons } }),
    );
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/register");
    for (const [label, value] of [
        ["Email address", "visitor@example.com"],
        ["CineXplorer username", "visitor"],
        ["Password", "12345678"],
    ])
        await page.getByLabel(label, { exact: true }).fill(value);
    const inView = (element: Locator) =>
        expect
            .poll(async () => {
                const box = await element.boundingBox();
                const { top, bottom } = await pageRoom(page);
                return box && box.y >= top && box.y + box.height <= bottom;
            })
            .toBe(true);
    const alert = page.getByRole("alert").filter({ hasText: reasons });
    // sent again unchanged, the form is refused in the same words
    for (const attempt of ["first", "second"])
        await test.step(`${attempt} refusal`, async () => {
            await page
                .getByRole("button", { name: "Create account", exact: true })
                .click();
            await expect(alert).toBeVisible();
            await inView(alert);
        });

    // the field that sent the form gives way to the alert, then comes back for typing
    const password = page.getByLabel("Password", { exact: true });
    await password.press("Enter");
    await inView(alert);
    await page.keyboard.type("9");
    await expect(alert).toHaveCount(0);
    await expect(password).toBeFocused();
    await inView(password);
});
