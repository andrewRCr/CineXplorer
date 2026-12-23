import { randomUUID } from "node:crypto";
import type { Page, TestInfo } from "@playwright/test";
import { listOrderAccount } from "./list-order-account";
import { submitLogin } from "./login";
import { target } from "./target";
import { expect, test } from "./tracking-fixture";

test.use({ viewport: { width: 1280, height: 900 }, actionTimeout: 10000 });

type Account = { username: string; password: string };

const shows = (tab: Page, { username }: Account) =>
    tab.getByRole("button", { name: username });

async function signIn(
    tab: Page,
    info: TestInfo,
    account: Account,
    rememberMe: boolean,
) {
    await tab.goto("/login");
    await tab
        .getByLabel("Username or Email Address", { exact: true })
        .fill(account.username);
    await tab.getByLabel("Password", { exact: true }).fill(account.password);
    if (rememberMe) await tab.getByText("Remember Me", { exact: true }).click();
    await submitLogin(tab, info, () =>
        tab.getByRole("button", { name: "Login", exact: true }).click(),
    );
    await expect(shows(tab, account)).toBeVisible();
}

const storedToken = (tab: Page) =>
    tab.evaluate(
        () =>
            sessionStorage.getItem("access_token") ??
            localStorage.getItem("access_token"),
    );

/** whether the server has the film on the watchlist of the person a token is for */
async function isWatchlisted(tab: Page, token: string | null, film: number) {
    const response = await tab.request.get(
        new URL(`/api/user-movie-data/${film}`, target.baseURL).href,
        { headers: { authorization: `Bearer ${token}` } },
    );
    if (response.status() === 404) return false;
    expect(response.ok()).toBe(true);
    const record: { user_on_watchlist: boolean } = await response.json();
    return record.user_on_watchlist;
}

/** make the tab's own token look expired, so its next use has to renew it first */
const expireOwnToken = (tab: Page) =>
    tab.evaluate(() => {
        const token = sessionStorage.getItem("access_token") ?? "";
        const [header, claims = "", signature] = token.split(".");
        const expired = btoa(
            JSON.stringify({ ...JSON.parse(atob(claims)), exp: 1 }),
        );
        sessionStorage.setItem(
            "access_token",
            [header, expired, signature].join("."),
        );
    });

const watchlistIn = (tab: Page) =>
    tab
        .getByRole("region", { name: "Your film" })
        .getByRole("button", { name: "Watchlist", exact: true });

for (const rememberMe of [false, true]) {
    test(`a tab saves only as the person it shows (second person remembered: ${rememberMe})`, async ({
        page,
        context,
        tracking,
    }, info) => {
        test.setTimeout(90000);
        const second: Account = {
            username: `second-${randomUUID()}`,
            password: randomUUID(),
        };
        listOrderAccount("create", second);
        try {
            await signIn(page, info, tracking, false);
            await page.goto(`/movie/${tracking.id}`);
            await expect(shows(page, tracking)).toBeVisible();
            const own = await storedToken(page);

            const other = await context.newPage();
            await signIn(other, info, second, rememberMe);
            const theirs = await storedToken(other);

            await page.bringToFront();
            const watchlist = watchlistIn(page);
            const saved = page.waitForResponse(
                (response) =>
                    new URL(response.url()).pathname ===
                        `/api/user-movie-data/${tracking.id}` &&
                    response.request().method() === "PATCH",
            );
            await watchlist.click();
            expect((await saved).ok()).toBe(true);
            await expect(shows(page, tracking)).toBeVisible();
            expect(await isWatchlisted(page, own, tracking.id)).toBe(true);
            expect(await isWatchlisted(page, theirs, tracking.id)).toBe(false);

            await expireOwnToken(page);
            await watchlist.click();

            if (rememberMe) {
                await expect(shows(page, second)).toBeVisible();
                await expect(page).toHaveURL(
                    new RegExp(`/movie/${tracking.id}$`),
                );
                await expect(watchlist).toHaveAttribute(
                    "aria-pressed",
                    "false",
                );
            } else {
                await expect(
                    page.getByRole("status").filter({
                        hasText: "Session expired. Please log in again.",
                    }),
                ).toBeAttached();
            }
            await expect(shows(page, tracking)).toHaveCount(0);
            expect(await isWatchlisted(page, own, tracking.id)).toBe(true);
            expect(await isWatchlisted(page, theirs, tracking.id)).toBe(false);

            // the second person's own tab is still signed in
            await other.reload();
            await expect(shows(other, second)).toBeVisible();
        } finally {
            listOrderAccount("remove", second);
        }
    });
}

test("a restored page shows nobody until it knows whose sign-in is left", async ({
    page,
    context,
    tracking,
}, info) => {
    test.setTimeout(90000);
    const second: Account = {
        username: `second-${randomUUID()}`,
        password: randomUUID(),
    };
    listOrderAccount("create", second);
    let release = () => {};
    const held = new Promise<void>((resolve) => {
        release = resolve;
    });
    try {
        await signIn(page, info, tracking, false);
        await page.goto(`/movie/${tracking.id}`);
        await expect(shows(page, tracking)).toBeVisible();
        const other = await context.newPage();
        await signIn(other, info, second, true);
        const theirs = await storedToken(other);

        await page.bringToFront();
        await page.route("**/api/profile/", async (route) => {
            await held;
            await route.continue();
        });
        await expireOwnToken(page);
        const reading = page.waitForRequest("**/api/profile/");
        // not every browser keeps the page in memory under test, so this stands in for Back
        await page.evaluate(() =>
            window.dispatchEvent(
                new PageTransitionEvent("pageshow", { persisted: true }),
            ),
        );
        await reading;
        await expect(shows(page, tracking)).toHaveCount(0);
        await expect(watchlistIn(page)).toHaveAttribute(
            "aria-disabled",
            "true",
        );
        await watchlistIn(page).click({ force: true });
        expect(await isWatchlisted(page, theirs, tracking.id)).toBe(false);

        release();
        await expect(shows(page, second)).toBeVisible();
        await expect(watchlistIn(page)).toHaveAttribute(
            "aria-pressed",
            "false",
        );
        expect(await isWatchlisted(page, theirs, tracking.id)).toBe(false);
    } finally {
        release();
        listOrderAccount("remove", second);
    }
});
