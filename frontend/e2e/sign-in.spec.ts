import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { pressSignOut, submitLogin } from "./login";
import { pageRoom } from "./phone-shell";
import { target } from "./target";
import { atTextSizes } from "./text-size";
import type { Locator, Page } from "@playwright/test";

for (const [link, path, prompt, back] of [
    ["Create account", "/register", "Already have an account?", "Sign in"],
    [
        "Forgot password?",
        "/forgot-password",
        "Remember your password?",
        "Sign in",
    ],
] as const) {
    test(`preserves Watchlist when opening ${link} and returning to sign-in`, async ({
        page,
    }, info) => {
        const next = "?next=%2Fwatchlist";
        await page.goto("/watchlist");
        await expect(page).toHaveURL(
            new URL(`/login${next}`, target.baseURL).href,
        );
        const username = page.getByLabel("Username or email address");
        await expect(username).toBeVisible();
        await scanPage(page, info);
        await page.getByRole("link", { name: link, exact: true }).click();
        await expect(page).toHaveURL(
            new URL(`${path}${next}`, target.baseURL).href,
        );
        await expect(
            page.getByLabel("Email address", { exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
        await page
            .getByText(prompt)
            .getByRole("link", { name: back, exact: true })
            .click();
        await expect(page).toHaveURL(
            new URL(`/login${next}`, target.baseURL).href,
        );
        await expect(username).toBeVisible();
    });
}

async function alertLayout(page: Page, alert: Locator) {
    const viewport = page.viewportSize();
    const room =
        viewport && viewport.width < 1024 ? await pageRoom(page) : undefined;
    const [box, usernameLabel, passwordLabel, username, password, barFoot] =
        await Promise.all([
            alert.boundingBox(),
            page
                .getByText("Username or email address", { exact: true })
                .boundingBox(),
            page
                .locator("label")
                .filter({ hasText: /^Password$/ })
                .boundingBox(),
            page
                .getByLabel("Username or email address", { exact: true })
                .boundingBox(),
            page.getByLabel("Password", { exact: true }).boundingBox(),
            room?.top ??
                page
                    .getByRole("banner")
                    .boundingBox()
                    .then((banner) => banner && banner.y + banner.height),
        ]);
    if (
        !box ||
        !usernameLabel ||
        !passwordLabel ||
        !username ||
        !password ||
        barFoot === null ||
        !viewport
    ) {
        throw new Error(
            "Sign-in alert, labels and fields must have visible bounds",
        );
    }
    return {
        box,
        usernameLabel,
        passwordLabel,
        withinViewport:
            box.x >= 0 &&
            box.x + box.width <= viewport.width &&
            (!room || (box.y >= room.top && box.y + box.height <= room.bottom)),
        beforeFields:
            box.y + box.height <=
            Math.min(usernameLabel.y, passwordLabel.y, username.y, password.y),
        belowBanner: box.y >= barFoot,
        noHorizontalOverflow: await page.evaluate(
            () =>
                document.documentElement.scrollWidth <=
                document.body.clientWidth,
        ),
    };
}

const rejected = "Unable to authenticate with provided credentials.";
const limited =
    "Too many wrong passwords. Wait up to 15 minutes, or reset your password and sign in with your email address.";
for (const { width, height, status, message } of [
    { width: 390, height: 844, status: 401, message: rejected },
    { width: 768, height: 1024, status: 401, message: rejected },
    { width: 1280, height: 800, status: 401, message: rejected },
    // a phone on its side, whose window shows only part of the form
    { width: 844, height: 390, status: 401, message: rejected },
    { width: 390, height: 844, status: 429, message: limited },
]) {
    test(`a sign-in refused with ${status} is explained above the form at ${width}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height });
        await page.route("**/api/token/", (route) =>
            route.fulfill({
                status,
                json: { [status === 429 ? "detail" : "error"]: message },
            }),
        );
        await page.goto("/login");
        await page
            .getByLabel("Username or email address", { exact: true })
            .fill("browser-viewer");
        await page
            .getByLabel("Password", { exact: true })
            .fill("incorrect-password");
        await page
            .getByRole("button", { name: "Sign in", exact: true })
            .click();
        const alert = page.getByRole("alert").filter({ hasText: message });
        await expect(alert).toBeVisible();
        await expect
            .poll(() => alertLayout(page, alert))
            .toMatchObject({
                withinViewport: true,
                beforeFields: true,
                belowBanner: true,
                noHorizontalOverflow: true,
            });
        await expect(alert).toHaveAttribute("aria-live", "assertive");
        await alert
            .getByRole("button", { name: "Dismiss", exact: true })
            .click();
        await expect(alert).toHaveCount(0);
        await expect(
            page.getByLabel("Username or email address", { exact: true }),
        ).toHaveValue("browser-viewer");
        await expect(page.getByLabel("Password", { exact: true })).toHaveValue(
            "incorrect-password",
        );
    });
}

for (const { size, test } of atTextSizes(20, 24))
    for (const [width, height] of [
        [320, 640],
        [390, 844],
        [1280, 720],
    ])
        test(`a refusal comes into view from the form's foot in ${width}×${height} at ${size}px default text`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height });
            for (const { path, api, status, fields, submit } of [
                {
                    path: "/login",
                    api: "**/api/token/",
                    status: 401,
                    fields: ["Username or email address", "Password"],
                    submit: "Sign in",
                },
                {
                    path: "/register",
                    api: "**/api/register/",
                    status: 409,
                    fields: [
                        "Email address",
                        "CineXplorer username",
                        "Password",
                    ],
                    submit: "Create account",
                },
            ]) {
                const reason = "That can't be used. Check it and try again.";
                await page.route(api, (route) =>
                    route.fulfill({ status, json: { error: reason } }),
                );
                await page.goto(path);
                for (const field of fields)
                    await page
                        .getByLabel(field, { exact: true })
                        .fill(
                            field.startsWith("Email") ? "a@b.co" : "visitor12",
                        );
                await page
                    .getByRole("button", { name: submit, exact: true })
                    .click();
                const alert = page
                    .getByRole("alert")
                    .filter({ hasText: reason });
                await expect(alert).toBeInViewport({ ratio: 1 });
                await expect
                    .poll(async () => (await alert.boundingBox())?.y)
                    .toBeGreaterThanOrEqual((await pageRoom(page)).top);
            }
        });

test("email-verification guidance and resend action fit above the form on a phone", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/token/", (route) =>
        route.fulfill({
            status: 403,
            json: {
                error: "Please verify your email address before signing in. Check your email for the verification link.",
                email: "v***@example.com",
                resend_token: "a".repeat(64),
            },
        }),
    );
    await page.goto("/login");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill("browser-viewer");
    await page.getByLabel("Password", { exact: true }).fill("correct-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    // the card's copy: the app's live region, outside the app root, repeats it for screen readers
    const message = page
        .locator("#root")
        .getByText(
            "Verify your email address to sign in. Use the link we sent to v***@example.com when you signed up, or get a new one below. We delete accounts that aren't verified within 14 days of signing up.",
        );
    await expect(message).toBeVisible();
    const resend = page.getByRole("button", {
        name: "Resend verification",
        exact: true,
    });
    await expect(resend).toBeVisible();
    for (const element of [
        message,
        resend,
        page.getByRole("button", { name: "Dismiss", exact: true }),
    ]) {
        await expect
            .poll(() => alertLayout(page, element))
            .toMatchObject({
                withinViewport: true,
                beforeFields: true,
                belowBanner: true,
                noHorizontalOverflow: true,
            });
    }
});

for (const rememberMe of [false, true]) {
    test(`sign in and sign out through the real session (remember me: ${rememberMe})`, async ({
        page,
    }, info) => {
        await page.goto("/login");
        await expect(
            page.getByLabel("Username or email address", { exact: true }),
        ).toBeVisible();
        const banner = page.getByRole("banner");
        await expect(
            banner.getByRole("link", { name: "Explore", exact: true }),
        ).toBeVisible();
        await expect(
            banner.getByRole("combobox", { name: "Search films", exact: true }),
        ).toBeVisible();
        await expect(
            banner.getByRole("link", { name: "Sign in", exact: true }),
        ).toBeVisible();
        const dimensions = await banner.evaluate((element) => ({
            height: element.getBoundingClientRect().height,
            token: parseFloat(
                getComputedStyle(element).getPropertyValue(
                    "--chakra-sizes-layout-navbar",
                ),
            ),
        }));
        expect(dimensions.height).toBe(dimensions.token);
        await scanPage(page, info);
        await page
            .getByLabel("Username or email address", { exact: true })
            .fill(target.username);
        await page
            .getByLabel("Password", { exact: true })
            .fill(target.password);
        const checkbox = page.getByRole("checkbox", {
            name: "Remember me",
            exact: true,
        });
        if (rememberMe)
            await page.getByText("Remember me", { exact: true }).click();
        await expect(checkbox).toBeChecked({ checked: rememberMe });
        await submitLogin(page, info, () =>
            page
                .getByRole("button", { name: "Sign in", exact: true })
                .last()
                .click(),
        );
        await expect(page).toHaveURL(new URL("/", target.baseURL).href);
        await expect(
            page.getByRole("heading", {
                name: "Popular in theaters",
                exact: true,
            }),
        ).toBeVisible();
        for (const name of ["Explore", "Watchlist", "Library", "History"])
            await expect(
                banner.getByRole("link", { name, exact: true }),
            ).toBeVisible();
        await scanPage(page, info);
        const assertPersistence = async () => {
            const cookie = (await page.context().cookies()).find(
                (item) => item.name === "refresh_token",
            );
            expect(cookie).toBeDefined();
            expect(cookie?.httpOnly).toBe(true);
            expect(cookie?.secure).toBe(true);
            expect(cookie?.sameSite).toBe("Lax");
            if (rememberMe) {
                expect(cookie?.expires).toBeGreaterThan(
                    Date.now() / 1000 + 13 * 86400,
                );
                expect(cookie?.expires).toBeLessThanOrEqual(
                    Date.now() / 1000 + 14 * 86400 + 60,
                );
            } else {
                expect(cookie?.expires).toBe(-1);
            }
        };
        await assertPersistence();
        for (let renewal = 0; renewal < 2; renewal++) {
            const csrf = (await page.context().cookies()).find(
                (item) => item.name === "csrftoken",
            );
            const renewed = await page.request.post(
                new URL("/api/auth/refresh", target.baseURL).href,
                {
                    data: {},
                    headers: {
                        "X-CSRFToken": csrf?.value ?? "",
                        Origin: new URL(target.baseURL).origin,
                        Referer: new URL("/", target.baseURL).href,
                    },
                },
            );
            expect(renewed.status()).toBe(200);
            await assertPersistence();
        }
        const menu = page.getByRole("button", { name: target.username });
        await expect(menu).toBeVisible();
        await expect(
            banner.getByRole("link", { name: "Watchlist", exact: true }),
        ).toBeVisible();
        for (let step = 0; step < 30; step++) {
            await page.keyboard.press("Tab");
            if (
                await menu.evaluate(
                    (element) => element === document.activeElement,
                )
            )
                break;
        }
        await expect(menu).toBeFocused();
        const ring = await menu.evaluate((element) => {
            const reference = document.createElement("span");
            reference.style.setProperty(
                "color",
                "var(--chakra-colors-ring)",
                "important",
            );
            element.after(reference);
            try {
                return getComputedStyle(reference).color;
            } finally {
                reference.remove();
            }
        });
        await expect(menu).toHaveCSS("outline-color", ring);
        await expect(menu).toHaveCSS("outline-width", "2px");
        await expect(menu).toHaveCSS("outline-style", "solid");
        await menu.click();
        const logoutResponse = page.waitForResponse(
            (response) =>
                response.url() ===
                    new URL("/api/logout/", target.baseURL).href &&
                response.request().method() === "POST",
        );
        await pressSignOut(page);
        const response = await logoutResponse;
        expect(response.ok(), `Logout returned HTTP ${response.status()}`).toBe(
            true,
        );
        await expect(page).toHaveURL(new URL("/login", target.baseURL).href);
        await expect(
            page.getByRole("link", { name: "Sign in", exact: true }),
        ).toBeVisible();
        await expect(menu).toHaveCount(0);
    });
}

test("failed verification reports omit the browser referrer", async ({
    page,
}) => {
    test.skip(target.name === "staging", "Uses synthetic account responses");

    const key = "fixture-failed-verification";
    await page.route("**/api/verify-email/", async (route) => {
        expect(route.request().postDataJSON()).toEqual({ key });
        await route.fulfill({
            status: 400,
            json: { error: "The link expired." },
        });
    });
    await page.goto(`/login?verify=${key}#fixture-fragment`);
    const report = page.waitForResponse((response) => {
        const request = response.request();
        return (
            request.method() === "POST" &&
            new URL(response.url()).pathname === "/api/logs/" &&
            request.postDataJSON()?.message === "Email verification error:"
        );
    });
    await page.getByRole("button", { name: "Complete verification" }).click();

    const response = await report;
    expect(response.status()).toBe(201);
    const request = response.request();
    const headers = await request.allHeaders();
    expect(headers.referer).toBeUndefined();
    expect(headers["x-csrftoken"]).toBeTruthy();
    const csrfCookie = (await page.context().cookies(response.url())).find(
        (cookie) => cookie.name === "csrftoken",
    );
    expect(headers["x-csrftoken"]).toBe(csrfCookie?.value);
    expect(request.postDataJSON()).toMatchObject({
        url: `${new URL(page.url()).origin}/login`,
        data: { status: 400 },
    });
    expect(request.postData()).not.toMatch(
        /fixture-failed-verification|fixture-fragment/,
    );
});

test("a sign-in whose session can't be read retires its refresh cookie", async ({
    page,
}, info) => {
    await page.route("**/api/profile/", (route) =>
        route.fulfill({
            status: 503,
            json: { detail: "Service unavailable." },
        }),
    );
    await page.goto("/login");
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    const signedIn = page.waitForResponse(
        (response) =>
            new URL(response.url()).pathname === "/api/token/" &&
            response.status() === 200,
    );
    await submitLogin(
        page,
        info,
        () =>
            page.getByRole("button", { name: "Sign in", exact: true }).click(),
        { formStays: true },
    );
    const issued = (await (await signedIn).headerValues("set-cookie"))
        .map((header) => /^refresh_token=([^;]+)/.exec(header)?.[1])
        .find(Boolean);
    if (!issued) throw new Error("The sign-in must set a refresh cookie");

    await expect(
        page.getByRole("alert").filter({ hasText: "Sign-in failed" }),
    ).toBeVisible();
    const refreshCookie = async () =>
        (await page.context().cookies()).find(
            (cookie) => cookie.name === "refresh_token",
        );
    await expect.poll(refreshCookie).toBeUndefined();

    // a copy of the cookie taken before the failure can no longer renew
    await page.context().addCookies([
        {
            name: "refresh_token",
            value: issued,
            url: target.baseURL,
            httpOnly: true,
            secure: true,
            sameSite: "Lax",
        },
    ]);
    const csrf = (await page.context().cookies()).find(
        (cookie) => cookie.name === "csrftoken",
    );
    const renewed = await page.request.post(
        new URL("/api/auth/refresh", target.baseURL).href,
        {
            data: {},
            headers: {
                "X-CSRFToken": csrf?.value ?? "",
                Origin: new URL(target.baseURL).origin,
                Referer: new URL("/", target.baseURL).href,
            },
        },
    );
    expect(renewed.status()).toBe(401);
});
