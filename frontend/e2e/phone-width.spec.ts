import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { firstBrowseFilm } from "./browse-films";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { test, expect } from "./fixtures";
import { submitLogin } from "./login";
import { expectThreePeopleAndPart } from "./people-rows";
import { scrollIntoRoom } from "./phone-shell";
import { expectSettledBelowTheBar } from "./settled-focus";
import { target } from "./target";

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
    for (const control of [
        banner.getByRole("button", { name: "Open menu", exact: true }),
        banner.getByRole("link", { name: "CineXplorer", exact: true }),
        banner.getByRole("button", { name: "Search films", exact: true }),
        signedIn
            ? banner.getByRole("button", { name: target.username, exact: true })
            : banner.getByRole("link", { name: "Sign in", exact: true }),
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

test("phone navigation fits and opens the drawer, search and account menu", async ({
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
    const wordmark = banner.getByRole("link", {
        name: "CineXplorer",
        exact: true,
    });
    const account = banner.getByRole("button", {
        name: target.username,
        exact: true,
    });
    await expect(account).toHaveText("", { useInnerText: true });
    await scanPage(page, info);

    const menuButton = banner.getByRole("button", {
        name: "Open menu",
        exact: true,
    });
    await menuButton.click();
    const drawer = page.getByRole("dialog", { name: "Menu", exact: true });
    for (const name of ["Explore", "Watchlist", "Library", "History"])
        await expect(
            drawer.getByRole("link", { name, exact: true }),
        ).toBeVisible();

    await expect(drawer).toHaveCSS("opacity", "1");
    await scanPage(page, info);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menuButton).toBeFocused();
    await menuButton.click();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(drawer).toBeHidden();
    await expectWideBarFits(page);
    await page.keyboard.press("Tab");
    await expect(wordmark).toBeFocused();
    await banner.getByRole("link", { name: "Explore", exact: true }).click();
    await page.setViewportSize({ width: 1023, height: 800 });
    await expect(drawer).toBeHidden();
    await page.setViewportSize({ width: 360, height: 800 });
    await menuButton.click();
    await drawer.getByRole("link", { name: "Explore", exact: true }).click();
    await expect(drawer).toBeHidden();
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
    await accountMenu.getByRole("menuitem", { name: "Sign out" }).click();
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
