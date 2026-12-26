import { setTimeout as delay } from "node:timers/promises";
import {
    expect,
    type Page,
    type Request,
    type TestInfo,
} from "@playwright/test";
import { menuOpened } from "./page-geometry";
import { target } from "./target";

const isSignIn = (request: Request) =>
    new URL(request.url()).pathname === "/api/token/" &&
    request.method() === "POST";

// every sign-in through the form shares the backend's IP-based login window (five per minute) with the other specs
// and with manual checks, and a fast host can run more than five inside a minute. a throttled sign-in waits out the
// window once, and the test's timeout grows by that wait. it returns once the next page has replaced the form, since
// the top bar is rebuilt then and a menu opened before is lost. pass formStays when the sign-in is meant to fail later.
export async function submitLogin(
    page: Page,
    info: TestInfo,
    submit: () => Promise<void>,
    { formStays = false } = {},
): Promise<void> {
    for (let attempt = 0; attempt < 2; attempt++) {
        const [response] = await Promise.all([
            Promise.race([
                page.waitForResponse((answer) => isSignIn(answer.request())),
                page.waitForEvent("requestfailed", isSignIn).then((request) => {
                    throw new Error(
                        `Sign-in got no answer: ${request.failure()?.errorText}`,
                    );
                }),
            ]),
            submit(),
        ]);
        if (response.status() !== 429) {
            expect(response.ok()).toBe(true);
            if (!formStays)
                await expect(
                    page.getByLabel("Password", { exact: true }),
                ).toHaveCount(0, { timeout: 15000 });
            return;
        }
        const seconds = Number(response.headers()["retry-after"] ?? 60);
        expect(seconds).toBeGreaterThanOrEqual(0);
        expect(seconds).toBeLessThanOrEqual(60);
        info.annotations.push({
            type: "login-throttle",
            description: `HTTP 429; waiting ${seconds + 1}s before one retry`,
        });
        if (attempt === 0) {
            if (info.timeout)
                info.setTimeout(info.timeout + (seconds + 1) * 1000);
            await delay((seconds + 1) * 1000);
        }
    }
    throw new Error("Sign-in remained rate-limited after its retry window");
}

/** presses Sign out in the account menu, which is open or opening */
export async function pressSignOut(page: Page) {
    const menu = page.getByRole("menu");
    await menuOpened(menu);
    await menu.getByRole("menuitem", { name: "Sign out", exact: true }).click();
}

/** fills the sign-in form on the page, and leaves focus in it */
export async function fillSignIn(page: Page) {
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
}

/** fills and sends the sign-in form on the page */
export async function submitSignIn(page: Page, info: TestInfo) {
    await fillSignIn(page);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
}

/** signs in and waits for Home, in a narrow or a wide window */
export async function signInToHome(page: Page, info: TestInfo) {
    await page.goto("/login");
    await submitSignIn(page, info);
    await expect(
        page
            .getByRole("banner")
            .getByRole("button", { name: target.username, exact: true }),
    ).toBeVisible();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/");
}
