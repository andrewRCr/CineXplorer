import { scanPage } from "./axe";
import { randomUUID } from "node:crypto";
import { test, expect } from "./fixtures";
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
        "Account created! Check your email to verify your account before signing in.";
    // shown in the sign-in card, and announced through the app's live region outside the app root
    await expect(
        page.locator("#root").getByText(created, { exact: true }),
    ).toBeVisible();
    await expect(
        page.getByRole("status").filter({ hasText: created }),
    ).toHaveText(created);
    await scanPage(page, info);
});
