import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { scanPage } from "./axe";
import { movieDetail } from "./catalogue";
import { deleteDemos } from "./demo-accounts";
import { filmControls } from "./film-ready";
import { expect, test } from "./fixtures";
import { fillSignIn, signInToHome, submitLogin } from "./login";
import { boxOf, menuOpened, motionEnded } from "./page-geometry";
import { pageLink } from "./phone-shell";
import { target } from "./target";
import { controls, tabTo } from "./tracking-input";

test.skip(target.name === "staging", "Would leave demos on a shared site");

/** for what shows only once a page has loaded, which a busy machine can take a while over */
const expectLoaded = expect.configure({ timeout: 15000 });

const lead = { id: 335984, title: "Blade Runner 2049" };
const second = { id: 666277, title: "Past Lives" };
const films = [lead, second];

/** serve the details of these films, with what the server has saved for whoever asks */
async function serveDetails(page: Page) {
    await page.context().route(/\/api\/movies\/\d+$/, async (route) => {
        const request = route.request();
        const id = Number(new URL(request.url()).pathname.split("/").pop());
        const film = films.find((film) => film.id === id);
        if (!film) return route.fallback();
        const authorization = await request.headerValue("authorization");
        const saved = authorization
            ? await page.request.get(
                  `${target.baseURL}/api/user-movie-data/${id}`,
                  { headers: { authorization } },
              )
            : undefined;
        return route.fulfill({
            json: {
                ...movieDetail(id),
                title: film.title,
                user_movie_data: saved?.ok()
                    ? ((await saved.json()) as unknown)
                    : null,
            },
        });
    });
}

const tryTheDemo = (page: Page) =>
    page.getByRole("button", { name: "Try the demo", exact: true });
const greeting = (page: Page) =>
    page.getByRole("heading", { name: "Welcome to the demo", level: 1 });
const nextUp = (page: Page) =>
    page.getByRole("region", { name: "Next Up", exact: true });

/** rate the film whose controls are showing, and wait until the server has it */
async function rateFourStars(
    page: Page,
    mode: "touch" | "keyboard",
    film: number,
) {
    const stars = page.getByRole("radiogroup", {
        name: "Your rating",
        exact: true,
    });
    const saved = page.waitForResponse(
        (answer) =>
            answer.request().method() === "PATCH" &&
            answer.url().endsWith(`/api/user-movie-data/${film}`),
    );
    if (mode === "touch") {
        const star = stars.getByRole("radio").nth(3);
        const { width, height } = await boxOf(star);
        const position = { x: width * 0.75, y: height / 2 };
        // Playwright's WebKit fires no click after a tap whose pointerdown was cancelled, as a star's is
        if (page.context().browser()?.browserType().name() === "webkit")
            await star.click({ position });
        else await star.tap({ position });
    } else {
        await tabTo(page, stars.getByRole("radio").first());
        for (let half = 0; half < 8; half++)
            await page.keyboard.press("ArrowRight");
    }
    expect((await saved).status()).toBe(200);
    await expect(
        stars.getByRole("radio", { checked: true }),
    ).toHaveAccessibleName("4 stars");
}

for (const { mode, width } of [
    { mode: "touch", width: 390 },
    { mode: "keyboard", width: 1280 },
] as const) {
    test.describe(`by ${mode} at ${width}px`, () => {
        test.use({
            viewport: { width, height: 844 },
            hasTouch: mode === "touch",
            isMobile: mode === "touch",
        });

        test("a visitor starts a demo on Home and makes it their own", async ({
            page,
        }, info) => {
            test.setTimeout(120000);
            const input = controls(page, mode);
            await serveDetails(page);
            await page.goto("/");
            await expectLoaded(tryTheDemo(page)).toBeVisible();
            await scanPage(page, info);

            await input.activate(tryTheDemo(page));
            await expectLoaded(greeting(page)).toBeFocused();
            await expect(
                page.getByText(/It's all yours until (\w+day|later today)\.$/),
            ).toBeVisible();
            const watchlist = page.getByRole("region", {
                name: "Your watchlist",
                exact: true,
            });
            // after its heading's own link. a film with no still leads as the first poster, with no "Next up" on it.
            await expect(
                watchlist.getByRole("link").nth(1),
            ).toHaveAccessibleName(new RegExp(lead.title));
            await scanPage(page, info);

            await test.step("rates a film", async () => {
                await input.activate(
                    watchlist.getByRole("link", { name: lead.title }).first(),
                );
                await expect(filmControls(page)).toBeVisible();
                if (mode === "touch") await filmControls(page).tap();
                const like = page.getByRole("button", {
                    name: "Like",
                    exact: true,
                });
                await expect(like).toBeVisible();
                await scanPage(page, info);
                await rateFourStars(page, mode, lead.id);
                if (mode === "touch") await page.keyboard.press("Escape");
            });

            await test.step("moves a film in Next Up", async () => {
                await input.activate(pageLink(page, "Watchlist"));
                const place = nextUp(page).getByRole("button", {
                    name: `Place of In the Mood for Love in Next Up: 3`,
                    exact: true,
                });
                // the rated film is watched now, so it has left the watchlist
                await expect(place).toBeVisible();
                await scanPage(page, info);
                await input.activate(place);
                const field = nextUp(page).getByRole("textbox", {
                    name: "Place of In the Mood for Love in Next Up",
                    exact: true,
                });
                await field.fill("1");
                await field.press("Enter");
                await expect(
                    nextUp(page).getByRole("button", {
                        name: "Place of In the Mood for Love in Next Up: 1",
                        exact: true,
                    }),
                ).toBeVisible();
            });

            await test.step("opens a film in a second tab, signed in", async () => {
                const tab = await page.context().newPage();
                await tab.goto(`/movie/${lead.id}`);
                if (mode === "touch")
                    await expect(filmControls(tab)).toHaveAccessibleName(
                        /^Your film: .*rated 4 stars/,
                    );
                else
                    await expect(
                        filmControls(tab).getByRole("radio", { checked: true }),
                    ).toHaveAccessibleName("4 stars");
                await tab.close();
            });

            await test.step("finds both changes after a reload", async () => {
                await page.reload();
                await expect(
                    nextUp(page).getByRole("button", {
                        name: "Place of In the Mood for Love in Next Up: 1",
                        exact: true,
                    }),
                ).toBeVisible();
                await expect(
                    page.getByRole("article", {
                        name: lead.title,
                        exact: true,
                    }),
                ).toHaveCount(0);
                await input.activate(pageLink(page, "Library"));
                await expect(
                    page
                        .getByRole("article", {
                            name: lead.title,
                            exact: true,
                        })
                        .first(),
                ).toBeVisible();
                await scanPage(page, info);
            });
        });

        test("a visitor starts a demo from a film's controls and goes on to rate it", async ({
            page,
        }, info) => {
            const input = controls(page, mode);
            await serveDetails(page);
            await page.goto(`/movie/${second.id}`);
            await expect(filmControls(page)).toBeVisible();
            if (mode === "touch") await filmControls(page).tap();
            const watched = page.getByRole("button", {
                name: "Watched",
                exact: true,
            });
            // the marks are described as unavailable, and still answer a press with the way on
            if (mode === "touch") {
                await expect(watched).toBeFocused();
                await expect(watched).toBeInViewport({ ratio: 1 });
                await motionEnded(
                    page.getByRole("dialog", { name: "Your film" }),
                );
                await watched.tap({ force: true });
            } else {
                await tabTo(page, watched);
                await page.keyboard.press("Enter");
            }
            const start = page.getByRole("button", {
                name: "try the demo",
                exact: true,
            });
            await expect(start).toBeVisible();
            await scanPage(page, info);

            await input.activate(start);
            await expectLoaded(watched).toBeFocused();
            await expect(start).toHaveCount(0);
            await expect(watched).toBeInViewport({ ratio: 1 });
            await expect(page).toHaveURL(
                new URL(`/movie/${second.id}`, target.baseURL).href,
            );
            await scanPage(page, info);
            await rateFourStars(page, mode, second.id);
            await expect(watched).toHaveAttribute("aria-pressed", "true");
        });

        test("a refused start says so and leaves focus on its button", async ({
            page,
        }, info) => {
            await page.route("**/api/demo/", (route) =>
                route.fulfill({ status: 429, json: { detail: "Busy" } }),
            );
            await page.goto("/");
            const input = controls(page, mode);
            const main = page.getByRole("main");
            const line = main.getByText("The demo needs no sign-up.");
            await expect(line).toBeVisible();
            // the hero is measured once its fonts are drawn
            await page.evaluate(() =>
                document.fonts.ready.then(() => undefined),
            );
            const place = await line.boundingBox();
            await input.activate(tryTheDemo(page));

            const refusal = main.getByText(
                "The demo is busy. Try again later.",
            );
            await expect(refusal).toBeVisible();
            await expect(tryTheDemo(page)).toBeFocused();
            await expect(line).toHaveCount(0);
            const after = await refusal.boundingBox();
            expect(after?.y).toBeCloseTo(place?.y ?? 0, 0);
            await scanPage(page, info);
        });

        test("a visitor asked to sign in for the Library starts a demo and is in its Library", async ({
            page,
        }, info) => {
            const input = controls(page, mode);
            await page.goto("/");
            await expectLoaded(tryTheDemo(page)).toBeVisible();
            // a wide window has no link to it for someone signed out
            if (mode === "touch")
                await input.activate(pageLink(page, "Library"));
            else await page.goto("/library");
            await expect(page).toHaveURL(/\/login\?next=%2Flibrary$/);
            await expectLoaded(tryTheDemo(page)).toBeVisible();
            await scanPage(page, info);
            await input.activate(tryTheDemo(page));
            await expectLoaded(
                page.getByRole("heading", { name: "Library", level: 1 }),
            ).toBeVisible();
            await expect(
                page
                    .getByRole("article", { name: "Paddington 2", exact: true })
                    .first(),
            ).toBeVisible();
            // the sign-in page has nothing more to offer, so Back passes it by
            await page.goBack();
            await expect(page).toHaveURL(new URL("/", target.baseURL).href);
        });

        test.describe("in a short window", () => {
            test.use({ viewport: { width, height: 600 } });

            test("a start refused on the sign-in page is told above the form, and focus stays on its button", async ({
                page,
            }, info) => {
                await page.route("**/api/demo/", (route) =>
                    route.fulfill({ status: 503, json: { detail: "" } }),
                );
                const input = controls(page, mode);
                await page.goto("/login");
                await input.activate(tryTheDemo(page));
                const alert = page.getByRole("alert").filter({
                    hasText: "The demo couldn't start. Try again later.",
                });
                await expect(alert).toBeVisible();
                await expect(alert).toBeInViewport({ ratio: 1 });
                await expect(tryTheDemo(page)).toBeFocused();
                await scanPage(page, info);
            });
        });
    });
}

const account = (page: Page) =>
    page.getByRole("banner").getByRole("button", { name: "Demo account" });
const ended = (page: Page) =>
    page
        .getByRole("main")
        .getByText("Your demo has ended. You can start a new one.");

async function startOnHome(page: Page) {
    await page.goto("/");
    await tryTheDemo(page).click();
    await expectLoaded(greeting(page)).toBeVisible();
}

/** open the account menu, wait until it has opened, and return it */
async function openMenu(page: Page) {
    await account(page).click();
    const menu = page.getByRole("menu");
    await menuOpened(menu);
    return menu;
}

/** note this load of the page, so a later one can be told from it */
const markLoad = (page: Page) =>
    page.evaluate(() => {
        document.documentElement.dataset.load = "first";
    });
const isSameLoad = (page: Page) =>
    page.evaluate(() => document.documentElement.dataset.load === "first");

const signedOut = (page: Page) =>
    page
        .getByRole("banner")
        .getByRole("link", { name: "Sign in", exact: true });

test("a visitor makes an account beside the demo, then leaves the demo to sign in", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await startOnHome(page);
    const menu = await openMenu(page);
    await expect(menu).toHaveAccessibleDescription(
        /^Your demo lasts until (\w+day|later today)\. Signing out ends it now\.$/,
    );
    await scanPage(page, info);
    await markLoad(page);
    await menu.getByRole("menuitem", { name: "Create account" }).click();

    const email = page.getByLabel("Email address", { exact: true });
    await expect(email).toBeFocused();
    expect(await isSameLoad(page)).toBe(true);
    await scanPage(page, info);
    const username = `smoke_${randomUUID().replaceAll("-", "").slice(0, 16)}`;
    await email.fill(`${username}@example.com`);
    await page
        .getByLabel("CineXplorer username", { exact: true })
        .fill(username);
    await page
        .getByLabel("Password", { exact: true })
        .fill(`Smoke-${randomUUID()}!`);
    await page
        .getByRole("button", { name: "Create account", exact: true })
        .click();
    const notice = page
        .getByRole("region", { name: /^Notifications/ })
        .getByText(
            "Account created! Check your email to verify your account before signing in. We delete accounts that aren't verified within 14 days.",
        );
    await expect(notice).toBeVisible();
    await expect(page).toHaveURL(new URL("/", target.baseURL).href);
    // Home draws the bar anew, which would close a menu opened in the old one
    await expect(
        page.getByRole("heading", { name: "Your watchlist", exact: true }),
    ).toBeVisible();
    // over the menu, it would have Playwright scroll the page to press what it covers, and a scroll closes the menu
    await expectLoaded(notice).toHaveCount(0);

    await (
        await openMenu(page)
    )
        .getByRole("menuitem", { name: "Create account" })
        .click();
    await page
        .getByRole("main")
        .getByRole("link", { name: "Sign in", exact: true })
        .click();
    await expect(page).toHaveURL(/\/login\?signed_out=true$/);
    await expect(
        page.getByLabel("Username or email address", { exact: true }),
    ).toBeVisible();
    await expect(account(page)).toHaveCount(0);
    await scanPage(page, info);
});

test("a deleted demo's first tab to ask says so on Home, and its other tab loads afresh", async ({
    page,
}, info) => {
    // two tabs, each opened and loaded again
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await startOnHome(page);
    await pageLink(page, "Library").click();
    await expect(
        page.getByRole("heading", { name: "Library", level: 1 }),
    ).toBeVisible();
    const other = await page.context().newPage();
    await other.goto("/browse");
    await expectLoaded(account(other)).toBeVisible();
    const poster = other
        .getByRole("main")
        .getByRole("link", { name: "Movie 1", exact: true });
    await expect(poster).toBeVisible();
    await scanPage(other, info);
    await markLoad(other);

    deleteDemos();
    await pageLink(page, "Watchlist").click();
    await expectLoaded(ended(page)).toBeVisible();
    await expect(page).toHaveURL(new URL("/", target.baseURL).href);
    await expectLoaded(signedOut(page)).toBeVisible();
    await scanPage(page, info);
    await page.reload();
    await expect(
        page.getByRole("main").getByText("The demo needs no sign-up."),
    ).toBeVisible();
    await expect(ended(page)).toHaveCount(0);

    // resting on a poster asks for its film early, which must neither reach the server nor disturb the page
    await other.bringToFront();
    const reads: string[] = [];
    other.on("request", (request) => {
        const { pathname } = new URL(request.url());
        if (pathname === "/api/movies/1") reads.push(request.url());
    });
    const { x, y, width, height } = await boxOf(poster);
    // a pointer that arrives without moving on the poster isn't resting there
    for (const step of [0, 3])
        await other.mouse.move(x + width / 2 + step, y + height / 2);
    await expect(
        other.getByRole("tooltip", { name: "Movie 1", exact: true }),
    ).toBeVisible();
    expect(reads).toEqual([]);
    expect(await isSameLoad(other)).toBe(true);
    await expectLoaded(account(other)).toBeVisible();
    await poster.click();
    await expectLoaded(signedOut(other)).toBeVisible();
    await expect.poll(() => isSameLoad(other)).toBe(false);
    await expect(other).toHaveURL(/\/movie\/1\?from=browse$/);
    await expect(ended(other)).toHaveCount(0);
    await expect(filmControls(other)).toBeVisible();
    await scanPage(other, info);
});

test("a film page opened after its demo was deleted goes to Home, which says so", async ({
    page,
}) => {
    await startOnHome(page);
    await page.goto("about:blank");
    deleteDemos();
    await page.goto("/movie/1");
    await expectLoaded(ended(page)).toBeVisible();
    await expect(page).toHaveURL(new URL("/", target.baseURL).href);
});

test("a demo started over a sign-in kept for its own tab takes that tab over", async ({
    page,
    context,
}, info) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await signInToHome(page, info);
    const other = await context.newPage();
    await other.setViewportSize({ width: 1280, height: 900 });
    await startOnHome(other);
    await page.bringToFront();
    await pageLink(page, "Library").click();
    await expectLoaded(account(page)).toBeVisible();
    await expect(ended(page)).toHaveCount(0);
});

test("signing out of a demo shows no message, and a tab left over from one signs nobody out", async ({
    page,
    context,
}, info) => {
    // the form is open before the demo starts, so signing in there replaces the demo
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/login");
    await fillSignIn(page);
    await page.getByText("Remember me", { exact: true }).click();
    const demo = await context.newPage();
    await demo.setViewportSize({ width: 1280, height: 900 });
    await startOnHome(demo);
    const menu = await openMenu(demo);

    await page.bringToFront();
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
    const person = (tab: Page) =>
        tab
            .getByRole("banner")
            .getByRole("button", { name: target.username, exact: true });
    await expectLoaded(person(page)).toBeVisible();

    await demo.bringToFront();
    await markLoad(demo);
    await menu.getByRole("menuitem", { name: "Sign out" }).click();
    await expectLoaded(person(demo)).toBeVisible();
    expect(await isSameLoad(demo)).toBe(false);
    await page.reload();
    await expectLoaded(person(page)).toBeVisible();
    await expect(ended(demo)).toHaveCount(0);
});

test("signing out of a demo in one tab signs its other tab out, with no message in either", async ({
    page,
    context,
}) => {
    // two tabs, each opened and loaded again
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await startOnHome(page);
    const other = await context.newPage();
    await other.setViewportSize({ width: 1280, height: 900 });
    await other.goto("/");
    await expectLoaded(account(other)).toBeVisible();
    await page.bringToFront();
    await (
        await openMenu(page)
    )
        .getByRole("menuitem", { name: "Sign out" })
        .click();
    await expect(page).toHaveURL(/\/login\?signed_out=true$/);
    await expectLoaded(signedOut(other)).toBeVisible();
    // the other tab stood on Home, where the message would show at once
    await expectLoaded(tryTheDemo(other)).toBeVisible();
    await expect(
        other.getByRole("main").getByText("The demo needs no sign-up."),
    ).toBeVisible();
    await expect(ended(other)).toHaveCount(0);
    for (const tab of [page, other]) {
        await tab.goto("/");
        await expectLoaded(tryTheDemo(tab)).toBeVisible();
        await expect(ended(tab)).toHaveCount(0);
    }
});
