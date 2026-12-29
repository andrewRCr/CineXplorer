import { randomUUID } from "node:crypto";
import type { Page, Request, TestInfo } from "@playwright/test";
import { listOrderAccount, startSession } from "./list-order-account";
import { submitLogin } from "./login";
import { menuOpened } from "./page-geometry";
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
    await submitForm(tab, info, account, rememberMe);
}

/** sign in with the form the tab already shows */
async function submitForm(
    tab: Page,
    info: TestInfo,
    account: Account,
    rememberMe: boolean,
) {
    await tab
        .getByLabel("Username or email address", { exact: true })
        .fill(account.username);
    await tab.getByLabel("Password", { exact: true }).fill(account.password);
    if (rememberMe) await tab.getByText("Remember me", { exact: true }).click();
    await submitLogin(tab, info, () =>
        tab.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
    await expect(shows(tab, account)).toBeVisible();
}

/** come back to the sign-in page from GitHub, which leaves the browser a session cookie */
async function returnFromProvider(tab: Page, account: Account) {
    await tab.context().addCookies([
        {
            name: "sessionid",
            value: startSession(account),
            url: target.baseURL,
            httpOnly: true,
            sameSite: "Lax",
        },
    ]);
    await tab.evaluate(() =>
        sessionStorage.setItem("oauth_in_progress", "github"),
    );
    await tab.goto("/login");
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

            // the sign-in page loads first, and the film's again for someone remembered
            const loaded = { timeout: 15000 };
            if (rememberMe) {
                await expect(shows(page, second)).toBeVisible(loaded);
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
                        hasText: "Session expired. Please sign in again.",
                    }),
                ).toBeAttached(loaded);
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

for (const someoneElse of [false, true]) {
    test(`a restored page whose sign-in has ended loads once, where it was (someone else remembered: ${someoneElse})`, async ({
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
        // not every browser keeps the page in memory under test, so this stands in for Back
        const restore = () =>
            page.evaluate(() => {
                // the page may start to leave at once
                setTimeout(() =>
                    window.dispatchEvent(
                        new PageTransitionEvent("pageshow", {
                            persisted: true,
                        }),
                    ),
                );
            });
        try {
            await signIn(page, info, tracking, false);
            await page.goto(`/movie/${tracking.id}`);
            await expect(shows(page, tracking)).toBeVisible();
            if (someoneElse)
                await signIn(await context.newPage(), info, second, true);
            else await context.clearCookies({ name: "refresh_token" });
            await page.bringToFront();
            let loads = 0;
            page.on("load", () => loads++);

            // its own sign-in still works
            const read = page.waitForResponse("**/api/profile/");
            await restore();
            await read;
            await expect(shows(page, tracking)).toBeVisible();
            expect(loads).toBe(0);

            await expireOwnToken(page);
            await restore();
            await expect(
                someoneElse
                    ? shows(page, second)
                    : page
                          .getByRole("banner")
                          .getByRole("link", { name: "Sign in" }),
            ).toBeVisible();
            await expect(shows(page, tracking)).toHaveCount(0);
            await page.waitForLoadState();
            expect(loads).toBe(1);
            await expect(page).toHaveURL(new RegExp(`/movie/${tracking.id}$`));
        } finally {
            listOrderAccount("remove", second);
        }
    });
}

test("signing out ends both of one person's sign-ins", async ({
    page,
    context,
    tracking,
}, info) => {
    test.setTimeout(60000);
    await signIn(page, info, tracking, false);
    // a new tab doesn't know of a sign-in kept for one tab, so they sign in there through GitHub
    const other = await context.newPage();
    await other.goto("/login");
    await returnFromProvider(other, tracking);

    await page.bringToFront();
    await shows(page, tracking).click();
    await menuOpened(page.getByRole("menu"));
    const answered = page.waitForResponse("**/api/logout/");
    await page.getByRole("menuitem", { name: "Sign out", exact: true }).click();
    expect((await answered).ok()).toBe(true);

    for (const tab of [page, other]) {
        await tab.goto("/browse");
        await expect(
            tab
                .getByRole("banner")
                .getByRole("link", { name: "Sign in", exact: true }),
        ).toBeVisible({ timeout: 15000 });
        await expect(shows(tab, tracking)).toHaveCount(0);
    }
});

for (const { theirs, now } of [
    { theirs: "remembered", now: "through GitHub" },
    { theirs: "through GitHub", now: "remembered" },
    { theirs: "through GitHub", now: "through GitHub" },
]) {
    test(`a page saves nothing for someone who signed in since (first person ${theirs}, second ${now})`, async ({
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
        const enter = (tab: Page, account: Account, how: string) =>
            how === "remembered"
                ? submitForm(tab, info, account, true)
                : returnFromProvider(tab, account);
        try {
            // the second person's sign-in form was open before anyone signed in
            const other = await context.newPage();
            await other.goto("/login");
            await page.goto("/login");
            await enter(page, tracking, theirs);
            // making the second person's session blocks this process, and a read of the log held up meanwhile would
            // leave with their cookie
            const logRead = page.waitForResponse(
                `**/api/user-movie-data/${tracking.id}/entries`,
            );
            await page.goto(`/movie/${tracking.id}`);
            await logRead;
            await expect(shows(page, tracking)).toBeVisible();
            const watchlist = watchlistIn(page);
            await expect(watchlist).toHaveAttribute("aria-pressed", "false");
            await enter(other, second, now);

            await page.bringToFront();
            await expect(shows(page, tracking)).toBeVisible();
            const answers: number[] = [];
            const saves: string[] = [];
            const isSave = (request: Request) =>
                request.method() === "PATCH" &&
                new URL(request.url()).pathname ===
                    `/api/user-movie-data/${tracking.id}`;
            page.on("request", (request) => {
                if (isSave(request)) saves.push(request.url());
            });
            page.on("response", (response) => {
                if (isSave(response.request())) answers.push(response.status());
            });
            await watchlist.click();

            // the page loads again as the second person, with nothing saved for them
            await expect(shows(page, second)).toBeVisible({ timeout: 15000 });
            // two provider sign-ins leave the page no token to compare, so the save goes and the server refuses it
            const refused = theirs === now;
            expect(saves).toHaveLength(refused ? 1 : 0);
            expect(answers).toEqual(refused ? [412] : []);
            await expect(shows(page, tracking)).toHaveCount(0);
            await expect(page).toHaveURL(new RegExp(`/movie/${tracking.id}$`));
            await expect(watchlist).toHaveAttribute("aria-pressed", "false");
        } finally {
            listOrderAccount("remove", second);
        }
    });
}
