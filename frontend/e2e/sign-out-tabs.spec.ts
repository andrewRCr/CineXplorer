import type { Page } from "@playwright/test";
import { scanPage } from "./axe";
import { startSession } from "./list-order-account";
import { submitLogin } from "./login";
import { menuOpened } from "./page-geometry";
import { target } from "./target";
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

for (const from of ["a copy of the tab", "a password sign-in", "GitHub"]) {
    test(`signing out through ${from} signs out tabs that were on another site`, async ({
        page,
        context,
        tracking,
    }, info) => {
        test.setTimeout(90000);
        const account = (tab: Page) =>
            tab.getByRole("button", { name: tracking.username });
        const signIn = async (tab: Page) => {
            await tab.goto("/login");
            await tab
                .getByLabel("Username or email address", { exact: true })
                .fill(tracking.username);
            await tab
                .getByLabel("Password", { exact: true })
                .fill(tracking.password);
            await submitLogin(tab, info, () =>
                tab
                    .getByRole("button", { name: "Sign in", exact: true })
                    .click(),
            );
            await expect(account(tab)).toBeVisible();
        };
        await signIn(page);
        const visited = await openFrom(page, "/watchlist");
        await expect(account(visited)).toBeVisible();

        let last: Page;
        if (from === "a copy of the tab")
            last = await openFrom(page, "/browse");
        else {
            last = await context.newPage();
            if (from === "GitHub") {
                await context.addCookies([
                    {
                        name: "sessionid",
                        value: startSession(tracking),
                        url: target.baseURL,
                        httpOnly: true,
                        sameSite: "Lax",
                    },
                ]);
                await last.goto("/browse");
            } else await signIn(last);
        }
        await expect(account(last)).toBeVisible();

        for (const tab of [page, visited]) await tab.goto("about:blank");
        await last.bringToFront();
        await account(last).click();
        await menuOpened(last.getByRole("menu"));
        const answered = last.waitForResponse("**/api/logout/");
        await last
            .getByRole("menuitem", { name: "Sign out", exact: true })
            .click();
        expect((await answered).ok()).toBe(true);

        await page.goBack();
        await visited.goto("/watchlist");
        for (const tab of [page, visited]) {
            await expect(
                tab
                    .getByRole("banner")
                    .getByRole("link", { name: "Sign in", exact: true }),
            ).toBeVisible();
            await expect(account(tab)).toHaveCount(0);
        }
    });
}
