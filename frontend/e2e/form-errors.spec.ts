import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** what a screen reader is given as each field takes focus: its label, and the error that describes it by then */
async function watchFocus(page: Page) {
    await page.addInitScript(() => {
        const given: string[] = [];
        Object.assign(window, { given });
        document.addEventListener("focusin", ({ target }) => {
            if (!(target instanceof HTMLInputElement)) return;
            const error = document.getElementById(
                target.getAttribute("aria-describedby") ?? "",
            );
            given.push(
                `${target.labels?.[0]?.textContent}: ${error?.textContent ?? ""}`,
            );
        });
    });
    return () =>
        page.evaluate(() =>
            (window as unknown as { given: string[] }).given.at(-1),
        );
}

test("sign-up leads to a password that is too short", async ({ page }) => {
    const lastGiven = await watchFocus(page);
    await page.goto("/register");
    const main = page.getByRole("main");
    const password = main.getByLabel("Password", { exact: true });
    await main.getByLabel("Email address").fill("visitor@example.com");
    const username = main.getByLabel("CineXplorer username");
    await username.fill("visitor");
    await password.fill("short");
    await main.getByRole("button", { name: "Create account" }).click();
    const tooShort = "Password must be at least 8 characters";
    await expect(password).toBeFocused();
    expect(await lastGiven()).toBe(`Password: ${tooShort}`);

    await username.press("Enter");
    await expect(password).toBeFocused();
    await expect(password).toHaveAccessibleDescription(tooShort);

    // focus is there already, so the app's live region reads the error out
    await password.press("Enter");
    await expect(
        page.getByRole("status").filter({ hasText: tooShort }),
    ).toHaveText(tooShort);
    await expect(password).toBeFocused();
});

test("the reset dialog leads to what to put right, and Enter sends it", async ({
    page,
}) => {
    const common = "This password is too common.";
    let tries = 0;
    await page.route("**/_allauth/browser/v1/auth/password/reset", (route) =>
        ++tries === 1
            ? route.fulfill({
                  status: 400,
                  json: { errors: [{ message: common, param: "password" }] },
              })
            : route.fulfill({ status: 401, json: {} }),
    );
    const lastGiven = await watchFocus(page);
    await page.goto("/login?reset=a-key");
    const dialog = page.getByRole("dialog", { name: "Set new password" });
    const password = dialog.getByLabel("New password");
    const confirmation = dialog.getByLabel("Confirm password");
    await expect(password).toBeFocused();

    await password.fill("12345678");
    await confirmation.fill("87654321");
    await dialog.getByRole("button", { name: "Reset password" }).click();
    await expect(confirmation).toBeFocused();
    expect(await lastGiven()).toBe("Confirm password: Passwords do not match");
    expect(tries).toBe(0);

    await confirmation.fill("12345678");
    await confirmation.press("Enter");
    await expect(dialog.getByText(common)).toBeVisible();
    await expect(password).toBeFocused();
    expect(await lastGiven()).toBe(`New password: ${common}`);

    await password.fill("Harbor-morning-58");
    await confirmation.fill("Harbor-morning-58");
    await confirmation.press("Enter");
    await expect(
        dialog.getByText("Password reset successfully!"),
    ).toBeVisible();
    expect(tries).toBe(2);
});

test("a password reset leads to an address it can't use", async ({ page }) => {
    const lastGiven = await watchFocus(page);
    await page.goto("/forgot-password");
    const email = page.getByLabel("Email address");
    await email.fill("visitor@example");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(email).toBeFocused();
    expect(await lastGiven()).toBe("Email address: Invalid email address");
});

test("a password reset asked for without a connection says no email was sent", async ({
    page,
}) => {
    await page.route("**/auth/password/request", (route) => route.abort());
    await page.goto("/forgot-password");
    const email = page.getByLabel("Email address");
    await email.fill("visitor@example.com");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("alert")).toHaveText(
        "We couldn't send the email. Check your connection and try again.",
    );
    await expect(email).toHaveValue("visitor@example.com");
});
