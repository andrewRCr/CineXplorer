import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { firstBrowseFilm } from "./browse-films";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { test, expect } from "./fixtures";
import {
    fillSignIn,
    pressSignOut,
    signInToHome,
    submitLogin,
    submitSignIn,
} from "./login";
import { boxOf, setTextSize } from "./page-geometry";
import {
    bottomBar,
    expectInsideViewport,
    filterBar,
    foldShell,
    followNextPage,
    openShell,
    pageLink,
    pages,
    pathOf,
    scrollPageBy,
    settledShell,
} from "./phone-shell";
import { target } from "./target";

test.skip(
    target.name !== "local",
    "The bars are checked before a merge, in the local stack",
);
test.use({ viewport: { width: 360, height: 800 } });

async function expectBottomBar(page: Page, current: string | null) {
    const links = bottomBar(page).getByRole("link");
    await expect(links).toHaveCount(pages.length);
    for (const [index, { name }] of pages.entries()) {
        const link = links.nth(index);
        await expect(link).toHaveAccessibleName(name);
        if (name === current)
            await expect(link).toHaveAttribute("aria-current", "page");
        else await expect(link).not.toHaveAttribute("aria-current");
        // a page that has just been reached can draw the bar again between two readings
        await expect(async () => {
            await expectInsideViewport(link);
            const { width, height } = await boxOf(link);
            expect(width).toBeGreaterThanOrEqual(48);
            expect(height).toBeGreaterThanOrEqual(48);
        }).toPass({ timeout: 5000 });
    }
}

test("the bottom bar opens each page, by way of sign-in for the personal ones", async ({
    page,
}, info) => {
    test.slow();
    await page.goto("/");
    const account = page
        .getByRole("banner")
        .getByRole("button", { name: target.username, exact: true });
    await expectBottomBar(page, "Home");
    await scanPage(page, info);
    await pageLink(page, "Explore").click();
    await expect.poll(() => pathOf(page)).toBe("/browse");
    await expectBottomBar(page, "Explore");
    await pageLink(page, "Home").click();
    await expect.poll(() => pathOf(page)).toBe("/");

    for (const { name, path } of pages.slice(2)) {
        await pageLink(page, name).click();
        await expect(page).toHaveURL(
            new URL(`/login?next=${encodeURIComponent(path)}`, target.baseURL)
                .href,
        );
        await expectBottomBar(page, null);
        await submitSignIn(page, info);
        await expect(page).toHaveURL(new URL(path, target.baseURL).href);
        await expect(account).toBeVisible();
        await expectBottomBar(page, name);
        if (name === "History") break;
        await account.click();
        await pressSignOut(page);
        // signing out ends on a page loaded anew, and a press before then is lost. only that page has the notice to
        // dismiss: what a screen reader hears can still be there from the last time.
        await expect(
            page.getByRole("button", { name: "Dismiss", exact: true }),
        ).toBeVisible();
    }

    for (const { name, path } of pages) {
        await pageLink(page, name).click();
        await expect(page).toHaveURL(new URL(path, target.baseURL).href);
        await expectBottomBar(page, name);
    }
    await scanPage(page, info);
});

test("Home opens at its top with the bars open, from sign-in and from a page scrolled down", async ({
    page,
}, info) => {
    const expectAlwaysAtTop = async (
        home: Awaited<ReturnType<typeof followNextPage>>,
    ) => {
        await expect(
            page.getByRole("heading", { name: "Popular in theaters" }),
        ).toBeVisible();
        await expect(page.getByRole("article").first()).toBeVisible();
        // long enough for the browser to go back to the earlier place once the films are drawn
        await page.waitForTimeout(1000);
        const { from, frames, ...rest } = await home.jsonValue();
        // far enough down the page before it for the bars to fold there
        expect(from).toBeGreaterThan(100);
        expect(frames).toBeGreaterThan(0);
        expect(rest).toEqual({ furthest: 0, folded: false });
    };
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/login");
    await fillSignIn(page);
    await page
        .getByRole("button", { name: "Sign in", exact: true })
        .evaluate((login) => login.scrollIntoView({ block: "start" }));
    const homeAfterSignIn = await followNextPage(page);
    // by the keyboard, since a click can scroll the page to reach the button
    await submitLogin(page, info, () => page.keyboard.press("Enter"));
    await expect.poll(() => pathOf(page)).toBe("/");
    await expectAlwaysAtTop(homeAfterSignIn);

    const film = await firstBrowseFilm(page);
    await page.goto(`/movie/${film.tmdb_id}`);
    await expect(
        page.getByRole("heading", { level: 1, name: film.title, exact: true }),
    ).toBeVisible();
    await page.evaluate(() =>
        window.scrollBy({ top: 700, behavior: "instant" }),
    );
    await openShell(page);
    const homeAfterFilm = await followNextPage(page);
    await pageLink(page, "Home").click();
    await expectAlwaysAtTop(homeAfterFilm);
});

test("no page is current in the bottom bar on a film's page or a person's", async ({
    page,
}) => {
    await serveFilmImages(page);
    const film = fullMovieDetail(1);
    for (const path of [
        `/movie/${film.tmdb_id}`,
        `/person/${film.cast?.[0]?.id}`,
    ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectBottomBar(page, null);
    }
});

/** checks that a link's focus ring, 2px wide and 2px clear of it, is whole inside the bar's round ends and border */
async function expectRingInside(bar: Locator, link: Locator, name: string) {
    // a round-ended box is every point within its ends' radius of the line between their centers
    const capsule = async (box: Locator) => {
        const { x, y, width, height } = await boxOf(box);
        const radius = Math.min(width, height) / 2;
        return {
            radius,
            ends: [
                { x: x + radius, y: y + radius },
                { x: x + width - radius, y: y + height - radius },
            ],
        };
    };
    const outer = await capsule(bar);
    const [start, end] = outer.ends;
    const { radius, ends } = await capsule(link);
    for (const { x, y } of ends) {
        const away = Math.max(start.x - x, x - end.x, 0);
        expect(
            Math.hypot(away, y - start.y) + radius + 4,
            `${name}'s ring is inside the bar`,
        ).toBeLessThanOrEqual(outer.radius - 1 + 0.1);
    }
}

// a browser's text size and its zoom both leave less room for the same bar
for (const { width, height, text } of [
    { width: 320, height: 640, text: 16 },
    { width: 320, height: 640, text: 20 },
    { width: 320, height: 640, text: 24 },
    { width: 320, height: 640, text: 32 },
    { width: 640, height: 400, text: 16 },
]) {
    test(`the bottom bar's links stay on the screen at ${width}px wide with ${text}px text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height });
        await page.goto("/login");
        await expect(bottomBar(page)).toBeVisible();
        await setTextSize(page, text);
        await settledShell(page);
        if (width === 320) {
            // the bar gives up its 12px at the sides before its five 3rem links narrow. the top bar has the room both
            // have, which leaves out what some browsers keep for a scrollbar
            const { width: room } = await boxOf(page.getByRole("banner"));
            const spare = (room - (5 * 3 * text + 12)) / 2;
            expect((await boxOf(bottomBar(page))).x).toBe(
                Math.min(12, Math.max(0, spare)),
            );
        }
        for (const { name } of pages) {
            const box = await boxOf(pageLink(page, name));
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(box.y + box.height).toBeLessThanOrEqual(height);
            expect(box.width).toBeGreaterThanOrEqual(24);
            expect(box.height).toBeGreaterThanOrEqual(24);
            await expectRingInside(bottomBar(page), pageLink(page, name), name);
        }
        await scanPage(page, info);
    });
}

test.describe("on a phone's screen, with no scrollbar beside the page", () => {
    test.use({ isMobile: true, hasTouch: true });

    test("the bottom bar stops growing at 440px, centered, its links sharing it equally", async ({
        page,
    }) => {
        await page.goto("/login");
        for (const [width, expected] of [
            [360, 336],
            [463, 439],
            [464, 440],
            [465, 440],
            [1000, 440],
        ]) {
            await page.setViewportSize({ width, height: 800 });
            await expect
                .poll(async () => (await boxOf(bottomBar(page))).width)
                .toBe(expected);
            const bar = await boxOf(bottomBar(page));
            expect(bar.height).toBe(60);
            expect(bar.x + bar.width / 2).toBeCloseTo(width / 2, 1);
            expect(bar.y + bar.height).toBe(788);
            const widths = [];
            for (const { name } of pages)
                widths.push((await boxOf(pageLink(page, name))).width);
            expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.1);
        }
    });
});

const seeThrough = {
    filter: "blur(18px) saturate(1.5)",
    fill: /^rgba\(.+, 0\.\d+\)$/,
};
const solid = { filter: "none", fill: /^rgb\(/ };

async function expectSurface(bar: Locator, { filter, fill }: typeof solid) {
    await expect(bar).toHaveCSS("backdrop-filter", filter);
    await expect(bar).toHaveCSS("background-color", fill);
}

async function expectTopSurface(page: Page, surface: typeof solid) {
    for (const bar of [page.getByRole("banner"), filterBar(page)])
        await expectSurface(bar, surface);
}

test("the bars are see-through, and those at the top solid at the page's top and while search is open", async ({
    page,
}) => {
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    const banner = page.getByRole("banner");
    await expectSurface(bottomBar(page), seeThrough);
    await expectTopSurface(page, solid);
    await scrollPageBy(page, 20);
    await expectTopSurface(page, seeThrough);
    await banner.getByRole("button", { name: "Search films" }).click();
    await expectTopSurface(page, solid);
    await banner.getByRole("button", { name: "Close search" }).click();
    await expectTopSurface(page, seeThrough);
    await scrollPageBy(page, -20);
    await expectTopSurface(page, solid);
});

test("the bars are solid where less transparency is asked for, and the wide one always", async ({
    page,
    browserName,
}) => {
    test.skip(browserName !== "chromium", "the setting is made by DevTools");
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    await scrollPageBy(page, 20);
    await expectTopSurface(page, seeThrough);
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await expectSurface(bottomBar(page), solid);
    await expectTopSurface(page, solid);
    await page.setViewportSize({ width: 1024, height: 800 });
    await session.send("Emulation.setEmulatedMedia", { features: [] });
    await expectTopSurface(page, solid);
});

test("the filter bar's controls keep a solid base over what the bar shows through", async ({
    page,
}) => {
    await page.goto("/browse?genres=35");
    await expect(page.getByRole("article").first()).toBeVisible();
    await scrollPageBy(page, 20);
    await expectSurface(filterBar(page), seeThrough);
    for (const control of [
        page.getByRole("button", { name: "Filters, 1 on" }),
        page.getByRole("combobox", { name: "Sort by" }),
    ])
        await expect
            .poll(() =>
                control.evaluate((element) => {
                    const bar = element.closest("nav");
                    for (
                        let under: Element | null = element;
                        under && under !== bar;
                        under = under.parentElement
                    )
                        if (
                            /^rgb\(/.test(
                                getComputedStyle(under).backgroundColor,
                            )
                        )
                            return true;
                    return false;
                }),
            )
            .toBe(true);
});

for (const signedIn of [false, true])
    test(`the bars pass an accessibility scan in both color modes, ${signedIn ? "signed in" : "signed out"}`, async ({
        page,
    }, info) => {
        test.slow();
        if (signedIn) await signInToHome(page, info);
        for (const colorScheme of ["dark", "light"] as const) {
            await page.emulateMedia({ colorScheme });
            await page.goto("/browse");
            await expect(page.getByRole("article").first()).toBeVisible();
            await expect(page.locator("html")).toHaveClass(
                new RegExp(`\\b${colorScheme}\\b`),
            );
            await scanPage(page, info);
            await foldShell(page);
            await scanPage(page, info);
        }
    });
