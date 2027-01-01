import type { Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { test, expect } from "./fixtures";
import { signInToHome } from "./login";
import {
    boxOf,
    boxesAtOnce,
    footOf,
    menuOpened,
    overlaps,
    setTextSize,
    takesPresses,
    topOf,
} from "./page-geometry";
import {
    bottomBar,
    expectShellOpen,
    foldShell,
    foldedButton,
    openExplore,
    openShell,
    readScroll,
    scrollPageBy,
} from "./phone-shell";
import { target } from "./target";
import { atTextSizes } from "./text-size";

test.skip(
    target.name !== "local",
    "The bars are checked before a merge, in the local stack",
);
test.use({ viewport: { width: 360, height: 800 } });

/** opens Explore with a second page of films that fails, which raises a notice as the page nears its end */
async function openFailingExplore(page: Page) {
    await page.route("**/api/movies/browse?*", (route) => {
        const start = new URL(route.request().url()).searchParams.get(
            "tmdb_page_start",
        );
        return start && start !== "1"
            ? route.fulfill({ status: 500, json: { detail: "Unavailable" } })
            : route.fulfill({
                  json: { ...moviePage(1, 39, 7, 140), total_pages: 7 },
              });
    });
    await openExplore(page);
}

/** scrolls down the failing Explore until its notice shows, with back to top beside it */
async function raiseNotice(page: Page) {
    const notice = page.getByRole("status", { name: /^Something went wrong/ });
    const backToTop = page.getByRole("button", {
        name: "Scroll to top",
        exact: true,
    });
    await expect(async () => {
        await scrollPageBy(page, 4000);
        await expect(notice).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(backToTop).toBeVisible();
    return { notice, backToTop };
}

for (const { width, height, text } of [
    { width: 640, height: 240, text: 24 },
    { width: 320, height: 680, text: 20 },
])
    test(`a routine notice shows whole at ${width}×${height} with ${text}px text`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height });
        await openFailingExplore(page);
        await setTextSize(page, text);
        const { notice } = await raiseNotice(page);
        await expect(notice).toBeInViewport({ ratio: 1 });
        await expect(notice.getByText("Something went wrong.")).toBeInViewport({
            ratio: 1,
        });
        await expect(notice.getByRole("button")).toBeInViewport({ ratio: 1 });
    });

for (const width of [640, 1280])
    test(`the newest of more notices than fit shows whole at ${width}×300`, async ({
        page,
    }, info) => {
        await signInToHome(page, info);
        await page.setViewportSize({ width, height: 300 });
        await openExplore(page);
        await page.route("**/api/user-movie-data/**", (route) =>
            route.request().method() === "PATCH"
                ? route.fulfill({ status: 500, json: { detail: "Failed" } })
                : route.fallback(),
        );
        const mark = (film: number, name: string) =>
            page
                .getByRole("article")
                .nth(film)
                .getByRole("button", { name, exact: true })
                .press("Enter");
        await mark(0, "Watchlist");
        await mark(1, "Watchlist");
        // half the window holds one or two of these, so the oldest leave as others arrive
        const earlier = page.getByRole("status", {
            name: /^(Something went wrong|Couldn't update your watchlist)/,
        });
        await expect(earlier).not.toHaveCount(0);
        await mark(1, "Like");
        const newest = page.getByRole("status", {
            name: /^Couldn't save your changes/,
        });
        await expect(newest).toBeInViewport({ ratio: 1 });
        const notices = page
            .getByRole("region", { name: /^Notifications, bottom-end/ })
            .getByRole("status");
        await expect(async () => {
            const top = await topOf(notices.last());
            expect((await footOf(notices.first())) - top).toBeLessThanOrEqual(
                150,
            );
        }).toPass({ timeout: 5000 });
    });

test("a routine notice sits above the bottom bar, and above back to top while that shows", async ({
    page,
}) => {
    await openFailingExplore(page);
    const { notice, backToTop } = await raiseNotice(page);
    // away from the page's end, where the footer lifts them both. the scroll up opens the bars.
    await scrollPageBy(page, -1200);
    await expect(page.getByRole("contentinfo")).not.toBeInViewport();
    await expectShellOpen(page);
    const button = await boxOf(backToTop);
    expect(button.width).toBe(48);
    expect(button.height).toBe(48);
    expect(await page.evaluate(() => document.body.clientWidth)).toBe(
        button.x + button.width + 12,
    );
    const bar = await topOf(bottomBar(page));
    expect(await footOf(backToTop)).toBe(bar - 12);
    await expect.poll(() => footOf(notice)).toBe(button.y - 12);

    // the bars fold and open under the notice, which stays, and only back to top follows them
    await scrollPageBy(page, -900);
    await foldShell(page);
    await expect.poll(() => footOf(backToTop)).toBe(800 - 12 - 6);
    expect(await footOf(notice)).toBe(button.y - 12);
    await openShell(page);
    await expect.poll(() => footOf(backToTop)).toBe(bar - 12);
    expect(await footOf(notice)).toBe(button.y - 12);

    // the same notice moves down to the bar as back to top goes
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(backToTop).toBeHidden();
    await expect.poll(() => footOf(notice)).toBe(bar - 12);

    // and to each width's own place as the window crosses between them
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect.poll(() => footOf(notice)).toBe(800 - 24);
    await page.setViewportSize({ width: 1023, height: 800 });
    await expect.poll(() => footOf(notice)).toBe(bar - 12);
});

test("a priority notice sits below the top bar, and stays there as the bar goes", async ({
    page,
}) => {
    const reply = gate();
    const requested = gate();
    await page.route("**/api/verify-email/", async (route) => {
        requested.release();
        await reply.wait;
        await route.fulfill({ json: { email: "reader@example.com" } });
    });
    await page.goto("/login?verify=fixture-key");
    await page.getByRole("button", { name: "Complete verification" }).click();
    try {
        await requested.wait;
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
        await page
            .getByRole("contentinfo")
            .getByRole("link", { name: "Privacy", exact: true })
            .click();
        // the page goes to its top as it arrives, which can come after its address
        await expect(
            page.getByRole("heading", { level: 1, name: /Privacy Policy$/ }),
        ).toBeVisible();
    } finally {
        reply.release();
    }
    const notice = page.getByRole("status", { name: /^Email verified/ });
    await expect(notice).toBeVisible();
    await expect.poll(() => topOf(notice)).toBe(65 + 16);
    await foldShell(page);
    // it may still be sliding in, or start to move with the bar
    await page.waitForTimeout(600);
    expect(await topOf(notice)).toBe(65 + 16);
});

for (const { test } of atTextSizes(16).slice(0, 1))
    test("a server error clears the filter sheet and returns to its usual place", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.route("**/api/movies/browse?*vote_average_gte=*", (route) =>
            route.fulfill({ status: 500, json: { detail: "Unavailable" } }),
        );
        await openExplore(page);
        await expect(page.locator("html")).toHaveCSS("font-size", "16px");
        const usualFoot = (await topOf(bottomBar(page))) - 12;
        await page
            .getByRole("button", { name: "Filters", exact: true })
            .click();
        const sheet = page.getByRole("dialog", {
            name: "Filters",
            exact: true,
        });
        await menuOpened(sheet);
        await sheet
            .getByRole("button", { name: "Rating Any", exact: true })
            .click();
        await sheet.getByRole("button", { name: "7+", exact: true }).click();

        const notice = page.getByRole("status", {
            name: /^Something went wrong/,
        });
        await expect(notice).toBeInViewport({ ratio: 1 });
        await expect
            .poll(async () => (await topOf(sheet)) - (await footOf(notice)))
            .toBeCloseTo(16, 0);

        const show = sheet.getByRole("button", {
            name: /^(Show films|Films didn't load)$/,
        });
        await show.focus();
        await page.keyboard.press("Tab");
        await expect(notice).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(
            notice.getByRole("button", { name: "Dismiss notification" }),
        ).toBeFocused();

        await sheet.getByRole("button", { name: "Close", exact: true }).click();
        await expect(sheet).toBeHidden();
        await expect.poll(() => footOf(notice)).toBeCloseTo(usualFoot, 0);
    });

test("back to top stays drawn and is out of reach while the filter sheet is open", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    await scrollPageBy(page, 900);
    // the scroll up brings the filter bar back
    await scrollPageBy(page, -20);
    const backToTop = page.getByRole("button", {
        name: "Scroll to top",
        exact: true,
    });
    await expect(backToTop).toBeVisible();
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet).toBeVisible();
    await expect(
        page.getByRole("button", {
            name: "Scroll to top",
            exact: true,
            includeHidden: true,
        }),
    ).toBeVisible();
    await expect(backToTop).toHaveCount(0);
    await scanPage(page, info);
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
    await expect(backToTop).toBeVisible();
});

test("back to top moves with the fold, and brings the bars back as it is pressed", async ({
    page,
}) => {
    await openExplore(page);
    const backToTop = page.getByRole("button", {
        name: "Scroll to top",
        exact: true,
    });
    await foldShell(page);
    const button = await boxOf(backToTop);
    const folded = await boxOf(foldedButton(page));
    expect(button).toMatchObject({ width: 48, height: 48 });
    expect(button.y + button.height / 2).toBe(folded.y + folded.height / 2);

    const motion = () =>
        backToTop.evaluate((control) =>
            control
                .getAnimations()
                .map((animation) => [
                    animation instanceof CSSTransition &&
                        animation.transitionProperty,
                    animation.effect?.getTiming().duration,
                    animation.effect?.getTiming().easing,
                ]),
        );
    await scrollPageBy(page, -20);
    expect(await motion()).toEqual([
        ["bottom", 240, "cubic-bezier(0.2, 0, 0, 1)"],
    ]);
    await expect
        .poll(() => footOf(backToTop))
        .toBe((await topOf(bottomBar(page))) - 12);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await scrollPageBy(page, 200);
    expect(await motion()).toEqual([]);
    expect((await boxOf(backToTop)).y).toBe(button.y);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await backToTop.click();
    await expect(foldedButton(page)).toHaveCount(0);
    await expect.poll(() => readScroll(page)).toBe(0);
    await expectShellOpen(page);
});

test("back to top leaves the top bar its buttons at the page's end in a short window", async ({
    page,
}, info) => {
    await signInToHome(page, info);
    await page.setViewportSize({ width: 640, height: 240 });
    await page.route("**/api/movies/browse?*", (route) =>
        route.fulfill({ json: moviePage(1, 39) }),
    );
    await openExplore(page);
    await expect(async () => {
        await scrollPageBy(page, 4000);
        await expect(page.getByRole("contentinfo")).toBeInViewport();
    }).toPass();
    await openShell(page);
    const account = page
        .getByRole("banner")
        .getByRole("button", { name: target.username, exact: true });
    const backToTop = page.getByRole("button", {
        name: "Scroll to top",
        exact: true,
    });
    // the footer lifts the button as the page ends, here as far as the top bar
    await scrollPageBy(page, (await topOf(backToTop)) - (await topOf(account)));
    const [accountBox, button] = await boxesAtOnce(page, [account, backToTop]);
    expect(overlaps(accountBox, button), "the two are in one place").toBe(true);
    // read as it stands: a press by Playwright would first scroll the page until nothing covers the account button
    expect(
        await takesPresses(account),
        "the account button takes the press",
    ).toBe(true);
});
