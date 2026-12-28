import type { Page } from "@playwright/test";
import type { components } from "@/types/api";
import { gate } from "../tests/helpers/web-locks";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { target } from "./target";

test.skip(target.name === "staging", "Uses a simulated OAuth return");

const profile = {
    id: 7,
    username: "viewer",
    email: "viewer@example.test",
    email_verified: true,
} satisfies components["schemas"]["UserProfileSchema"];

const entries = {
    record: {
        tmdb_id: 3,
        user_watched: false,
        user_on_watchlist: false,
        user_liked: false,
        user_next_up: false,
        user_favorite: false,
        user_rating: null,
        has_entries: false,
        last_logged_on: null,
    },
    entries: [],
} satisfies components["schemas"]["MovieEntriesSchema"];

const browseEndpoint = /\/api\/movies\/browse(?:\?|$)/;
const draft = "A note worth keeping";

type OAuthTestWindow = Window & {
    oauthDisplayTimers?: () => number;
    finishOAuthLoading?: () => void;
    finishOAuthDisplay?: () => void;
};

async function holdSignIn(page: Page, address: string, previous?: string) {
    const profileResponse = gate();
    const now = Date.now();
    const token =
        [
            { alg: "HS256", typ: "JWT" },
            {
                exp: Math.floor(now / 1000) + 300,
                user_id: profile.id,
                token_type: "access",
            },
        ]
            .map((part) =>
                Buffer.from(JSON.stringify(part)).toString("base64url"),
            )
            .join(".") + ".signature";

    await page.clock.setFixedTime(now);
    await page.route("**/api/profile/", async (route) => {
        await profileResponse.wait;
        await route.fulfill({ json: profile });
    });
    await page.route("**/api/user-movie-data/3/entries", (route) =>
        route.fulfill({ json: entries }),
    );
    await page.route(
        /\/api\/user-movie-data\/(?:entries|movies)\/?(?:\?|$)/,
        (route) => {
            const empty = createMockMoviePage([]);
            const { page, total_pages, total_results, results } = empty;
            return route.fulfill({
                json: /\/entries\/?$/.test(
                    new URL(route.request().url()).pathname,
                )
                    ? { page, total_pages, total_results, results }
                    : empty,
            });
        },
    );
    await page.route("**/_allauth/browser/v1/auth/session", (route) =>
        route.fulfill({ status: 401, json: { status: 401 } }),
    );
    await page.route("**/api/auth/refresh", (route) =>
        route.fulfill({ status: 401, json: {} }),
    );
    await page.addInitScript(
        ({ address, previous, token }) => {
            if (previous) {
                history.replaceState({ key: "previous", idx: 0 }, "", previous);
                history.pushState({ key: "login", idx: 1 }, "", address);
            }
            localStorage.setItem("access_token", token);
            sessionStorage.setItem("oauth_in_progress", "google");
            sessionStorage.setItem("oauth_start_time", String(Date.now()));

            // keep the fast OAuth return's display window open until Log has a draft
            const browser: OAuthTestWindow = window;
            const schedule = browser.setTimeout.bind(browser);
            const cancel = browser.clearTimeout.bind(browser);
            const pending = new Map<number, () => void>();
            browser.setTimeout = (callback, delay, ...args: unknown[]) => {
                if (delay !== 500 || typeof callback !== "function") {
                    return schedule(callback, delay, ...args);
                }
                const id = schedule(() => {}, delay);
                pending.set(id, () => callback(...args));
                return id;
            };
            browser.clearTimeout = (id) => {
                if (id !== undefined) pending.delete(id);
                cancel(id);
            };
            browser.oauthDisplayTimers = () => pending.size;
            browser.finishOAuthLoading = () => {
                const loadingTimer = pending.entries().next().value;
                if (!loadingTimer) return;
                const [id, callback] = loadingTimer;
                pending.delete(id);
                sessionStorage.removeItem("oauth_in_progress");
                sessionStorage.removeItem("oauth_start_time");
                callback();
            };
            browser.finishOAuthDisplay = () => {
                browser.setTimeout = schedule;
                browser.clearTimeout = cancel;
                for (const callback of pending.values()) callback();
                pending.clear();
            };
        },
        { address, previous, token },
    );
    return profileResponse.release;
}

const scenarios = [
    [
        "Browse with results pending",
        "/login",
        "/browse",
        "/browse",
        "All films",
        "cancel",
    ],
    ["Browse", "/login", "/browse", "/browse", "All films", "discard"],
    [
        "Browse collapses repeated slashes",
        "/login",
        "/browse//?genres=27",
        "/browse/?genres=27",
        "All films",
        "discard",
    ],
    ["Back to Browse", "/login", "/browse", "/browse", "All films", "back"],
    ["Featured redirects to Home", "/login", "/featured", "/", "", "discard"],
    [
        "Watchlist collapses repeated slashes",
        "/login",
        "/watchlist//",
        "/watchlist/",
        "",
        "discard",
    ],
    [
        "blank Search redirects to Home",
        "/login",
        "/search?query=%20",
        "/",
        "",
        "discard",
    ],
    [
        "Watchlist clears the default sort",
        "/login",
        "/watchlist?sort=added",
        "/watchlist",
        "",
        "discard",
    ],
    [
        "Upcoming clears the unsupported year",
        "/login",
        "/browse/upcoming?minYear=1990&genres=27",
        "/browse/upcoming?genres=27",
        "Coming soon",
        "discard",
    ],
    [
        "Browse drops an unknown genre",
        "/login",
        "/browse?genres=99999,27",
        "/browse?genres=27",
        "All films",
        "discard",
    ],
    [
        "encoded sign-in path",
        "/lo%67in",
        "/browse",
        "/browse",
        "All films",
        "discard",
    ],
] as const;

for (const [name, login, next, destination, tab, action] of scenarios) {
    test(`Log after sign-in · ${name}`, async ({ page }, info) => {
        const address = `${login}?next=${encodeURIComponent(next)}`;
        const releaseProfile = await holdSignIn(
            page,
            address,
            action === "back" ? next : undefined,
        );
        const browseResults = gate();
        const browseRequested = gate();
        if (action === "cancel") {
            await page.route(browseEndpoint, async (route) => {
                browseRequested.release();
                await browseResults.wait;
                await route.fallback();
            });
        }

        try {
            await page.goto(address, { waitUntil: "domcontentloaded" });
            await page.waitForFunction(
                () =>
                    ((window as OAuthTestWindow).oauthDisplayTimers?.() ?? 0) >=
                    2,
            );
            releaseProfile();

            const log = page.getByRole("button", { name: "Log", exact: true });
            await expect(log).toBeVisible();
            await page.evaluate(() =>
                (window as OAuthTestWindow).finishOAuthLoading?.(),
            );
            await expect(
                page.getByLabel("Username or email address", { exact: true }),
            ).toBeVisible();
            await scanPage(page, info);
            await log.click();
            const dialog = page.getByRole("dialog", { name: "Review or log" });
            const review = dialog.getByRole("textbox", { name: "Review" });
            await dialog
                .getByRole("combobox", { name: "Film" })
                .fill("Movie 3");
            await dialog
                .getByRole("option", { name: "Movie 3 1981", exact: true })
                .click();
            await review.fill(draft);
            await expect(review).toHaveValue(draft);
            await expect(page).toHaveURL(address);

            if (action === "back") {
                await page.goBack();
            } else {
                await page.evaluate(() =>
                    (window as OAuthTestWindow).finishOAuthDisplay?.(),
                );
                if (action === "cancel") await browseRequested.wait;
            }

            await expect(page).toHaveURL(destination);
            if (tab) {
                // the modal hides the rest of the page from the accessibility tree
                const currentTab = page.getByRole("link", {
                    name: tab,
                    exact: true,
                    includeHidden: true,
                });
                await expect(currentTab).toBeVisible();
                await expect(currentTab).toHaveAttribute(
                    "aria-current",
                    "page",
                );
            } else if (destination.startsWith("/watchlist")) {
                await expect(
                    page.getByRole("heading", {
                        name: "Watchlist",
                        level: 1,
                        includeHidden: true,
                    }),
                ).toBeVisible();
            } else {
                await expect(
                    page.getByText(
                        "Films you add to your watchlist will show up here.",
                    ),
                ).toBeVisible();
            }
            if (action === "back") {
                await expect(dialog).toBeHidden();
                await page.keyboard.press("Tab");
                await expect(
                    page.getByRole("link", {
                        name: "CineXplorer",
                        exact: true,
                    }),
                ).toBeFocused();
                await scanPage(page, info);
                return;
            }

            if (action === "cancel") {
                await expect(
                    page.getByText("Loading results...", { exact: true }),
                ).toBeVisible();
            }
            await expect(review).toHaveValue(draft);
            browseResults.release();
            if (action === "cancel") await review.clear();
            await dialog.getByRole("button", { name: "Cancel" }).click();
            if (action === "discard") {
                const confirmation = page.getByRole("alertdialog", {
                    name: "Discard your review?",
                });
                await confirmation
                    .getByRole("button", { name: "Discard" })
                    .click();
                await expect(confirmation).toBeHidden();
            }
            await expect(dialog).toBeHidden();
            await expect(log).toBeFocused();
            await scanPage(page, info);
        } finally {
            releaseProfile();
            browseResults.release();
        }
    });
}
