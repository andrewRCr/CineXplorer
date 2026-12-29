import type { Page } from "@playwright/test";
import { scanPage } from "./axe";
import { startSession } from "./list-order-account";
import { submitLogin } from "./login";
import { menuOpened } from "./page-geometry";
import { target } from "./target";
import { expect, test } from "./tracking-fixture";

test.use({ viewport: { width: 1280, height: 900 }, actionTimeout: 10000 });

/** choose Sign out from the account menu */
async function signOut(page: Page, username: string) {
    await page.getByRole("button", { name: username }).click();
    await menuOpened(page.getByRole("menu"));
    await page.getByRole("menuitem", { name: "Sign out", exact: true }).click();
}

test("a failed sign-out says so and can be tried again", async ({
    page,
    tracking,
}, info) => {
    test.setTimeout(60000);
    await page.goto("/login");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(tracking.username);
    await page.getByLabel("Password", { exact: true }).fill(tracking.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
    const refreshCookie = async () =>
        (await page.context().cookies()).find(
            ({ name }) => name === "refresh_token",
        );
    await expect.poll(refreshCookie).toBeDefined();

    let failing = true;
    await page.route("**/api/logout/", (route) =>
        failing ? route.abort() : route.fallback(),
    );
    const failed = page
        .getByRole("alert")
        .filter({ hasText: "We couldn't confirm you're signed out." });
    const again = page.getByRole("button", { name: "Try again", exact: true });

    await signOut(page, tracking.username);
    await expect(failed).toBeVisible();
    await scanPage(page, info);

    // without a connection the page couldn't load again, so it stays
    failing = false;
    await page.context().setOffline(true);
    const refused = page.waitForEvent("requestfailed", (request) =>
        request.url().endsWith("/api/logout/"),
    );
    await again.click();
    await refused;
    await expect(failed).toBeVisible();
    await expect(again).toBeFocused();
    expect(await refreshCookie()).toBeDefined();

    await page.context().setOffline(false);
    await again.click();
    await expect(
        page.getByText("You've been signed out.", { exact: true }).first(),
    ).toBeVisible();
    await expect(failed).toHaveCount(0);
    expect(await refreshCookie()).toBeUndefined();
});

test("a failed sign-out tells someone still signed in", async ({
    page,
    context,
    tracking,
}, info) => {
    await context.addCookies([
        {
            name: "sessionid",
            value: startSession(tracking),
            url: target.baseURL,
            httpOnly: true,
            sameSite: "Lax",
        },
    ]);
    await page.goto("/");
    await page.route("**/api/logout/", (route) => route.abort());
    await signOut(page, tracking.username);
    const notice = page.getByText(
        "We couldn't sign you out. You're still signed in.",
        { exact: true },
    );
    await expect(notice).toBeVisible();
    await expect(
        notice.getByText("We couldn't sign you out.", { exact: true }),
    ).toHaveCSS("font-weight", "600");
    await expect(
        notice.getByText("You're still signed in.", { exact: true }),
    ).toHaveCSS("font-weight", "400");
    await expect(
        page.getByRole("button", { name: tracking.username }),
    ).toBeVisible();
    await expect(page).toHaveURL("/");
    await scanPage(page, info);
});
