import type { Page } from "@playwright/test";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { pressSignOut } from "./login";
import { ancestor, boxOf, pageWidth, textLines } from "./page-geometry";
import { pageRoom } from "./phone-shell";
import { barsFoot, withRing } from "./settled-focus";
import { target } from "./target";
import { atTextSizes } from "./text-size";
import { color } from "./tracking-input";
import { gate } from "../tests/helpers/web-locks";

const section = "Who else handles your data";
const privacyFragment = "/privacy#who-else-handles-your-data";
const legalPages = [
    ["Privacy Policy", "/privacy"],
    ["Terms of Service", "/terms"],
];

async function expectSectionBelowTopBar(page: Page, name = section) {
    const heading = page.getByRole("heading", { level: 2, name, exact: true });
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect
        .poll(async () => {
            const destination = await heading.boundingBox();
            if (!destination) return false;
            const gap = destination.y - (await barsFoot(page));
            return gap >= 8 && gap <= 11;
        })
        .toBe(true);
}

for (const [label, path] of legalPages) {
    test(`keyboard activation of the Home footer opens the ${label} at the top`, async ({
        page,
    }, info) => {
        await page.goto("/");
        await expect(
            page.getByRole("region", { name: "What you can do" }),
        ).toBeVisible();
        await scanPage(page, info);
        const footerLink = page
            .getByRole("contentinfo")
            .getByRole("link", { name: label });
        await footerLink.focus();
        await expect
            .poll(() => page.evaluate(() => window.scrollY))
            .toBeGreaterThan(0);
        await footerLink.press("Enter");

        await expect(page).toHaveURL(path);
        const title = page.getByRole("heading", {
            level: 1,
            name: `CineXplorer ${label}`,
        });
        await expect(title).toBeInViewport();
        await expect(title).toBeFocused();
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        await scanPage(page, info);
    });
}

test.describe("privacy policy at phone width", () => {
    test.use({ viewport: { width: 360, height: 800 } });

    test("does not scroll the document sideways", async ({ page }) => {
        await page.goto("/privacy");
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: "CineXplorer Privacy Policy",
            }),
        ).toBeVisible();
        // hidden scrollbars still leave their space beside the body, where overflow must count
        expect(
            await page.evaluate(
                () =>
                    document.documentElement.scrollWidth -
                    document.body.clientWidth,
            ),
        ).toBe(0);
    });
});

for (const width of [360, 1280]) {
    test(`the cookie table shows its keyboard focus ring at ${width}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto("/privacy#cookies-and-browser-storage");
        await expect(
            page.getByRole("heading", {
                level: 2,
                name: "Cookies and browser storage",
                exact: true,
            }),
        ).toBeFocused();

        const table = page.getByRole("region", {
            name: "Cookie table",
            exact: true,
        });
        await page.keyboard.press("Tab");
        await expect(table).toBeFocused();
        await expect(table).toHaveCSS("outline-style", "solid");
        await expect(table).toHaveCSS("outline-width", "2px");
        await expect(table).toHaveCSS("outline-offset", "2px");
        await expect(table).toHaveCSS(
            "outline-color",
            await color(table, "ring"),
        );

        const ring = await withRing(table);
        const pageWidth = await page.evaluate(
            () => document.documentElement.clientWidth,
        );
        expect(ring.left).toBeGreaterThanOrEqual(0);
        expect(ring.right).toBeLessThanOrEqual(pageWidth);
        if (width === 360) {
            // the table is taller than the room between the bars, so part of it shows there
            await expect
                .poll(async () => {
                    const { top, bottom } = await withRing(table);
                    const room = await pageRoom(page);
                    return top < room.bottom && bottom > room.top;
                })
                .toBe(true);
        }
    });
}

test("an in-page privacy link lands below the top bar", async ({ page }) => {
    await page.goto("/privacy");
    await page.getByRole("link", { name: section }).click();

    await expect(page).toHaveURL(privacyFragment);
    await expectSectionBelowTopBar(page);
});

test("a direct privacy fragment lands below the top bar", async ({ page }) => {
    await page.goto(privacyFragment);

    await expectSectionBelowTopBar(page);
});

const accountSection = "3. Your account";

async function openTermsWithFontsHeld(
    page: Page,
    fonts: ReturnType<typeof gate>,
) {
    await page.route(/\.ttf(?:\?|$)/, async (route) => {
        await fonts.wait;
        await route.continue();
    });
    await page.goto("/terms#3-your%2Daccount", {
        waitUntil: "domcontentloaded",
    });
    const heading = page.getByRole("heading", {
        level: 2,
        name: accountSection,
        exact: true,
    });
    await expect(heading).toBeFocused();
    expect(await page.evaluate(() => document.fonts.status)).toBe("loading");
    return heading;
}

test("a direct terms fragment stays below the top bar after fonts load", async ({
    page,
}) => {
    const fonts = gate();
    try {
        const heading = await openTermsWithFontsHeld(page, fonts);
        await expectSectionBelowTopBar(page, accountSection);
        fonts.release();
        await page.evaluate(async () => {
            await document.fonts.ready;
        });
        await expectSectionBelowTopBar(page, accountSection);
        await expect(heading).toBeFocused();
    } finally {
        fonts.release();
    }
});

test("manual scrolling away from a legal fragment survives font loading", async ({
    page,
}) => {
    const fonts = gate();
    try {
        const heading = await openTermsWithFontsHeld(page, fonts);
        const readScroll = () => page.evaluate(() => window.scrollY);
        const initialScroll = await readScroll();
        await page.mouse.wheel(0, 650);
        await expect.poll(readScroll).toBeGreaterThan(initialScroll + 400);
        await expect(heading).toBeFocused();

        fonts.release();
        await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
        });
        expect(await readScroll()).toBeGreaterThan(initialScroll + 400);
    } finally {
        fonts.release();
    }
});

test("manual scrolling away from a legal fragment survives a late page load", async ({
    page,
}) => {
    const pageLoad = gate();
    try {
        // an image that loads late holds the page's load event while the fonts load freely
        await page.route("**/held-page-load.png", async (route) => {
            await pageLoad.wait;
            await route.fulfill({ status: 404 });
        });
        await page.addInitScript(() => {
            document.addEventListener("DOMContentLoaded", () => {
                const image = document.createElement("img");
                image.src = "/held-page-load.png";
                image.alt = "";
                document.body.append(image);
            });
        });
        await page.goto("/terms#3-your%2Daccount", {
            waitUntil: "domcontentloaded",
        });
        const heading = page.getByRole("heading", {
            level: 2,
            name: accountSection,
            exact: true,
        });
        await expect(heading).toBeFocused();
        // WebKit resolves `document.fonts.ready` only once the page has loaded, so wait on the fonts' status
        await expect
            .poll(() => page.evaluate(() => document.fonts.status))
            .toBe("loaded");
        const readScroll = () => page.evaluate(() => window.scrollY);
        const initialScroll = await readScroll();
        await page.mouse.wheel(0, 650);
        await expect.poll(readScroll).toBeGreaterThan(initialScroll + 400);
        expect(await page.evaluate(() => document.readyState)).not.toBe(
            "complete",
        );

        pageLoad.release();
        await page.evaluate(async () => {
            if (document.readyState !== "complete") {
                await new Promise((resolve) =>
                    window.addEventListener("load", resolve, { once: true }),
                );
            }
            await new Promise((resolve) => setTimeout(resolve));
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
        });
        expect(await readScroll()).toBeGreaterThan(initialScroll + 400);
    } finally {
        pageLoad.release();
    }
});

for (const [path, heading] of [
    ["/privacy#who%2Delse-handles-your-data", section],
    ["/terms#3-your%2Daccount", "3. Your account"],
]) {
    test(`an encoded legal fragment focuses the section at ${path}`, async ({
        page,
    }) => {
        await page.goto(path);
        await expectSectionBelowTopBar(page, heading);
        await expect(
            page.getByRole("heading", { level: 2, name: heading, exact: true }),
        ).toBeFocused();
    });
}

test("an encoded fragment for the navbar opens the legal document at the top", async ({
    page,
}) => {
    await page.goto(privacyFragment);
    await expectSectionBelowTopBar(page);
    await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(0);

    const search = page.getByRole("combobox", {
        name: "Search films",
        exact: true,
    });
    const id = await search.getAttribute("id");
    expect(id).toBeTruthy();
    const fragment = Array.from(
        id ?? "",
        (character) =>
            `%${character.charCodeAt(0).toString(16).padStart(2, "0")}`,
    ).join("");
    const path = `/privacy#${fragment}`;

    // keep the initial scroll position until the app handles the history update
    await page.evaluate((url) => {
        history.replaceState(
            { ...history.state, key: "navbar-fragment" },
            "",
            url,
        );
        window.dispatchEvent(
            new PopStateEvent("popstate", { state: history.state }),
        );
    }, path);

    await expect(page).toHaveURL(path);
    await expect
        .poll(() =>
            search.evaluate((input) => ({
                scrollY: window.scrollY,
                searchFocused: document.activeElement === input,
            })),
        )
        .toEqual({ scrollY: 0, searchFocused: false });
});

const viewer = { id: 123, username: "legal-reader", email_verified: true };
const registered =
    "Account created! Check your email to verify your account before signing in.";
const verified = "Email verified. You can now sign in.";
const reset = "Password reset. You can now sign in with your new password.";

async function holdResponse(
    page: Page,
    path: string,
    json: object,
    status = 200,
) {
    const requested = gate();
    const reply = gate();
    await page.route(new URL(path, target.baseURL).href, async (route) => {
        requested.release();
        await reply.wait;
        await route.fulfill({ status, json });
    });
    return { requested: requested.wait, release: reply.release };
}

async function mockPasswordSession(page: Page) {
    const claims = Buffer.from(
        JSON.stringify({
            exp: Math.floor(Date.now() / 1000) + 300,
            user_id: viewer.id,
            token_type: "access",
        }),
    ).toString("base64url");
    await page.route("**/api/profile/", (route) =>
        route.fulfill({ json: viewer }),
    );
    return { user_id: viewer.id, access_token: `e30.${claims}.fixture` };
}

async function openLegalFooterLink(page: Page, label = "Privacy Policy") {
    await page
        .getByRole("contentinfo")
        .getByRole("link", { name: label })
        .click();
    await expect(
        page.getByRole("heading", { level: 1, name: `CineXplorer ${label}` }),
    ).toBeVisible();
}

async function submitPasswordSignIn(page: Page) {
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(viewer.username);
    await page
        .getByLabel("Password", { exact: true })
        .fill("Not-a-real-password!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test.describe("account actions completing on a legal page", () => {
    test.skip(target.name === "staging", "Uses synthetic account responses");

    test("password sign-in leaves the selected document open", async ({
        page,
    }, info) => {
        const session = await mockPasswordSession(page);
        const signIn = await holdResponse(page, "/api/token/", session);
        await page.goto("/login?next=%2Fwatchlist");
        await expect(
            page.getByRole("button", { name: "Sign in", exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
        await submitPasswordSignIn(page);
        try {
            await signIn.requested;
            await openLegalFooterLink(page);
        } finally {
            signIn.release();
        }
        await expect(
            page.getByRole("button", { name: viewer.username }),
        ).toBeVisible();
        await expect(page).toHaveURL("/privacy");
        await scanPage(page, info);
    });

    test("registration gives the verification instructions on the selected document", async ({
        page,
    }, info) => {
        const registration = await holdResponse(
            page,
            "/api/register/",
            {
                user_id: viewer.id,
                email: "legal-reader@example.com",
                email_sent: true,
            },
            201,
        );
        await page.goto("/register");
        await expect(
            page.getByRole("button", { name: "Create account", exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
        await page.getByLabel("CineXplorer username").fill(viewer.username);
        await page.getByLabel("Email address").fill("legal-reader@example.com");
        await page
            .getByLabel("Password", { exact: true })
            .fill("Not-a-real-password!");
        await page
            .getByRole("button", { name: "Create account", exact: true })
            .click();
        try {
            await registration.requested;
            await openLegalFooterLink(page);
        } finally {
            registration.release();
        }
        await expect(
            page.getByText(registered, { exact: true }).first(),
        ).toBeVisible();
        await expect(page).toHaveURL("/privacy");
        await scanPage(page, info);
    });

    for (const action of [
        {
            name: "email verification",
            query: "verify",
            endpoint: "/api/verify-email/",
            button: "Complete verification",
            status: 200,
            message: verified,
        },
        {
            name: "password reset",
            query: "reset",
            endpoint: "/_allauth/browser/v1/auth/password/reset",
            button: "Reset password",
            status: 401,
            message: reset,
        },
    ]) {
        test(`${action.name} leaves the legal address in place after the dialog is closed`, async ({
            page,
        }, info) => {
            const reply = await holdResponse(
                page,
                action.endpoint,
                { email: "legal-reader@example.com" },
                action.status,
            );
            await page.goto(`/login?${action.query}=fixture-key`);
            if (action.query === "reset") {
                await page
                    .getByLabel("New password", { exact: true })
                    .fill("Not-a-real-password!");
                await page
                    .getByLabel("Confirm password", { exact: true })
                    .fill("Not-a-real-password!");
            }
            await page
                .getByRole("button", { name: action.button, exact: true })
                .click();
            try {
                await reply.requested;
                await page.keyboard.press("Escape");
                await expect(page.getByRole("dialog")).toBeHidden();
                await scanPage(page, info);
                await openLegalFooterLink(page);
            } finally {
                reply.release();
            }
            await expect(
                page.getByText(action.message, { exact: true }),
            ).toBeVisible();
            await expect(page).toHaveURL("/privacy");
            await scanPage(page, info);
        });
    }

    test("sign-out reconciles the session on the selected document", async ({
        page,
    }, info) => {
        const session = await mockPasswordSession(page);
        await page.route("**/api/token/", (route) =>
            route.fulfill({ json: session }),
        );
        const signOut = await holdResponse(page, "/api/logout/", {
            message: "Logged out",
        });
        await page.goto("/login?next=%2Fprivacy");
        await expect(
            page.getByRole("button", { name: "Sign in", exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
        await submitPasswordSignIn(page);
        const account = page.getByRole("button", { name: viewer.username });
        await expect(account).toBeVisible();
        await expect(page).toHaveURL("/privacy");
        await scanPage(page, info);
        await account.click();
        await pressSignOut(page);
        try {
            await signOut.requested;
            await openLegalFooterLink(page, "Terms of Service");
            const refreshed = page.waitForEvent("load");
            signOut.release();
            await refreshed;
        } finally {
            signOut.release();
        }
        await expect(page).toHaveURL("/terms");
        await expect(
            page.getByRole("link", { name: "Sign in", exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
    });

    for (const [label, path] of legalPages) {
        test(`the signed-out notice leaves the ${label} address intact during navigation`, async ({
            page,
        }, info) => {
            const session = await holdResponse(
                page,
                "/_allauth/browser/v1/auth/session",
                { status: 401 },
                401,
            );
            await page.goto("/login?signed_out=true");
            const loginTitle = page.getByRole("heading", {
                level: 1,
                name: "Sign in",
                exact: true,
            });
            try {
                await session.requested;
                await expect(loginTitle).toBeVisible();
                const footerLink = page
                    .getByRole("contentinfo")
                    .getByRole("link", { name: label });
                // update history first to hold the router commit across the session reply
                await footerLink.evaluate((link) => {
                    history.pushState(
                        {
                            key: "legal-destination",
                            idx: history.state.idx + 1,
                        },
                        "",
                        link.getAttribute("href"),
                    );
                });
                await expect(page).toHaveURL(path);
            } finally {
                session.release();
            }
            await expect(
                page
                    .getByRole("banner")
                    .getByRole("link", { name: "Sign in", exact: true }),
            ).toBeVisible();
            await page.evaluate(
                () =>
                    new Promise<void>((resolve) => {
                        requestAnimationFrame(() =>
                            requestAnimationFrame(() => resolve()),
                        );
                    }),
            );
            await expect(loginTitle).toBeVisible();
            await expect(page).toHaveURL(path);
            await page.evaluate(() => {
                window.dispatchEvent(
                    new PopStateEvent("popstate", { state: history.state }),
                );
            });
            await expect(
                page.getByRole("heading", {
                    level: 1,
                    name: `CineXplorer ${label}`,
                }),
            ).toBeVisible();
            await scanPage(page, info);
        });

        test(`a rejected renewal reconciles the session on ${path}`, async ({
            page,
        }, info) => {
            const session = await mockPasswordSession(page);
            await page.route("**/api/token/", (route) =>
                route.fulfill({ json: session }),
            );
            await page.route("**/api/auth/refresh", (route) =>
                route.fulfill({
                    status: 401,
                    json: { detail: "Session expired" },
                }),
            );
            const save = await holdResponse(
                page,
                "/api/user-movie-data/1",
                {
                    detail: "Unauthorized",
                },
                401,
            );
            await page.goto("/login?next=%2Fbrowse");
            await expect(
                page.getByRole("button", { name: "Sign in", exact: true }),
            ).toBeVisible();
            await scanPage(page, info);
            await submitPasswordSignIn(page);
            const account = page.getByRole("button", { name: viewer.username });
            await expect(account).toBeVisible();
            await expect(page).toHaveURL("/browse");
            const movie = page.getByRole("article", {
                name: "Movie 1",
                exact: true,
            });
            await movie
                .getByRole("img", { name: "Movie 1", exact: true })
                .hover();
            await scanPage(page, info);
            await movie
                .getByRole("button", { name: "Watchlist", exact: true })
                .click();
            try {
                await save.requested;
                await openLegalFooterLink(page, label);
                await expect(account).toBeVisible();
            } finally {
                save.release();
            }
            await expect(
                page.getByRole("link", { name: "Sign in", exact: true }),
            ).toBeVisible();
            await expect(account).toHaveCount(0);
            await expect(page).toHaveURL(path);
            await scanPage(page, info);
        });
    }
});

// the contact address in the narrowest window, at larger text sizes and with wider text spacing

for (const { size, test } of atTextSizes(16, 20, 24)) {
    const spaced = size === 16;
    for (const [label, path] of legalPages) {
        test(`the ${label}'s contact address stays in a 320px window at ${size}px default text${spaced ? " with wide text spacing" : ""}`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width: 320, height: 844 });
            await page.goto(path);
            const title = page.getByRole("heading", {
                level: 1,
                name: `CineXplorer ${label}`,
                exact: true,
            });
            await expect(title).toBeVisible();
            if (spaced)
                await page.addStyleTag({
                    content:
                        "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }",
                });
            // a development build's footer has a row of debug links that is wider than the narrowest window
            await ancestor(
                page
                    .getByRole("contentinfo")
                    .getByText("Debug:", { exact: true }),
            ).evaluateAll((rows) => {
                for (const row of rows) row.style.display = "none";
            });
            await page.evaluate(() =>
                document.fonts.ready.then(() => undefined),
            );
            await scanPage(page, info);

            const column = await boxOf(title);
            const addresses = page.getByRole("link", {
                name: "cinexplorer@andrewcreekmore.dev",
                exact: true,
            });
            await expect(addresses).not.toHaveCount(0);
            for (const address of await addresses.all())
                for (const { left, right } of await textLines(address)) {
                    expect.soft(left).toBeGreaterThanOrEqual(column.x);
                    expect
                        .soft(right, "a line of the address ends in the column")
                        .toBeLessThanOrEqual(column.x + column.width + 1);
                }
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth),
                "the page's width",
            ).toBeLessThanOrEqual(await pageWidth(page));
        });
    }
}
