import type { Page } from "@playwright/test";
import { scanPage } from "./axe";
import { submitLogin } from "./login";
import { menuOpened } from "./page-geometry";
import { expect, test } from "./tracking-fixture";

test.use({ viewport: { width: 1280, height: 900 }, actionTimeout: 10000 });

/** open a tab from another, which copies a sign-in kept for that tab alone */
async function openFrom(page: Page, path: string) {
    const [tab] = await Promise.all([
        page.waitForEvent("popup"),
        page.evaluate((address) => {
            window.open(address);
        }, path),
    ]);
    return tab;
}

for (const rememberMe of [false, true]) {
    test(`signing out in one tab clears the others without a reload (remember me: ${rememberMe})`, async ({
        page,
        tracking,
    }, info) => {
        test.setTimeout(90000);
        await page.goto("/login");
        await page
            .getByLabel("Username or email address", { exact: true })
            .fill(tracking.username);
        await page
            .getByLabel("Password", { exact: true })
            .fill(tracking.password);
        if (rememberMe)
            await page.getByText("Remember me", { exact: true }).click();
        await submitLogin(page, info, () =>
            page.getByRole("button", { name: "Sign in", exact: true }).click(),
        );
        const account = (tab: Page) =>
            tab.getByRole("button", { name: tracking.username });
        await expect(account(page)).toBeVisible();

        const film = await openFrom(page, `/movie/${tracking.id}`);
        const watchlisted = film
            .getByRole("region", { name: "Your film" })
            .getByRole("button", { name: "Watchlist", exact: true });
        const saved = film.waitForResponse(
            (response) =>
                new URL(response.url()).pathname ===
                    `/api/user-movie-data/${tracking.id}` &&
                response.request().method() === "PATCH",
        );
        await watchlisted.click();
        expect((await saved).ok()).toBe(true);
        await expect(watchlisted).toHaveAttribute("aria-pressed", "true");
        await expect(account(film)).toBeVisible();

        const list = await openFrom(page, "/watchlist");
        await expect(
            list.getByRole("link", { name: tracking.title }).first(),
        ).toBeVisible();
        for (const tab of [film, list])
            await tab.evaluate(() => {
                document.documentElement.dataset.loaded = "before";
            });

        await page.bringToFront();
        await account(page).click();
        await menuOpened(page.getByRole("menu"));
        await page
            .getByRole("menuitem", { name: "Sign out", exact: true })
            .click();

        for (const tab of [film, list]) {
            await expect(account(tab)).toHaveCount(0);
            await expect(
                tab.getByRole("link", { name: "Sign in", exact: true }).first(),
            ).toBeVisible();
            await expect(tab.locator("html")).toHaveAttribute(
                "data-loaded",
                "before",
            );
        }
        await expect(watchlisted).toHaveAttribute("aria-pressed", "false");
        await expect(film).toHaveURL(new RegExp(`/movie/${tracking.id}$`));
        await expect(list).toHaveURL(/\/login\?next=%2Fwatchlist$/);
        await expect(
            list.getByRole("link", { name: tracking.title }),
        ).toHaveCount(0);
        await scanPage(film, info);
        await scanPage(list, info);
        await expect(page).toHaveURL(/\/login$/);
    });
}
