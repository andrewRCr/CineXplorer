import { waitForFilmReady } from "./film-ready";
import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { expect, test } from "./fixtures";
import {
    boxOf,
    centerInWindow,
    pageSpinner,
    revealGridPoster,
} from "./page-geometry";
import { expectInRoom, foldedButton, foldShell, pageRoom } from "./phone-shell";
import { expectSettledBelowTheBar } from "./settled-focus";
import { target } from "./target";
import { controls, tabTo, type InputMode } from "./tracking-input";

const firstFilm = fullMovieDetail(1);
const secondFilm = fullMovieDetail(8);
const [director] = firstFilm.crew ?? [];
const [star] = firstFilm.cast ?? [];
const castmate = secondFilm.cast?.[12];
if (!director || !star || !castmate)
    throw new Error("Expected the two films to have full credits");

const explorePath = "/browse?genres=18";
const phone = { width: 390, height: 844 };
const wide = { width: 1280, height: 800 };

test.skip(target.name !== "local", "Uses the local person catalogue");
test.use({ reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
    await serveFilmImages(page);
});

function heading(page: Page, name: string) {
    return page.getByRole("heading", { name, level: 1, exact: true });
}

function link(scope: Page | Locator, name: string) {
    return scope.getByRole("link", { name, exact: true });
}

function back(page: Page, name: string) {
    return link(page, `Back to ${name}`);
}

function region(page: Page, name: string) {
    return page.getByRole("region", { name, exact: true });
}

function directorLink(page: Page) {
    return link(
        page.getByRole("paragraph").filter({ hasText: /^Directed by / }),
        director.name,
    );
}

async function openFirstFilm(page: Page) {
    await page.goto(`/movie/${firstFilm.tmdb_id}`);
    await expect(heading(page, firstFilm.title)).toBeVisible();
    await waitForFilmReady(page);
}

function position(page: Page) {
    return page.evaluate(() => window.scrollY);
}

async function expectTop(page: Page) {
    await expect.poll(() => position(page)).toBe(0);
}

async function expectLinkHeight(control: Locator, top: number) {
    await expect
        .poll(async () => Math.abs((await boxOf(control)).y - top), {
            message: "The link is within 2px of its height before leaving",
        })
        .toBeLessThanOrEqual(2);
}

async function pressBack(page: Page, name: string, mode: InputMode) {
    const control = back(page, name);
    if (mode === "keyboard") {
        await control.focus();
        await page.keyboard.press("Enter");
    } else await controls(page, mode).activate(control);
}

/** press a link `below` px under the middle of the window, or over it, and give its height there */
async function pressAtHeight(
    page: Page,
    control: Locator,
    mode: InputMode,
    below = 70,
) {
    if (mode === "keyboard") await tabTo(page, control);
    else await control.scrollIntoViewIfNeeded();
    await centerInWindow(control);
    await page.evaluate((distance) => window.scrollBy(0, -distance), below);
    await expect(control).toBeInViewport({ ratio: 1 });
    const { y: top, height } = await boxOf(control);
    const middle = await page.evaluate(() => window.innerHeight / 2);
    // a landing that only centers the link must not pass
    expect(Math.abs(top + height / 2 - middle)).toBeGreaterThan(30);
    await controls(page, mode).activate(control);
    return top;
}

async function expectLanding(
    control: Locator,
    place: string,
    id: number,
    top: number,
) {
    await expect(control).toHaveAttribute("data-step-place", place);
    await expect(control).toHaveAttribute("data-step-id", String(id));
    await expectLinkHeight(control, top);
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport({ ratio: 1 });
}

async function bringDeepPosterNear(page: Page, poster: Locator) {
    const grid = region(page, "Films");
    await expect(grid.getByRole("article").first()).toBeVisible();
    await expect(poster).toHaveCount(0);
    await revealGridPoster(page, grid, poster);
}

for (const mode of ["mouse", "keyboard", "touch"] as const) {
    test.describe(mode, () => {
        const touch = mode === "touch";
        test.use({ viewport: touch ? phone : wide, hasTouch: touch });

        test("Back retraces the cast card, the deep poster and the credit to filtered Explore", async ({
            page,
        }, info) => {
            await page.goto(explorePath);
            const explorePoster = link(page, firstFilm.title);
            await expect(explorePoster).toBeVisible();
            if (mode !== "keyboard") await scanPage(page, info);
            if (mode === "keyboard") await tabTo(page, explorePoster);
            const bar = await boxOf(page.getByRole("banner"));
            const saved = 120;
            await page.evaluate((y) => window.scrollTo(0, y), saved);
            await expect
                .poll(() =>
                    page.evaluate((expected) => {
                        for (
                            let index = 0;
                            index < sessionStorage.length;
                            index++
                        ) {
                            const key = sessionStorage.key(index);
                            if (key?.startsWith("scroll-")) {
                                const entry: { position?: number } = JSON.parse(
                                    sessionStorage.getItem(key) ?? "{}",
                                );
                                if (entry.position === expected) return true;
                            }
                        }
                        return false;
                    }, saved),
                )
                .toBe(true);
            await expect(explorePoster).toBeInViewport({ ratio: 1 });
            const exploreTop = (await boxOf(explorePoster)).y;
            expect(exploreTop).toBeGreaterThan(bar.y + bar.height);
            await controls(page, mode).activate(explorePoster);
            await expect(heading(page, firstFilm.title)).toBeVisible();
            await waitForFilmReady(page);
            if (mode !== "keyboard") await scanPage(page, info);

            const creditTop = await pressAtHeight(
                page,
                directorLink(page),
                mode,
                -50,
            );
            await expect(heading(page, director.name)).toBeVisible();
            if (mode !== "keyboard") await scanPage(page, info);

            const grid = region(page, "Films");
            const deepPoster = link(grid, secondFilm.title);
            await bringDeepPosterNear(page, deepPoster);
            if (mode === "keyboard") await link(grid, firstFilm.title).focus();
            const posterTop = await pressAtHeight(page, deepPoster, mode, -60);
            await expect(heading(page, secondFilm.title)).toBeVisible();
            await waitForFilmReady(page);
            if (mode !== "keyboard") await scanPage(page, info);

            const cast = region(page, "Cast");
            const castLink = link(cast, castmate.name);
            const castPort = await boxOf(
                cast.getByRole("list", { name: "Cast" }),
            );
            expect((await boxOf(castLink)).x).toBeGreaterThan(
                castPort.x + castPort.width,
            );
            const castTop = await pressAtHeight(page, castLink, mode, 90);
            await expect(heading(page, castmate.name)).toBeVisible();
            if (mode !== "keyboard") await scanPage(page, info);

            await pressBack(page, secondFilm.title, mode);
            await expect(heading(page, secondFilm.title)).toBeVisible();
            await waitForFilmReady(page);
            await expectLanding(castLink, "cast", castmate.id, castTop);

            await pressBack(page, director.name, mode);
            await expect(heading(page, director.name)).toBeVisible();
            await expectLanding(
                deepPoster,
                "films",
                secondFilm.tmdb_id,
                posterTop,
            );

            await pressBack(page, firstFilm.title, mode);
            await expect(heading(page, firstFilm.title)).toBeVisible();
            await waitForFilmReady(page);
            await expectLanding(
                directorLink(page),
                "directors",
                director.id,
                creditTop,
            );

            await pressBack(page, "Results", mode);
            await expect(page).toHaveURL(explorePath);
            await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
            await expect
                .poll(async () => Math.abs((await position(page)) - saved))
                .toBeLessThanOrEqual(2);
            await expectLinkHeight(explorePoster, exploreTop);
        });
    });
}

test("a refresh after landing opens at the top and keeps earlier steps", async ({
    page,
}) => {
    await openFirstFilm(page);
    await directorLink(page).click();
    await expect(heading(page, director.name)).toBeVisible();
    const deepPoster = link(region(page, "Films"), secondFilm.title);
    await bringDeepPosterNear(page, deepPoster);
    const top = await pressAtHeight(page, deepPoster, "mouse");
    await expect(heading(page, secondFilm.title)).toBeVisible();
    await waitForFilmReady(page);

    await back(page, director.name).click();
    await expect(heading(page, director.name)).toBeVisible();
    await expectLanding(deepPoster, "films", secondFilm.tmdb_id, top);
    expect(await position(page)).toBeGreaterThan(0);
    await page.reload();
    await expect(heading(page, director.name)).toBeVisible();
    await expectTop(page);
    await back(page, firstFilm.title).click();
    await expect(heading(page, firstFilm.title)).toBeVisible();
    await waitForFilmReady(page);
    await expect(directorLink(page)).toBeFocused();
});

test("a person's address opened in a new tab goes back to the collection", async ({
    page,
}) => {
    await page.goto(explorePath);
    await link(page, firstFilm.title).click();
    await expect(heading(page, firstFilm.title)).toBeVisible();
    await waitForFilmReady(page);
    await directorLink(page).click();
    await expect(heading(page, director.name)).toBeVisible();
    await expect(back(page, firstFilm.title)).toBeVisible();

    const tab = await page.context().newPage();
    await serveFilmImages(tab);
    await tab.goto(page.url());
    await expect(heading(tab, director.name)).toBeVisible();
    const results = back(tab, "Results");
    await expect(results).toBeVisible();
    await results.click();
    await expect(tab).toHaveURL(explorePath);
    await expect(tab.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
});

test("browser Back returns to the top of a film", async ({ page }) => {
    await openFirstFilm(page);
    const person = link(region(page, "Cast"), castmate.name);
    await person.scrollIntoViewIfNeeded();
    expect(await position(page)).toBeGreaterThan(0);
    await person.click();
    await expect(heading(page, castmate.name)).toBeVisible();
    await page.goBack();
    await expect(heading(page, firstFilm.title)).toBeVisible();
    await waitForFilmReady(page);
    await expectTop(page);
});

for (const state of ["loading", "error"] as const) {
    test(`Back from the ${state} person page lands on the credit`, async ({
        page,
    }, info) => {
        let release = () => {};
        const held = new Promise<void>((resolve) => {
            release = resolve;
        });
        await page.route(`**/api/people/${director.id}`, async (route) => {
            if (state === "loading") await held;
            await route.fulfill({
                status: 503,
                json: {
                    detail: "External API is busy, please try again later",
                },
            });
        });

        try {
            await openFirstFilm(page);
            const credit = directorLink(page);
            const top = await pressAtHeight(page, credit, "mouse", -50);
            if (state === "loading") {
                await expect(pageSpinner(page)).toBeVisible();
                await scanPage(page, info, { waiting: true });
            } else {
                await expect(
                    heading(page, "Couldn't load this person."),
                ).toBeVisible();
                await expect(
                    page.getByText("External API is busy"),
                ).toHaveCount(0);
                await scanPage(page, info);
            }
            const returnLink = back(page, firstFilm.title);
            await expect(returnLink).toBeVisible();
            await returnLink.click();
            await expect(heading(page, firstFilm.title)).toBeVisible();
            await waitForFilmReady(page);
            await expectLanding(credit, "directors", director.id, top);
        } finally {
            release();
        }
    });
}

test("turning a phone brings the returning poster inside the available room", async ({
    page,
}) => {
    await page.setViewportSize(phone);
    await openFirstFilm(page);
    await directorLink(page).click();
    await expect(heading(page, director.name)).toBeVisible();
    const poster = link(region(page, "Films"), secondFilm.title);
    await bringDeepPosterNear(page, poster);
    const top = await pressAtHeight(page, poster, "mouse");
    await expect(heading(page, secondFilm.title)).toBeVisible();
    await waitForFilmReady(page);

    await page.setViewportSize({ width: 844, height: 390 });
    await back(page, director.name).click();
    await expect(heading(page, director.name)).toBeVisible();
    await expect(poster).toBeFocused();
    const room = await pageRoom(page);
    const minimum = room.top + 8;
    const { height } = await boxOf(poster);
    const maximum = room.bottom - height - 8;
    expect(top).toBeGreaterThan(maximum);
    await expectLinkHeight(poster, Math.max(minimum, maximum));
    if (maximum >= minimum) await expect(poster).toBeInViewport({ ratio: 1 });
});

for (const edge of ["top", "foot"] as const) {
    test(`Back lands clear of the open bars on a poster pressed at the window's ${edge} while they were folded`, async ({
        page,
    }) => {
        await page.setViewportSize(phone);
        await page.goto(`/person/${director.id}`);
        await expect(heading(page, director.name)).toBeVisible();
        const poster = link(region(page, "Films"), secondFilm.title);
        await bringDeepPosterNear(page, poster);
        await foldShell(page, 100);
        const { y, height } = await boxOf(poster);
        const place = edge === "top" ? 20 : phone.height - height - 20;
        // on down the page, so the bars stay folded
        await page.evaluate((by) => window.scrollBy(0, by), y - place - 100);
        await page.evaluate(() => window.scrollBy(0, 100));
        await expectLinkHeight(poster, place);
        await expect(foldedButton(page)).toBeVisible();
        await poster.click();
        await expect(heading(page, secondFilm.title)).toBeVisible();
        await waitForFilmReady(page);

        await back(page, director.name).click();
        await expect(heading(page, director.name)).toBeVisible();
        await expect(poster).toBeFocused();
        await expectInRoom(page, poster, "The poster lands between the bars");
    });
}

test("a star hidden on a narrow screen gives way to the same person in Cast", async ({
    page,
}, info) => {
    await openFirstFilm(page);
    const band = region(page, "Film credits");
    await link(band, star.name).click();
    await expect(heading(page, star.name)).toBeVisible();
    await scanPage(page, info);

    await page.setViewportSize(phone);
    await back(page, firstFilm.title).click();
    await expect(heading(page, firstFilm.title)).toBeVisible();
    await waitForFilmReady(page);
    await expect(band).toHaveCount(0);
    const castLink = link(region(page, "Cast"), star.name);
    await expect(castLink).toBeFocused();
    await expectInRoom(page, castLink, "The person shows between the bars");
});

test("Shift+Tab up a biography keeps every control below the bar", async ({
    page,
}, info) => {
    await page.setViewportSize({ width: 390, height: 390 });
    await page.goto(`/person/${star.id}`);
    await expect(heading(page, star.name)).toBeVisible();
    await page.getByRole("button", { name: "Read more", exact: true }).click();
    await scanPage(page, info);
    const known = region(page, "Known for");
    await known.getByRole("link").first().focus();
    const path = [
        page.getByRole("link", { name: /^More on TMDB,/ }),
        page.getByRole("link", { name: /^CC BY-SA,/ }),
        page.getByRole("link", { name: /^Wikipedia,/ }),
        page.getByRole("button", { name: "Show less", exact: true }),
        page
            .getByRole("paragraph")
            .getByRole("link", { name: firstFilm.title, exact: true }),
        back(page, "Results"),
    ];
    for (const control of path) {
        await page.keyboard.press("Shift+Tab");
        await expect(control).toBeFocused();
        await expectSettledBelowTheBar(
            page,
            control,
            390,
            "The focus ring clears the bar",
        );
    }
});

test("a long Back label is cut to 320px and keeps its full accessible name", async ({
    page,
}, info) => {
    const title =
        "The Improbable Voyage of the Lighthouse Keeper's Youngest Daughter";
    await page.setViewportSize(wide);
    await page.goto(`/person/${star.id}`);
    await link(region(page, "Films"), title).click();
    await expect(heading(page, title)).toBeVisible();
    await waitForFilmReady(page);
    await link(region(page, "Cast"), star.name).click();
    await expect(heading(page, star.name)).toBeVisible();
    const backLink = back(page, title);
    await expect(backLink).toHaveAccessibleName(`Back to ${title}`);
    await scanPage(page, info);
    const text = backLink.getByText(title, { exact: true });
    expect((await boxOf(text)).width).toBeLessThanOrEqual(320);
    await expect(text).toHaveCSS("text-overflow", "ellipsis");
    await expect(text).toHaveCSS("overflow-x", "hidden");
    expect(
        await text.evaluate((element) => element.scrollWidth),
    ).toBeGreaterThan(320);
});

test("Back lands on a film beyond the first view in Known for", async ({
    page,
}, info) => {
    await page.setViewportSize(phone);
    await page.goto(`/person/${star.id}`);
    await expect(heading(page, star.name)).toBeVisible();
    await scanPage(page, info);
    const known = region(page, "Known for");
    const poster = link(known, "Movie 1002");
    await expect(poster).toBeVisible();
    const port = await boxOf(known.getByRole("list"));
    expect((await boxOf(poster)).x).toBeGreaterThan(port.x + port.width);
    const top = await pressAtHeight(page, poster, "mouse");
    await expect(heading(page, "Movie 1002")).toBeVisible();
    await waitForFilmReady(page);
    await scanPage(page, info);

    await back(page, star.name).click();
    await expect(heading(page, star.name)).toBeVisible();
    await expectLanding(poster, "known-for", 1002, top);
});

test("Back reopens the biography and lands on its film link clear of the bar", async ({
    page,
}) => {
    await page.setViewportSize(phone);
    await page.goto(`/person/${star.id}`);
    await expect(heading(page, star.name)).toBeVisible();
    await page.getByRole("button", { name: "Read more", exact: true }).click();
    const title = link(page.getByRole("paragraph"), firstFilm.title);
    const top = await pressAtHeight(page, title, "mouse");
    await expect(heading(page, firstFilm.title)).toBeVisible();
    await waitForFilmReady(page);

    await back(page, star.name).click();
    await expect(heading(page, star.name)).toBeVisible();
    await expect(
        page.getByRole("button", { name: "Show less", exact: true }),
    ).toBeVisible();
    await expectLanding(title, "biography", firstFilm.tmdb_id, top);
    await expectSettledBelowTheBar(
        page,
        title,
        phone.height,
        "The biography link clears the bar",
    );
});

test("Back preserves the role and lands in the filtered film grid", async ({
    page,
}, info) => {
    await page.setViewportSize(phone);
    await page.goto(`/person/${star.id}`);
    await expect(heading(page, star.name)).toBeVisible();
    const films = region(page, "Films");
    const role = films
        .getByRole("group", { name: "Role", exact: true })
        .getByRole("button", { name: "Director (5)", exact: true });
    await role.click();
    await expect(role).toHaveAttribute("aria-pressed", "true");
    await scanPage(page, info);
    const poster = link(films, "Movie 1005");
    const top = await pressAtHeight(page, poster, "mouse");
    await expect(heading(page, "Movie 1005")).toBeVisible();
    await waitForFilmReady(page);
    await scanPage(page, info);
    await expect(page).toHaveURL((url) => !url.searchParams.has("role"));

    await back(page, star.name).click();
    await expect(heading(page, star.name)).toBeVisible();
    await expect(page).toHaveURL(
        (url) => url.searchParams.get("role") === "director",
    );
    await expect(role).toHaveAttribute("aria-pressed", "true");
    await expectLanding(poster, "films", 1005, top);
});
