import type { Locator, Page, TestInfo } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { firstBrowseFilm } from "./browse-films";
import { fullMovieDetail, moviePage } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { test, expect } from "./fixtures";
import { pressSignOut, submitLogin } from "./login";
import { boxOf } from "./page-geometry";
import { expectThreePeopleAndPart } from "./people-rows";
import {
    bottomBar,
    expectInRoom,
    foldedButton,
    openShell,
    pageRoom,
    scrollIntoRoom,
    settledShell,
} from "./phone-shell";
import { expectSettledBelowTheBar } from "./settled-focus";
import { target } from "./target";
import { tabTo } from "./tracking-input";

test.use({ viewport: { width: 360, height: 800 } });

test("film detail fits a 360px phone and passes its accessibility scan", async ({
    page,
}, info) => {
    if (target.name === "local") await serveFilmImages(page);
    const film =
        target.name === "local"
            ? fullMovieDetail(1)
            : await firstBrowseFilm(page);
    await page.goto(`/movie/${film.tmdb_id}`, {
        waitUntil: "domcontentloaded",
    });
    await expect(
        page.getByRole("heading", { level: 1, name: film.title, exact: true }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const button = page.getByRole("button", {
        name: "Mark, rate or log",
        exact: true,
    });
    await scrollIntoRoom(
        page,
        button,
        "The controls button scrolls clear of the bars",
    );
    const { pageWidth, bodyWidth } = await page.evaluate(() => ({
        pageWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.clientWidth,
    }));
    expect(pageWidth, "The film page fits its body").toBeLessThanOrEqual(
        bodyWidth,
    );
    await scanPage(page, info);

    await button.click();
    const sheet = page.getByRole("dialog", { name: "Your film", exact: true });
    await expect(sheet).toBeVisible();
    await scanPage(page, info);
    for (const control of await sheet.getByRole("button").all()) {
        await expectInsideViewport(control);
    }
    await expectInsideViewport(
        sheet.getByRole("radiogroup", { name: "Your rating" }),
    );
});

test.describe("on a phone", () => {
    // a phone's scrollbar overlays the page, where a desktop window keeps the page's scrollbar gutter
    test.use({ isMobile: true, hasTouch: true });

    test("the cast row holds three people and part of a fourth at 360px", async ({
        page,
    }) => {
        test.skip(target.name !== "local", "the full film is served locally");
        await serveFilmImages(page);
        const film = fullMovieDetail(1);
        await page.goto(`/movie/${film.tmdb_id}`, {
            waitUntil: "domcontentloaded",
        });
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: film.title,
                exact: true,
            }),
        ).toBeVisible();
        await expectThreePeopleAndPart(page);
    });
});

async function expectInsideViewport(control: Locator) {
    await expect(control).toBeVisible();
    const box = await control.boundingBox();
    if (!box) throw new Error("A visible control must have a box");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    expect(box.y + box.height).toBeLessThanOrEqual(800);
}

async function expectBarFits(page: Page, signedIn: boolean) {
    const banner = page.getByRole("banner");
    const dimensions = await banner.evaluate((element) => ({
        height: element.getBoundingClientRect().height,
        token: parseFloat(
            getComputedStyle(element).getPropertyValue(
                "--chakra-sizes-layout-navbar",
            ),
        ),
    }));
    expect(dimensions.height).toBe(dimensions.token);
    const log = banner.getByRole("button", { name: "Log a film", exact: true });
    if (!signedIn) await expect(log).toHaveCount(0);
    for (const control of [
        banner.getByRole("link", { name: "CineXplorer", exact: true }),
        banner.getByRole("button", { name: "Search films", exact: true }),
        ...(signedIn
            ? [
                  log,
                  banner.getByRole("button", {
                      name: target.username,
                      exact: true,
                  }),
              ]
            : [banner.getByRole("link", { name: "Sign in", exact: true })]),
    ])
        await expectInsideViewport(control);
}

async function expectWideBarFits(page: Page) {
    const banner = page.getByRole("banner");
    const controls = [
        banner.getByRole("link", { name: "CineXplorer", exact: true }),
        ...["Explore", "Watchlist", "Library", "History"].map((name) =>
            banner.getByRole("link", { name, exact: true }),
        ),
        banner.getByRole("search"),
        banner.getByRole("button", { name: "Log", exact: true }),
        banner.getByRole("button", { name: target.username, exact: true }),
    ];
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("Missing viewport");
    const boxes = [];
    for (const control of controls) {
        await expect(control).toBeVisible();
        const box = await control.boundingBox();
        if (!box) throw new Error("Missing bar control bounds");
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        boxes.push(box);
    }
    for (let index = 1; index < boxes.length; index++) {
        expect(boxes[index - 1].x + boxes[index - 1].width).toBeLessThanOrEqual(
            boxes[index].x,
        );
    }
    expect(
        await page.evaluate(
            () =>
                document.documentElement.scrollWidth <=
                document.body.clientWidth,
        ),
    ).toBe(true);
}

test("phone navigation fits and opens search and the account menu", async ({
    page,
}, info) => {
    await page.goto("/login");
    await expect(
        page.getByLabel("Username or Email Address", { exact: true }),
    ).toBeVisible();
    await expectBarFits(page, false);
    await scanPage(page, info);
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
    await expect(
        page.getByRole("heading", {
            name: "Popular in theaters",
            exact: true,
        }),
    ).toBeVisible();
    await expectBarFits(page, true);
    const banner = page.getByRole("banner");
    const account = banner.getByRole("button", {
        name: target.username,
        exact: true,
    });
    await expect(account).toHaveText("", { useInnerText: true });
    await scanPage(page, info);

    await page.setViewportSize({ width: 1024, height: 800 });
    await expectWideBarFits(page);
    await expect(bottomBar(page)).toHaveCount(1);
    await banner.getByRole("link", { name: "Explore", exact: true }).click();
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page).toHaveURL(new URL("/browse", target.baseURL).href);
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    await scanPage(page, info);

    await banner
        .getByRole("button", { name: "Search films", exact: true })
        .click();
    const input = banner.getByRole("combobox", {
        name: "Search films",
        exact: true,
    });
    await expect(input).toBeFocused();
    await input.fill("Alien");
    if (target.name === "local")
        await expect(banner.getByRole("listbox")).toBeVisible();
    for (const control of ["Search", "Close search"]) {
        await input.press("Tab");
        if (control === "Close search") await page.keyboard.press("Tab");
        await expect(
            banner.getByRole("button", { name: control, exact: true }),
        ).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(input).toBeHidden();
        const opener = banner.getByRole("button", {
            name: "Search films",
            exact: true,
        });
        await expect(opener).toBeFocused();
        await opener.click();
        await input.fill("Alien");
    }
    await input.press("Enter");
    await expect(page).toHaveURL(
        new URL("/search?query=Alien", target.baseURL).href,
    );
    await expect(
        page.getByRole("heading", { name: /^Search Results/ }),
    ).toBeVisible();
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toHaveCSS(
        "opacity",
        "1",
    );
    await scanPage(page, info);
    await banner
        .getByRole("button", { name: target.username, exact: true })
        .click();
    const accountMenu = page.getByRole("menu");
    await expect(accountMenu.getByRole("menuitem")).toHaveText(["Sign out"]);
    for (const width of [1024, 1023]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(accountMenu).toBeHidden();
        await page.keyboard.press("Tab");
        await expect(page.locator(":focus")).toBeVisible();
        await banner
            .getByRole("button", { name: target.username, exact: true })
            .click();
        await expect(accountMenu.getByRole("menuitem")).toHaveText([
            "Sign out",
        ]);
    }
    await pressSignOut(page);
    await expect(banner.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(accountMenu).toBeHidden();
});

test("phone bar keeps the sign-in link's text clear of its right edge", async ({
    page,
}) => {
    await page.goto("/login");
    const banner = page.getByRole("banner");
    const signIn = banner.getByRole("link", { name: "Sign in", exact: true });
    await expect(signIn).toBeVisible();
    const bounds = await banner.boundingBox();
    if (!bounds) throw new Error("The sign-in bar must have a box");
    const textRight = await signIn.evaluate((link) => {
        const text = document.createRange();
        text.selectNodeContents(link);
        return text.getBoundingClientRect().right;
    });
    const room = bounds.x + bounds.width - textRight;
    expect(room).toBeGreaterThanOrEqual(16);
});

test("at 390px wide the first film starts below the open advanced filters", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/browse");
    const film = page.getByRole("article").first();
    await expect(film).toBeVisible();
    const advanced = page.getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    const filterBar = page.getByRole("navigation", { name: "Film filters" });
    const room = async () => {
        const filters = await filterBar.boundingBox();
        const first = await film.boundingBox();
        if (!filters || !first) throw new Error("Missing bounds");
        return first.y - (filters.y + filters.height);
    };
    const closedHeight = (await filterBar.boundingBox())?.height ?? 0;
    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    await expect
        .poll(async () => (await filterBar.boundingBox())?.height)
        .toBeGreaterThan(closedHeight + 200);
    await expect.poll(room).toBeGreaterThanOrEqual(0);
    await scanPage(page, info);

    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect
        .poll(async () => (await filterBar.boundingBox())?.height)
        .toBe(closedHeight);
    await expect.poll(room).toBeGreaterThanOrEqual(0);
});

/** moves the page at once, as one scroll of that distance, and lets it handle the scroll */
async function scrollPageBy(page: Page, by: number) {
    await page.evaluate(async (top) => {
        window.scrollBy({ top, behavior: "instant" });
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
    }, by);
}

const readScroll = (page: Page) => page.evaluate(() => window.scrollY);

for (const { width, height } of [
    { width: 360, height: 800 },
    { width: 390, height: 680 },
    { width: 800, height: 680 },
]) {
    test(`Explore's controls stop below the filter bar as Tab reaches them at ${width}×${height}`, async ({
        page,
    }, info) => {
        test.skip(target.name !== "local", "the films are served locally");
        await page.setViewportSize({ width, height });
        await page.goto("/browse");
        const films = page.getByRole("article");
        await expect(films.first()).toBeVisible();
        // start from a film low in the window, deep enough that the stops back stay among the films
        await scrollPageBy(page, 2000);
        const low = await films.evaluateAll(
            (all) =>
                all.findLastIndex(
                    (film) =>
                        film.getBoundingClientRect().top < window.innerHeight,
                ) - 1,
        );
        await films.nth(low).getByRole("link").first().focus();
        for (const key of ["Shift+Tab", "Tab"])
            for (let stop = 0; stop < 12; stop += 1) {
                await page.keyboard.press(key);
                await expectSettledBelowTheBar(
                    page,
                    page.locator(":focus"),
                    height,
                    `stop ${stop + 1} by ${key} shows whole, below the filter bar`,
                );
            }
        await scanPage(page, info);
    });
}

test("focus entering the top bar or the filter bar leaves the page where it is", async ({
    page,
}) => {
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    await scrollPageBy(page, 900);
    // the scroll up brings the filter bar back
    await scrollPageBy(page, -20);
    const filters = page.getByRole("navigation", { name: "Film filters" });
    await expect(filters).toBeVisible();
    // WebKit scrolls the page to reach a control on a bar that is still sliding in
    await settledShell(page);
    const place = await readScroll(page);
    for (const control of [
        page
            .getByRole("banner")
            .getByRole("link", { name: "CineXplorer", exact: true }),
        filters.getByRole("combobox", { name: "Genre", exact: true }),
        filters.getByRole("combobox", { name: "Sort by", exact: true }),
    ]) {
        // no room to keep clear of the bars, being part of them
        await expect(control).toHaveCSS("scroll-margin-top", "0px");
        await control.focus();
        await expect(control).toBeFocused();
        await scrollPageBy(page, 0);
        expect(await readScroll(page)).toBe(place);
    }
});

const pages = [
    { name: "Home", path: "/" },
    { name: "Explore", path: "/browse" },
    { name: "Watchlist", path: "/watchlist" },
    { name: "Library", path: "/library" },
    { name: "History", path: "/history" },
];

function pageLink(page: Page, name: string) {
    return bottomBar(page).getByRole("link", { name, exact: true });
}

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

async function submitSignIn(page: Page, info: TestInfo) {
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
}

const pathOf = (page: Page) => new URL(page.url()).pathname;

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
        await expect(
            page.getByRole("banner").getByRole("link", { name: "Sign in" }),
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
    // the furthest down the page has been since Home came, so a jump that comes and goes is seen too
    const furthest = () =>
        page.evaluate(async () => {
            let y = window.scrollY;
            const note = () => {
                y = Math.max(y, window.scrollY);
            };
            window.addEventListener("scroll", note);
            await new Promise((resolve) => setTimeout(resolve, 1000));
            window.removeEventListener("scroll", note);
            return y;
        });
    const expectAtTop = async () => {
        await expect(
            page.getByRole("heading", { name: "Popular in theaters" }),
        ).toBeVisible();
        expect(await furthest()).toBe(0);
        await expect(foldedButton(page)).toHaveCount(0);
    };
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/login");
    await page
        .getByRole("button", { name: "Login", exact: true })
        .evaluate((login) => login.scrollIntoView({ block: "start" }));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await submitSignIn(page, info);
    await expect.poll(() => pathOf(page)).toBe("/");
    await expectAtTop();

    await page.goto("/movie/1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() =>
        window.scrollBy({ top: 700, behavior: "instant" }),
    );
    await openShell(page);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await bottomBar(page)
        .getByRole("link", { name: "Home", exact: true })
        .click();
    await expectAtTop();
});

test("no page is current in the bottom bar on a film's page", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the film is served locally");
    await serveFilmImages(page);
    await page.goto(`/movie/${fullMovieDetail(1).tmdb_id}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectBottomBar(page, null);
});

test("the footer's last line scrolls clear of the bottom bar", async ({
    page,
}) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() =>
        window.scrollTo({
            top: document.documentElement.scrollHeight,
            behavior: "instant",
        }),
    );
    await expectInRoom(
        page,
        page
            .getByText("This product uses the TMDB API", { exact: false })
            .last(),
        "The footer's last line shows above the bar at the page's end",
    );
});

for (const { width, height } of [
    { width: 360, height: 800 },
    { width: 390, height: 680 },
    { width: 800, height: 680 },
]) {
    test(`controls near each end of a film's page rest between the bars as Tab reaches them at ${width}×${height}`, async ({
        page,
    }) => {
        test.skip(target.name !== "local", "the film is served locally");
        await page.setViewportSize({ width, height });
        await serveFilmImages(page);
        await page.goto(`/movie/${fullMovieDetail(1).tmdb_id}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const inShell = () =>
            page
                .locator(":focus")
                .evaluate((element) => element.closest("header, nav") !== null);
        const settle = (stop: number, key: string) =>
            expectSettledBelowTheBar(
                page,
                page.locator(":focus"),
                height,
                `stop ${stop + 1} by ${key} shows whole between the bars`,
            );

        // back from the bar's first link: the footer's controls, then the page's last ones
        await pageLink(page, "Home").focus();
        for (let stop = 0; stop < 12; stop += 1) {
            await page.keyboard.press("Shift+Tab");
            expect(await inShell()).toBe(false);
            await settle(stop, "Shift+Tab");
        }

        // on from the top bar's last control, with the page left at its end
        await page
            .getByRole("banner")
            .getByRole("link", { name: "Sign in", exact: true })
            .focus();
        for (let stop = 0; stop < 12; stop += 1) {
            await page.keyboard.press("Tab");
            expect(await inShell()).toBe(false);
            await settle(stop, "Tab");
        }
    });
}

test("a poster too tall for the room between the bars is partly in it as Tab reaches it", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the films are served locally");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/browse");
    const poster = page.getByRole("article").nth(5).getByRole("link").first();
    await expect(poster).toBeVisible();
    await page.getByRole("article").nth(4).getByRole("link").first().focus();
    await tabTo(page, poster);
    const { height } = await boxOf(poster);
    const { top, bottom } = await pageRoom(page);
    expect(height, "The poster is taller than the room").toBeGreaterThan(
        bottom - top,
    );
    await expect
        .poll(async () => {
            const box = await boxOf(poster);
            return Math.min(box.y + box.height, bottom) - Math.max(box.y, top);
        })
        .toBeGreaterThan(0);
});

// a browser's text size and its zoom both leave less room for the same bar
for (const { width, height, text } of [
    { width: 320, height: 640, text: 16 },
    { width: 320, height: 640, text: 20 },
    { width: 320, height: 640, text: 24 },
    { width: 640, height: 400, text: 16 },
]) {
    test(`the bottom bar's links stay on the screen at ${width}px wide with ${text}px text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height });
        await page.goto("/login");
        await expect(bottomBar(page)).toBeVisible();
        await page.evaluate((size) => {
            document.documentElement.style.setProperty(
                "font-size",
                `${size}px`,
            );
        }, text);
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

test("the bars are see-through, and the top one solid at the page's top and while search is open", async ({
    page,
}) => {
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    const banner = page.getByRole("banner");
    await expectSurface(bottomBar(page), seeThrough);
    await expectSurface(banner, solid);
    await scrollPageBy(page, 20);
    await expectSurface(banner, seeThrough);
    await banner.getByRole("button", { name: "Search films" }).click();
    await expectSurface(banner, solid);
    await banner.getByRole("button", { name: "Close search" }).click();
    await expectSurface(banner, seeThrough);
    await scrollPageBy(page, -20);
    await expectSurface(banner, solid);
});

test("the bars are solid where less transparency is asked for, and the wide one always", async ({
    page,
    browserName,
}) => {
    test.skip(browserName !== "chromium", "the setting is made by DevTools");
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    await scrollPageBy(page, 20);
    const banner = page.getByRole("banner");
    await expectSurface(banner, seeThrough);
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await expectSurface(bottomBar(page), solid);
    await expectSurface(banner, solid);
    await page.setViewportSize({ width: 1024, height: 800 });
    await session.send("Emulation.setEmulatedMedia", { features: [] });
    await expectSurface(banner, solid);
});

async function signInToHome(page: Page, info: TestInfo) {
    await page.goto("/login");
    await submitSignIn(page, info);
    await expect(
        page
            .getByRole("banner")
            .getByRole("button", { name: target.username, exact: true }),
    ).toBeVisible();
    await expect.poll(() => pathOf(page)).toBe("/");
}

test("Log opens from the top bar and gives focus back to what shows as it closes", async ({
    page,
}, info) => {
    await signInToHome(page, info);
    const banner = page.getByRole("banner");
    const phoneLog = banner.getByRole("button", {
        name: "Log a film",
        exact: true,
    });
    const wideLog = banner.getByRole("button", { name: "Log", exact: true });
    const dialog = page.getByRole("dialog", {
        name: "Review or log",
        exact: true,
    });
    const openAndClose = async (
        opener: Locator,
        closed: Locator,
        width?: number,
    ) => {
        await opener.click();
        await expect(
            dialog.getByRole("combobox", { name: "Film", exact: true }),
        ).toBeVisible();
        if (width) await page.setViewportSize({ width, height: 800 });
        await dialog.getByRole("button", { name: "Cancel" }).click();
        await expect(dialog).toBeHidden();
        // it fades after the dialog, and a click it blocks is tried again after scrolling the page to its top
        await expect(
            page.locator('[data-scope="dialog"][data-part="backdrop"]'),
        ).toBeHidden();
        await expect(closed).toBeFocused();
    };

    await openAndClose(phoneLog, phoneLog);
    await scrollPageBy(page, 150);
    await openShell(page);
    const place = await readScroll(page);
    expect(place).toBeGreaterThan(0);
    await openAndClose(phoneLog, phoneLog);
    expect(await readScroll(page)).toBe(place);

    await openAndClose(phoneLog, wideLog, 1280);
    await openAndClose(wideLog, phoneLog, 360);

    // phone search stays open through a wide window
    await banner
        .getByRole("button", { name: "Search films", exact: true })
        .click();
    await page.setViewportSize({ width: 1280, height: 800 });
    const search = banner.getByRole("combobox", {
        name: "Search films",
        exact: true,
    });
    await openAndClose(wideLog, search, 360);
    await expect(phoneLog).toHaveCount(0);
});

async function expectTopBarHolds(page: Page, names: string[]) {
    const banner = page.getByRole("banner");
    const width = page.viewportSize()?.width ?? 0;
    const { height } = await boxOf(banner);
    let end = 0;
    for (const name of names) {
        const control = banner
            .getByRole("button", { name, exact: true })
            .or(banner.getByRole("link", { name, exact: true }));
        await expect(control).toBeVisible();
        const box = await boxOf(control);
        expect(
            box.x,
            `${name} starts after the control before it`,
        ).toBeGreaterThanOrEqual(end);
        end = box.x + box.width;
        expect(end, `${name} ends on the screen`).toBeLessThanOrEqual(width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        expect(box.width, `${name} is wide enough`).toBeGreaterThanOrEqual(24);
        expect(box.height, `${name} is tall enough`).toBeGreaterThanOrEqual(24);
    }
}

test("the top bar's controls are full touch targets that stay on small and enlarged screens", async ({
    page,
}, info) => {
    await page.goto("/login");
    const banner = page.getByRole("banner");
    const sizes = [
        { width: 320, height: 640, text: 16 },
        { width: 320, height: 640, text: 20 },
        { width: 320, height: 640, text: 24 },
        { width: 640, height: 400, text: 16 },
    ];
    const expectSizes = async (names: string[], shared: string[]) => {
        for (const { width, height, text } of sizes) {
            await page.setViewportSize({ width, height });
            await page.evaluate((size) => {
                document.documentElement.style.fontSize = `${size}px`;
            }, text);
            // the buttons take a moment to reach their new size
            await expect(() => expectTopBarHolds(page, names)).toPass({
                timeout: 5000,
            });
            if (text === 16)
                for (const name of shared) {
                    const box = await boxOf(
                        banner
                            .getByRole("button", { name, exact: true })
                            .or(
                                banner.getByRole("link", { name, exact: true }),
                            ),
                    );
                    expect(box.width, name).toBeGreaterThanOrEqual(48);
                    expect(box.height, name).toBeGreaterThanOrEqual(48);
                }
            await scanPage(page, info);
        }
        await page.evaluate(() => {
            document.documentElement.style.fontSize = "";
        });
    };

    await expect(banner.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expectSizes(
        ["CineXplorer", "Search films", "Sign in"],
        ["Search films", "Sign in"],
    );
    await banner.getByRole("button", { name: "Search films" }).click();
    await expectSizes(["Search", "Close search"], ["Close search"]);
    await banner.getByRole("button", { name: "Close search" }).click();

    await submitSignIn(page, info);
    await expect(
        banner.getByRole("button", { name: target.username, exact: true }),
    ).toBeVisible();
    const signedIn = ["Search films", "Log a film", target.username];
    await expectSizes(["CineXplorer", ...signedIn], signedIn);

    // the wordmark's text goes before any control narrows, and stays the link's name
    const home = banner.getByRole("link", { name: "CineXplorer", exact: true });
    const wordmark = home.getByText("CineXplorer", { exact: true });
    const textShows = async () => {
        const text = await boxOf(wordmark);
        const link = await boxOf(home);
        return text.y < link.y + link.height;
    };
    await page.setViewportSize({ width: 360, height: 800 });
    expect(await textShows()).toBe(true);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.evaluate(() => {
        document.documentElement.style.fontSize = "24px";
    });
    expect(await textShows()).toBe(false);
    expect(
        (await boxOf(banner.getByRole("button", { name: "Log a film" }))).width,
    ).toBeGreaterThanOrEqual(48);
});

const footOf = async (part: Locator) => {
    const { y, height } = await boxOf(part);
    return Math.round(y + height);
};
const topOf = async (part: Locator) => Math.round((await boxOf(part)).y);

test("a routine notice sits above the bottom bar, and above back to top while that shows", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the films are served locally");
    // the second page of films fails, which raises a notice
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
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    const backToTop = page.getByRole("button", {
        name: "Scroll to top",
        exact: true,
    });
    const notice = page.getByRole("status", { name: /^Server error/ });
    await expect(async () => {
        await scrollPageBy(page, 4000);
        await expect(notice).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(backToTop).toBeVisible();
    await openShell(page);
    const button = await boxOf(backToTop);
    expect(button.width).toBe(48);
    expect(button.height).toBe(48);
    expect(await page.evaluate(() => document.body.clientWidth)).toBe(
        button.x + button.width + 24,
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
    await expect.poll(() => footOf(notice)).toBe(800 - 80);
    await page.setViewportSize({ width: 1023, height: 800 });
    await expect.poll(() => footOf(notice)).toBe(bar - 12);
});

test("a priority notice sits below the top bar, and stays there as the bar goes", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the account response is made up");
    const reply = gate();
    const requested = gate();
    await page.route("**/api/verify-email/", async (route) => {
        requested.release();
        await reply.wait;
        await route.fulfill({ json: { email: "reader@example.com" } });
    });
    await page.goto("/login?verify=fixture-key");
    await page.getByRole("button", { name: "Complete Verification" }).click();
    try {
        await requested.wait;
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
        await page
            .getByRole("contentinfo")
            .getByRole("link", { name: "Privacy Policy" })
            .click();
        await expect(page).toHaveURL(/\/privacy$/);
    } finally {
        reply.release();
    }
    const notice = page.getByRole("status", { name: /^Email verified/ });
    await expect(notice).toBeVisible();
    await expect.poll(() => topOf(notice)).toBe(65 + 16);
    await foldShell(page);
    expect(await topOf(notice)).toBe(65 + 16);
});

test("back to top goes while the advanced filters are open, and returns as they close", async ({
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
    const advanced = page.getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    await advanced.click();
    await expect(backToTop).toBeHidden();
    await scanPage(page, info);
    await page.getByRole("button", { name: /^Collapse/ }).click();
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect(backToTop).toBeVisible();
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

const filterBar = (page: Page) =>
    page.locator('nav[aria-label="Film filters"]');

/** scrolls down until the bars fold, and lets them finish */
async function foldShell(page: Page, by = 600) {
    await scrollPageBy(page, by);
    await expect(foldedButton(page)).toBeVisible();
    await settledShell(page);
}

async function expectShellOpen(page: Page) {
    await expect(foldedButton(page)).toHaveCount(0);
    await settledShell(page);
    expect(await topOf(page.locator("header"))).toBe(0);
    await expect(pageLink(page, "Home")).toBeVisible();
}

async function openExplore(page: Page) {
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
}

for (const { width, height } of [
    { width: 360, height: 800 },
    { width: 844, height: 390 },
]) {
    test(`the bars fold to one button at ${width}×${height} as the page scrolls down, and open again`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height });
        await openExplore(page);
        await scrollPageBy(page, 60);
        await expectShellOpen(page);
        await foldShell(page, 10);
        // a scroll up near the top, however short
        await scrollPageBy(page, -10);
        await expectShellOpen(page);
        await foldShell(page);
        const button = foldedButton(page);
        const bar = await boxOf(bottomBar(page));
        expect(bar).toEqual({ x: 12, y: height - 72, width: 60, height: 60 });
        for (const part of [page.locator("header"), filterBar(page)])
            expect(await footOf(part)).toBeLessThanOrEqual(0);
        await scanPage(page, info);

        // a scroll up
        await scrollPageBy(page, -20);
        await expectShellOpen(page);

        // a press, which leaves focus on the page's own link and follows nothing
        await foldShell(page, 100);
        const place = await readScroll(page);
        await button.click();
        await expectShellOpen(page);
        await expect(pageLink(page, "Explore")).toBeFocused();
        expect(await readScroll(page)).toBe(place);
        expect(pathOf(page)).toBe("/browse");

        // the page's top
        await foldShell(page, 100);
        await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: "instant" }),
        );
        await expectShellOpen(page);
    });
}

test("the folded button leads to Home's link on a film's page", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the film is served locally");
    await serveFilmImages(page);
    await page.goto(`/movie/${fullMovieDetail(1).tmdb_id}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await foldShell(page);
    await foldedButton(page).click();
    await expect(pageLink(page, "Home")).toBeFocused();
    expect(pathOf(page)).toBe(`/movie/${fullMovieDetail(1).tmdb_id}`);
});

test("a tablet's bars stay open as the page scrolls down", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 1024 });
    await openExplore(page);
    await scrollPageBy(page, 600);
    await settledShell(page);
    expect(await footOf(filterBar(page))).toBeLessThanOrEqual(0);
    await expectShellOpen(page);
});

test("nothing the fold hides can take focus", async ({ page }) => {
    await openExplore(page);
    await foldShell(page);
    const button = foldedButton(page);
    // Shift+Tab from the button goes to the footer, past the links before it, and Tab leaves the page's end
    await button.focus();
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator("footer").locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();

    for (const hidden of [
        page.locator("header a").first(),
        filterBar(page).locator('[role="combobox"]').first(),
        bottomBar(page).locator("a").first(),
    ]) {
        await hidden.evaluate((control: HTMLElement) => control.focus());
        await expect(button).toBeFocused();
    }

    // from the page's start, the first stop is in the page itself
    await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur();
        document.body.tabIndex = -1;
        document.body.focus({ preventScroll: true });
        document.body.removeAttribute("tabindex");
    });
    await page.keyboard.press("Tab");
    expect(
        await page
            .locator(":focus")
            .evaluate((element) => element.closest("header, nav") === null),
    ).toBe(true);
});

test("focus in a bar moves to the folded button as it folds, and the page stays where the scroll left it", async ({
    page,
}) => {
    await openExplore(page);
    await page.keyboard.press("Tab");
    for (const control of [
        filterBar(page).getByRole("combobox", { name: "Genre", exact: true }),
        page.getByRole("banner").getByRole("link", { name: "CineXplorer" }),
        pageLink(page, "Library"),
    ]) {
        await control.focus();
        await expect(control).toBeFocused();
        const from = await readScroll(page);
        await foldShell(page);
        await expect(foldedButton(page)).toBeFocused();
        expect(await readScroll(page)).toBe(from + 600);
        await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: "instant" }),
        );
        await expectShellOpen(page);
        await expect(pageLink(page, "Explore")).toBeFocused();
    }
});

test("the bars fold and open together, and at once with reduced motion", async ({
    page,
}) => {
    await openExplore(page);
    const moving = () =>
        page.evaluate(() =>
            [...document.querySelectorAll("header, nav")].flatMap((bar) =>
                bar
                    .getAnimations({ subtree: true })
                    .filter((animation) => animation.playState === "running")
                    .map((animation) =>
                        Number(animation.effect?.getTiming().duration),
                    ),
            ),
        );
    await scrollPageBy(page, 600);
    // the page's icon crosses over from its link to the button, so it never shows twice
    const opacity = (part: Locator) =>
        part.evaluate((element) => Number(getComputedStyle(element).opacity));
    const icon = foldedButton(page).locator("div");
    expect(await opacity(icon)).toBeLessThan(1);
    const durations = await moving();
    expect(durations.length).toBeGreaterThanOrEqual(5);
    expect(new Set(durations)).toEqual(new Set([240]));
    await settledShell(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await scrollPageBy(page, -20);
    expect(await moving()).toEqual([]);
    await expectShellOpen(page);
    await scrollPageBy(page, 200);
    expect(await moving()).toEqual([]);
    expect((await boxOf(bottomBar(page))).width).toBe(60);
});

test("a window that becomes a phone's, or stops being one, has its bars open", async ({
    page,
}) => {
    await page.setViewportSize({ width: 800, height: 1024 });
    await openExplore(page);
    await scrollPageBy(page, 600);
    await settledShell(page);
    expect(await footOf(filterBar(page))).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 800, height: 390 });
    await expectShellOpen(page);
    await expect.poll(() => topOf(filterBar(page))).toBe(65);

    await foldShell(page, 100);
    await foldedButton(page).focus();
    await page.setViewportSize({ width: 800, height: 1024 });
    await expectShellOpen(page);
    await expect(pageLink(page, "Explore")).toBeFocused();
});

test("what a visitor has open keeps the bars open, and closing it leaves its button in view", async ({
    page,
}, info) => {
    test.slow();
    await signInToHome(page, info);
    await openExplore(page);
    const banner = page.getByRole("banner");
    const filters = filterBar(page);
    const advanced = filters.getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    for (const { control, inFilters } of [
        ...["Genre", "Year", "Sort by"].map((name) => ({
            control: filters.getByRole("combobox", { name, exact: true }),
            inFilters: false,
        })),
        {
            control: filters.getByRole("combobox", { name: "Language" }),
            inFilters: true,
        },
        {
            control: filters.getByRole("button", { name: "All genres" }),
            inFilters: true,
        },
    ]) {
        if (inFilters) await advanced.click();
        await control.click();
        await expect(control).toHaveAttribute("aria-expanded", "true");
        await scrollPageBy(page, 600);
        await expectShellOpen(page);
        await page.keyboard.press("Escape");
        await expect(control).toHaveAttribute("aria-expanded", "false");
        await expect(control).toBeFocused();
        expect(await topOf(control)).toBeGreaterThanOrEqual(0);
        await scrollPageBy(page, 10);
        await expectShellOpen(page);
        await scrollPageBy(page, 10);
        await expect(foldedButton(page)).toBeFocused();
        await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: "instant" }),
        );
        await expectShellOpen(page);
        await expect(advanced).toHaveAttribute("aria-expanded", "false");
    }

    await banner.getByRole("button", { name: "Search films" }).click();
    await scrollPageBy(page, 600);
    await expectShellOpen(page);
    await banner.getByRole("button", { name: "Close search" }).click();
    await expect(
        banner.getByRole("button", { name: "Search films" }),
    ).toBeFocused();
    await foldShell(page, 20);
    await expect(foldedButton(page)).toBeFocused();
});

test("the account menu closes as the page scrolls, and its button stays in view a little longer", async ({
    page,
}, info) => {
    await signInToHome(page, info);
    await openExplore(page);
    const account = page
        .getByRole("banner")
        .getByRole("button", { name: target.username, exact: true });
    const menu = page.getByRole("menu");
    await account.click();
    await expect(menu).toBeVisible();
    await scrollPageBy(page, 5);
    await expect(menu).toBeVisible();
    await scrollPageBy(page, 300);
    await expect(menu).toBeHidden();
    await expect(account).toBeFocused();
    await expectShellOpen(page);
    await scrollPageBy(page, 10);
    await expectShellOpen(page);
    await scrollPageBy(page, 10);
    await expect(foldedButton(page)).toBeFocused();
    await scanPage(page, info);
});

test("a list that gives focus back after the bars have folded doesn't put it on what is hidden", async ({
    page,
}) => {
    await openExplore(page);
    // found by its place, which holds while the bar is hidden: Genre comes first
    const genre = filterBar(page).locator('[role="combobox"]').first();
    await genre.click();
    await expect(genre).toHaveAttribute("aria-expanded", "true");
    // closes the list and scrolls past the fold in the same frame, before the list gives focus back
    await page.evaluate(async () => {
        document.activeElement?.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
        for (let step = 0; step < 3; step += 1) {
            window.scrollBy({ top: 300, behavior: "instant" });
            await new Promise(requestAnimationFrame);
        }
    });
    await expect(genre).toHaveAttribute("aria-expanded", "false");
    await scrollPageBy(page, 100);
    await expect(foldedButton(page)).toBeVisible();
    expect(
        await page
            .locator("header, nav[aria-label='Film filters']")
            .locator(":focus")
            .count(),
    ).toBe(0);
});

test("suggestions left open in a wide window don't stop a phone's bars folding", async ({
    page,
}) => {
    test.skip(target.name !== "local", "the suggestions are served locally");
    await page.setViewportSize({ width: 1280, height: 800 });
    await openExplore(page);
    const search = page
        .getByRole("banner")
        .getByRole("combobox", { name: "Search films" });
    await search.fill("movie");
    await expect(search).toHaveAttribute("aria-expanded", "true");
    await page.setViewportSize({ width: 360, height: 800 });
    // the window starts open as it becomes a phone's, wherever the page is by then, and folds as it scrolls on
    await expect(async () => {
        await scrollPageBy(page, 100);
        await expect(foldedButton(page)).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 5000 });
});

test("a fold at the end of a list closes the advanced filters and stays folded, with every row drawn", async ({
    page,
}, info) => {
    test.skip(target.name !== "local", "the films are served locally");
    await openExplore(page);
    const advanced = filterBar(page).getByRole("button", {
        name: "Advanced filters",
        exact: true,
        includeHidden: true,
    });
    const toEnd = () =>
        page.evaluate(() =>
            window.scrollTo({
                top: document.documentElement.scrollHeight,
                behavior: "instant",
            }),
        );
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        await toEnd();
        await expect(foldedButton(page)).toBeVisible();
        await foldedButton(page).click();
        await expectShellOpen(page);
        await advanced.click();
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        await settledShell(page);
        await scrollPageBy(page, -40);
        await scrollPageBy(page, 40);
        await toEnd();
        await expect(foldedButton(page)).toBeVisible();
        await expect(advanced).toHaveAttribute("aria-expanded", "false");
        if (reducedMotion === "reduce") {
            // nothing is still on its way
            const places = () =>
                page.evaluate(() =>
                    [...document.querySelectorAll("header, nav, article")].map(
                        (part) => part.getBoundingClientRect().top,
                    ),
                );
            const at = await places();
            await scrollPageBy(page, 0);
            expect(await places()).toEqual(at);
        }
        // the page's pull up as it shortens is no scroll of the visitor's
        await settledShell(page);
        await page.waitForTimeout(400);
        await expect(foldedButton(page)).toBeVisible();
        const { tops, foot } = await page.evaluate(() => ({
            tops: [...document.querySelectorAll("article")]
                .map((film) => film.getBoundingClientRect())
                .filter(({ bottom, top }) => bottom > 0 && top < innerHeight)
                .map(({ top }) => Math.round(top)),
            foot: innerHeight,
        }));
        const rows = [...new Set(tops)].sort((a, b) => a - b);
        const [firstRow = Infinity, secondRow = Infinity] = rows;
        expect(rows.length).toBeGreaterThan(1);
        // drawn from the window's top: no row fits above the first
        expect(firstRow).toBeLessThan(secondRow - firstRow);
        expect(firstRow).toBeLessThan(foot);
    }
    await scanPage(page, info);
});

for (const { name, field, applied, edit, asked } of [
    { name: "year", field: 0, applied: "1980", edit: "1995", asked: "minYear" },
    { name: "rating", field: 2, applied: "6", edit: "7", asked: "minRating" },
]) {
    test(`a ${name} field keeps the bars open while a visitor types in it`, async ({
        page,
    }) => {
        await page.goto(
            "/browse?minYear=1980&maxYear=2010&minRating=6&maxRating=9",
        );
        await expect(page.getByRole("article").first()).toBeVisible();
        const advanced = filterBar(page).getByRole("button", {
            name: "Advanced filters",
            exact: true,
        });
        if ((await advanced.getAttribute("aria-expanded")) === "false")
            await advanced.click();
        const edited = filterBar(page).getByRole("spinbutton").nth(field);
        await expect(edited).toHaveValue(applied);
        await edited.click();
        // what a browser does to show the field above its keyboard
        await scrollPageBy(page, 600);
        await expectShellOpen(page);
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        await expect(edited).toBeFocused();

        await edited.fill(edit);
        await expect
            .poll(() => new URL(page.url()).searchParams.get(asked))
            .toBe(edit);
        await expect(page.getByRole("article").first()).toBeVisible();
        await expectShellOpen(page);
        await edited.blur();
        await foldShell(page);
    });
}

test("open filters that cover the bottom bar put its links out of reach until they close", async ({
    page,
}) => {
    await page.setViewportSize({ width: 375, height: 553 });
    await page.goto("/browse?minYear=1980");
    await expect(page.getByRole("article").first()).toBeVisible();
    const advanced = filterBar(page).getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    const lastLink = pageLink(page, "History");
    const focusLink = () =>
        bottomBar(page)
            .locator("a")
            .last()
            .evaluate((element: HTMLElement) => {
                element.focus({ preventScroll: true });
                return element === document.activeElement;
            });
    await expect.poll(focusLink).toBe(false);
    // back from the page's start, past the links
    await page.evaluate(() => {
        document.body.tabIndex = -1;
        document.body.focus({ preventScroll: true });
        document.body.removeAttribute("tabindex");
    });
    // it can leave the page before it comes round to the page's end
    const atPagesEnd = page.locator("footer :focus, #bottom-bar :focus");
    await expect(async () => {
        await page.keyboard.press("Shift+Tab");
        await expect(atPagesEnd).toHaveCount(1, { timeout: 200 });
    }).toPass({ timeout: 5000 });
    await expect(page.locator("footer :focus")).toHaveCount(1);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    if ((await advanced.getAttribute("aria-expanded")) === "true")
        await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect(lastLink).toBeVisible();
    expect(await focusLink()).toBe(true);

    // a window with room for both leaves them alone
    await page.setViewportSize({ width: 390, height: 664 });
    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    await settledShell(page);
    expect(await focusLink()).toBe(true);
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
