import { scanPage } from "./axe";
import { reuseFilmLists } from "./browse-films";
import { expect, test } from "./fixtures";

test.beforeEach(({ page }) => reuseFilmLists(page));

for (const path of ["/browse", "/browse/", "/browse/upcoming"]) {
    test(`closed advanced filters pass the accessibility scan on ${path}`, async ({
        page,
    }, info) => {
        await page.goto(path);
        const opener = page.getByRole("button", { name: "Advanced filters" });
        await expect(opener).toHaveAttribute("aria-expanded", "false");
        await scanPage(page, info);
    });
}

for (const colorScheme of ["light", "dark"] as const) {
    test(`loading results stay readable in ${colorScheme} mode`, async ({
        page,
    }, info) => {
        await page.emulateMedia({ colorScheme });
        let releaseFilms: (() => void) | undefined;
        const filmsHeld = new Promise<void>((resolve) => {
            releaseFilms = resolve;
        });
        await page.route(
            (url) => url.pathname === "/api/movies/upcoming",
            async (route) => {
                await filmsHeld;
                await route.fallback();
            },
        );
        try {
            await page.goto("/browse/upcoming");
            await expect(page.locator("html")).toHaveClass(
                new RegExp(`\\b${colorScheme}\\b`),
            );
            const loading = page.getByText("Loading results...", {
                exact: true,
            });
            await expect(loading).toBeVisible();
            await scanPage(page, info);
            await expect(loading).toHaveCSS("opacity", "1");
        } finally {
            releaseFilms?.();
        }
    });
}

test("Tab moves from the filter row to the catalogue while the drawer is closed", async ({
    page,
}) => {
    await page.goto("/browse");
    const filters = page.getByRole("navigation", { name: "Film filters" });
    const sort = filters.getByRole("combobox", { name: "Sort by" });
    await sort.focus();
    await page.keyboard.press("Tab");
    const windows = page.getByRole("navigation", { name: "Release windows" });
    await expect(
        windows.getByRole("link", { name: "All films" }),
    ).toBeFocused();
});

test("Collapse returns keyboard focus to Advanced filters", async ({
    page,
}) => {
    await page.goto("/browse");
    const opener = page.getByRole("button", { name: "Advanced filters" });
    await opener.press("Enter");
    const collapse = page.getByRole("button", {
        name: "Collapse advanced filters",
    });
    await collapse.press("Enter");
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await expect(opener).toBeFocused();
});

test("a scroll-driven close releases drawer focus without refocusing the opener", async ({
    page,
}) => {
    await page.goto("/browse");
    const opener = page.getByRole("button", {
        name: "Advanced filters",
        exact: true,
        includeHidden: true,
    });
    await opener.press("Enter");
    const collapse = page.getByRole("button", {
        name: "Collapse advanced filters",
        includeHidden: true,
    });
    await collapse.focus();
    await expect(collapse).toBeFocused();
    await page.mouse.wheel(0, 450);
    await expect(
        page.getByTestId("collapsible-sub-nav-drawer"),
    ).toHaveAttribute("aria-hidden", "true");
    await expect(collapse).not.toBeFocused();
    await expect(opener).not.toBeFocused();
});

for (const [filter, placeholder, draft] of [
    ["year", "1900", "20"],
    ["rating", "0.0", "11"],
]) {
    test(`scrolling discards an unapplied ${filter} without reopening the drawer`, async ({
        page,
    }) => {
        await page.goto("/browse");
        const initialUrl = page.url();
        const opener = page.getByRole("button", {
            name: "Advanced filters",
            exact: true,
            includeHidden: true,
        });
        const drawer = page.getByTestId("collapsible-sub-nav-drawer");
        await opener.press("Enter");
        const field = drawer.getByPlaceholder(placeholder, { exact: true });
        await field.fill(draft);
        await expect(field).toBeFocused();

        await page.mouse.wheel(0, 450);
        await expect(drawer).toHaveAttribute("aria-hidden", "true");
        await expect(field).not.toBeFocused();
        await expect(opener).not.toBeFocused();
        await expect(field).toHaveValue("");
        await expect(page).toHaveURL(initialUrl);
        await expect(drawer).toHaveAttribute("aria-hidden", "true");
    });
}

test("scroll close discards a valid year after Tab leaves its field", async ({
    page,
}) => {
    // install before rendering so the year fields never see the clock start at the epoch
    await page.clock.install();
    await page.goto("/browse");
    const opener = page.getByRole("button", {
        name: "Advanced filters",
        exact: true,
        includeHidden: true,
    });
    await opener.press("Enter");
    const filters = page.getByRole("navigation", {
        name: "Film filters",
        includeHidden: true,
    });
    const year = filters
        .getByRole("spinbutton", { includeHidden: true })
        .first();
    await expect(year).toBeVisible();
    const initialUrl = page.url();
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(new Date(now + 1000));

    await year.fill("2001");
    await year.press("Tab");
    await expect(year).not.toBeFocused();
    await page.mouse.wheel(0, 450);
    await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(200);
    // queue the scroll handler before advancing its animation frame on the test clock
    await page.evaluate(() => window.dispatchEvent(new Event("scroll")));
    await page.clock.runFor(100);
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await expect(year).toHaveValue("");

    await page.clock.runFor(500);
    await expect(page).toHaveURL(initialUrl);
    await expect(opener).toHaveAttribute("aria-expanded", "false");
});

test("keeps the year and rating when their updates overlap", async ({
    page,
}) => {
    await page.clock.install();
    await page.goto("/browse");
    const filters = page.getByRole("navigation", { name: "Film filters" });
    await filters
        .getByRole("button", { name: "Advanced filters", exact: true })
        .press("Enter");
    const year = filters.getByRole("spinbutton").nth(0);
    const rating = filters.getByRole("spinbutton").nth(2);
    await expect(year).toBeVisible();
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(new Date(now + 1000));

    await year.fill("2001");
    await rating.fill("6");
    await page.clock.runFor(500);

    await expect
        .poll(() => {
            const search = new URL(page.url()).searchParams;
            return [search.get("minYear"), search.get("minRating")];
        })
        .toEqual(["2001", "6"]);
    await expect(year).toHaveValue("2001");
    await expect(rating).toHaveValue("6");
});

test("keeps Explore's cleared filters when it opens between filter updates", async ({
    page,
}) => {
    await page.clock.install();
    await page.goto("/browse");
    const explore = page.getByRole("link", { name: "Explore", exact: true });
    const filters = page.getByRole("navigation", { name: "Film filters" });
    const opener = filters.getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    await opener.press("Enter");
    const fields = filters.getByRole("spinbutton", { includeHidden: true });
    const year = fields.nth(0);
    const rating = fields.nth(2);
    await expect(year).toBeVisible();
    const initialUrl = page.url();
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(new Date(now + 1000));

    await year.fill("2001");
    // place Explore between the two debounce callbacks at the same deadline
    await explore.evaluate((link: HTMLAnchorElement) =>
        window.setTimeout(() => link.click(), 500),
    );
    await rating.fill("6");
    await page.clock.runFor(500);

    await expect(page).toHaveURL(initialUrl);
    await expect(
        page.getByRole("heading", { level: 1, name: "Popular films" }),
    ).toBeVisible();
    await expect(year).toHaveValue("");
    await expect(rating).toHaveValue("");
});

for (const navigation of ["Explore", "Back"]) {
    test(`${navigation} discards a rating draft after the destination renders`, async ({
        page,
    }) => {
        const destination =
            navigation === "Back" ? "/browse/upcoming" : "/browse";
        await page.clock.install();
        await page.goto(destination);
        if (navigation === "Back") {
            await page
                .getByRole("navigation", { name: "Release windows" })
                .getByRole("link", { name: "All films" })
                .click();
        }
        await expect(page).toHaveURL(/\/browse$/);
        const filters = page.getByRole("navigation", { name: "Film filters" });
        await filters
            .getByRole("button", { name: "Advanced filters", exact: true })
            .press("Enter");
        const fields = filters.getByRole("spinbutton", { includeHidden: true });
        const year = fields.nth(0);
        const rating = fields.nth(2);
        await expect(year).toBeVisible();
        const now = await page.evaluate(() => Date.now());
        await page.clock.pauseAt(new Date(now + 1000));

        await year.fill("2001");
        await page.clock.runFor(250);
        await rating.fill("6");
        await page.clock.runFor(250);
        await expect(page).toHaveURL(/\/browse\?minYear=2001$/);
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: "Popular films, since 2001",
            }),
        ).toBeVisible();
        await expect(rating).toHaveValue("6");

        if (navigation === "Back") {
            await page.goBack();
        } else {
            await page
                .getByRole("link", { name: "Explore", exact: true })
                .click();
        }
        await expect(page).toHaveURL(destination);
        const destinationHeading =
            navigation === "Back" ? "Most anticipated" : "Popular films";
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: destinationHeading,
                exact: true,
            }),
        ).toBeVisible();
        await page.clock.runFor(250);
        await expect(page).toHaveURL(destination);
        await expect(rating).toHaveValue("");
    });
}

test("Back discards a rating draft when the next catalogue page is still loading", async ({
    page,
}) => {
    let releaseModule: (() => void) | undefined;
    const moduleDelay = new Promise<void>((resolve) => {
        releaseModule = resolve;
    });
    let moduleRequested = false;
    await page.route(
        /\/Upcoming(?:[-.][^/]*)?\.(?:js|tsx)(?:\?.*)?$/,
        async (route) => {
            moduleRequested = true;
            await moduleDelay;
            await route.fallback();
        },
    );
    try {
        await page.clock.install();
        await page.goto("/browse");
        const heading = page.getByRole("heading", {
            level: 1,
            name: "Popular films",
            exact: true,
        });
        const filters = page.getByRole("navigation", { name: "Film filters" });
        await filters
            .getByRole("button", { name: "Advanced filters", exact: true })
            .press("Enter");
        const rating = filters.getByRole("spinbutton").nth(2);
        await expect(rating).toBeVisible();
        const now = await page.evaluate(() => Date.now());
        await page.clock.pauseAt(new Date(now + 1000));

        await rating.fill("6");
        await page.clock.runFor(100);
        await page
            .getByRole("navigation", { name: "Release windows" })
            .getByRole("link", { name: "Coming soon" })
            .press("Enter");
        await expect(page).toHaveURL("/browse/upcoming");
        await expect.poll(() => moduleRequested).toBe(true);
        await expect(heading).toBeVisible();

        const ratingRequests: string[] = [];
        page.on("request", (request) => {
            const url = new URL(request.url());
            const minimumRating = url.searchParams.get("vote_average_gte");
            if (
                url.pathname === "/api/movies/browse" &&
                minimumRating !== null
            ) {
                ratingRequests.push(minimumRating);
            }
        });
        await page.goBack();
        await expect(page).toHaveURL("/browse");
        releaseModule?.();
        await page.clock.runFor(500);

        await expect(page).toHaveURL("/browse");
        await expect(heading).toBeVisible();
        await expect(rating).toHaveValue("");
        expect(ratingRequests).toEqual([]);
    } finally {
        releaseModule?.();
    }
});
