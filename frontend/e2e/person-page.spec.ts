import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { createCatalogueResponse, fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { waitForFilmReady } from "./film-ready";
import { expect, test } from "./fixtures";
import {
    ancestor,
    boxOf,
    centerInWindow,
    revealGridPoster,
    scrollExtent,
    underPointer,
} from "./page-geometry";
import { expectSecondClickIgnored } from "./row-arrows";
import { target } from "./target";
import { atTextSizes } from "./text-size";
import { color, controls, tabTo } from "./tracking-input";

const film = fullMovieDetail(1);
const nextFilm = fullMovieDetail(8);
const [star] = film.cast ?? [];
const [director] = film.crew ?? [];
if (!star?.character || !director?.job)
    throw new Error("Expected a starring role and a director");

const places = [
    { name: "credit line", person: director },
    { name: "credits band", person: star, region: "Film credits" },
    { name: "cast row", person: star, region: "Cast", detail: star.character },
    {
        name: "crew row",
        person: director,
        region: "Crew",
        detail: director.job,
    },
];

test.skip(target.name !== "local", "Uses the local person catalogue");

for (const mode of ["mouse", "keyboard", "touch"] as const) {
    test.describe(mode, () => {
        const phone = mode === "touch";
        test.use({
            hasTouch: phone,
            viewport: { width: phone ? 390 : 1280, height: 800 },
        });

        for (const place of places) {
            if (phone && place.region === "Film credits") continue;

            test(`Explore opens a second film through the ${place.name}`, async ({
                page,
            }, info) => {
                const input = controls(page, mode);
                await serveFilmImages(page);
                await page.goto("/browse");
                const explorePoster = page.getByRole("link", {
                    name: film.title,
                    exact: true,
                });
                await expect(explorePoster).toBeVisible();
                await scanPage(page, info);
                await input.activate(explorePoster);
                await expect(page).toHaveURL(
                    (url) => url.pathname === `/movie/${film.tmdb_id}`,
                );
                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: film.title,
                        exact: true,
                    }),
                ).toBeVisible();
                await waitForFilmReady(page);
                await scanPage(page, info);

                if (phone)
                    await expect(
                        page.getByRole("region", {
                            name: "Film credits",
                            exact: true,
                        }),
                    ).toHaveCount(0);
                const scope = place.region
                    ? page.getByRole("region", {
                          name: place.region,
                          exact: true,
                      })
                    : page
                          .getByRole("paragraph")
                          .filter({ hasText: /^Directed by / });
                const personLink = scope.getByRole("link", {
                    name: place.person.name,
                    exact: true,
                });
                const personPath = `/person/${place.person.id}`;
                await expect(personLink).toHaveAttribute(
                    "href",
                    new RegExp(`^${personPath}(?:\\?|$)`),
                );
                await input.activate(
                    place.detail && mode !== "keyboard"
                        ? personLink.getByText(place.detail, { exact: true })
                        : personLink,
                );
                await expect(page).toHaveURL(
                    (url) => url.pathname === personPath,
                );
                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: place.person.name,
                        exact: true,
                    }),
                ).toBeVisible();
                await scanPage(page, info);

                const grid = page.getByRole("region", {
                    name: "Films",
                    exact: true,
                });
                const personPoster = grid.getByRole("link", {
                    name: nextFilm.title,
                    exact: true,
                });
                if (place.person.id === director.id) {
                    await revealGridPoster(page, grid, personPoster);
                    if (mode === "keyboard")
                        await grid
                            .getByRole("link", {
                                name: film.title,
                                exact: true,
                            })
                            .focus();
                }
                await input.activate(personPoster);
                await expect(page).toHaveURL(
                    (url) => url.pathname === `/movie/${nextFilm.tmdb_id}`,
                );
                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: nextFilm.title,
                        exact: true,
                    }),
                ).toBeVisible();
                await waitForFilmReady(page);
                await scanPage(page, info);
            });
        }
    });
}

const complete = { id: 1, name: "Imani Cole" };
const sparse = { id: 201, name: "Nell Voss" };
const biography = /^Imani Cole played the mapmaker/;

async function openProfile(page: Page, person: { id: number; name: string }) {
    await serveFilmImages(page);
    await page.goto(`/person/${person.id}`);
    const title = page.getByRole("heading", {
        name: person.name,
        level: 1,
        exact: true,
    });
    await expect(title).toBeVisible();
    return title;
}

function section(page: Page, name: string) {
    return page.getByRole("region", { name, exact: true });
}

function expectPixels(actual: number, expected: number) {
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1);
}

for (const width of [1280, 800, 390, 360]) {
    for (const person of [complete, sparse]) {
        test(`${person.name}'s profile fits at ${width}px in reading order`, async ({
            page,
        }, info) => {
            const phone = width < 800;
            const full = person.id === complete.id;
            const gap = phone ? 28 : 36;
            await page.setViewportSize({ width, height: 800 });
            const title = await openProfile(page, person);
            await expect(page.getByRole("heading", { level: 1 })).toHaveCount(
                1,
            );
            await expect
                .poll(
                    () =>
                        page.evaluate(() => {
                            const root = document.documentElement;
                            return root.scrollWidth - root.clientWidth;
                        }),
                    { message: "The person page fits within the window" },
                )
                .toBeLessThanOrEqual(0);

            const header = ancestor(title, 2);
            const back = page.getByRole("link", {
                name: "Back to Results",
                exact: true,
            });
            const films = section(page, "Films");
            await expect(films.getByRole("article").first()).toBeVisible();
            const [backBox, nameBox, headerBox, filmsBox] = await Promise.all(
                [back, title, header, films].map(boxOf),
            );
            expect(backBox.y + backBox.height).toBeLessThanOrEqual(headerBox.y);

            const known = section(page, "Known for");
            const photo = page.getByRole("img", {
                name: `Photo of ${person.name}`,
                exact: true,
            });
            const bio = page
                .getByRole("paragraph")
                .filter({ hasText: biography });
            if (full) {
                await expect(photo).toHaveAttribute(
                    "src",
                    /\/h632\/cast-1\.jpg$/,
                );
                await expect
                    .poll(() =>
                        photo.evaluate(
                            (element) =>
                                element instanceof HTMLImageElement &&
                                element.naturalWidth > 0,
                        ),
                    )
                    .toBe(true);
                await expect(photo).toHaveCSS("object-fit", "cover");
                await expect(photo).toHaveCSS("object-position", "50% 20%");
                await expect(
                    header.getByText(
                        "Born May 12, 1948 in Port Alder, Oregon",
                        { exact: true },
                    ),
                ).toBeVisible();
                await expect(
                    header.getByText("Died July 15, 2019", { exact: true }),
                ).toBeVisible();
                await expect(
                    header.getByRole("button", {
                        name: "Read more",
                        exact: true,
                    }),
                ).toBeVisible();
                const knownCards = known.getByRole("listitem");
                await expect(knownCards).toHaveCount(10);
                const [photoBox, bioBox, knownBox, knownCardBox] =
                    await Promise.all(
                        [photo, bio, known, knownCards.first()].map(boxOf),
                    );
                expectPixels(photoBox.width, phone ? 124 : 200);
                expectPixels(photoBox.height, photoBox.width * 1.5);
                expectPixels(
                    nameBox.x - photoBox.x - photoBox.width,
                    phone ? 16 : 32,
                );
                if (phone) {
                    expectPixels(bioBox.x, headerBox.x);
                    expectPixels(bioBox.width, headerBox.width);
                    expect(bioBox.y).toBeGreaterThan(
                        photoBox.y + photoBox.height,
                    );
                } else {
                    expectPixels(bioBox.x, nameBox.x);
                    expect(bioBox.width).toBeLessThanOrEqual(860);
                }
                expectPixels(knownBox.y - headerBox.y - headerBox.height, gap);
                // the scroller extends beyond the cards to leave room for focus rings
                expectPixels(
                    filmsBox.y - knownCardBox.y - knownCardBox.height,
                    gap,
                );
            } else {
                await expect(photo).toHaveCount(0);
                await expect(known).toHaveCount(0);
                await expect(header.getByRole("paragraph")).toHaveText([
                    "Actor",
                ]);
                await expect(header.getByRole("link")).toHaveCount(1);
                await expect(
                    header.getByRole("link", { name: /^More on TMDB,/ }),
                ).toBeVisible();
                await expect(header.getByRole("button")).toHaveCount(0);
                const initials = header.getByText("NV", { exact: true });
                await expect(initials).toHaveAttribute("aria-hidden", "true");
                const [initialsBox, detailsBox] = await Promise.all([
                    boxOf(initials),
                    boxOf(ancestor(title)),
                ]);
                expectPixels(initialsBox.width, phone ? 88 : 112);
                expectPixels(initialsBox.height, initialsBox.width);
                expect(
                    await initials.evaluate((element) => {
                        const radius =
                            getComputedStyle(element).borderTopLeftRadius;
                        return (
                            parseFloat(radius) >=
                            (radius.endsWith("%")
                                ? 50
                                : element.getBoundingClientRect().width / 2)
                        );
                    }),
                ).toBe(true);
                expectPixels(
                    nameBox.x - initialsBox.x - initialsBox.width,
                    phone ? 16 : 24,
                );
                expectPixels(
                    initialsBox.y + initialsBox.height / 2,
                    detailsBox.y + detailsBox.height / 2,
                );
                expectPixels(
                    headerBox.height,
                    Math.max(initialsBox.height, detailsBox.height),
                );
                await expect(
                    films.getByRole("group", { name: "Role" }),
                ).toHaveCount(0);
                await expect(films.getByRole("article")).toHaveCount(1);
                const onlyCard = films.getByRole("article", {
                    name: "Movie 3001",
                    exact: true,
                });
                await expect(
                    onlyCard.getByRole("link", {
                        name: "Movie 3001",
                        exact: true,
                    }),
                ).toBeVisible();
                await expect(
                    films.getByText("Kit", { exact: true }),
                ).toBeVisible();
                expectPixels(filmsBox.y - headerBox.y - headerBox.height, gap);
            }

            if (width === 1280 || width === 390) {
                const themeIs = (mode: string) =>
                    page.evaluate(
                        (theme) =>
                            document.documentElement.classList.contains(theme),
                        mode,
                    );
                await expect.poll(() => themeIs("light")).toBe(true);
                await scanPage(page, info);
                await page.evaluate(() =>
                    localStorage.setItem("theme", "dark"),
                );
                await page.reload();
                await expect(title).toBeVisible();
                await expect.poll(() => themeIs("dark")).toBe(true);
                await scanPage(page, info);
            }
        });
    }
}

for (const width of [1280, 390]) {
    test(`Imani's biography shows four lines until opened at ${width}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 800 });
        await openProfile(page, complete);
        const text = page.getByRole("paragraph").filter({ hasText: biography });
        const readMore = page.getByRole("button", {
            name: "Read more",
            exact: true,
        });
        await expect(readMore).toBeVisible();
        await expect(text.getByRole("link")).toHaveCount(0);
        const lineHeight = await text.evaluate((element) =>
            parseFloat(getComputedStyle(element).lineHeight),
        );
        const closed = (await boxOf(text)).height;
        expectPixels(closed, 4 * lineHeight);
        await readMore.click();
        await expect(
            page.getByRole("button", { name: "Show less", exact: true }),
        ).toBeVisible();
        await expect(
            text.getByRole("link", { name: film.title, exact: true }),
        ).toBeVisible();
        expect((await boxOf(text)).height).toBeGreaterThan(closed);
    });
}

async function gridLayout(cards: Locator, caption: number) {
    const [first, second, nextRow] = await Promise.all(
        [0, 1, 2].map((index) => boxOf(cards.nth(index))),
    );
    expectPixels(second.y, first.y);
    expect(second.x).toBeGreaterThan(first.x);
    const pitch = nextRow.y - first.y;
    const height = first.height + caption;
    expectPixels(pitch - height, 20);
    return {
        top: await cards
            .first()
            .evaluate(
                (element) =>
                    element.getBoundingClientRect().top + window.scrollY,
            ),
        pitch,
        height,
        caption,
    };
}

/** reads whether an item is wholly inside its row */
function wholeInRow(list: Locator, item: Locator) {
    return async () => {
        const [port, card] = await Promise.all([boxOf(list), boxOf(item)]);
        return (
            card.x >= port.x - 0.5 &&
            card.x + card.width <= port.x + port.width + 0.5
        );
    };
}

test("a film that has focus stays in the view of Known for as the window narrows", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openProfile(page, complete);
    const list = section(page, "Known for").getByRole("list");
    const item = list.getByRole("listitem").nth(5);
    const poster = item.getByRole("link").first();
    await poster.focus();
    await page.setViewportSize({ width: 390, height: 800 });
    await expect.poll(wholeInRow(list, item)).toBe(true);
    await expect(poster).toBeFocused();
});

test("a quick second click on an arrow that has just gone leaves the page as it is", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openProfile(page, complete);
    await expectSecondClickIgnored(page, section(page, "Known for"), "films");
});

test("Tab brings each film in Known for wholly into view on a phone, and a press leaves the row still", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openProfile(page, complete);
    const list = section(page, "Known for").getByRole("list");
    const items = list.getByRole("listitem");
    const poster = (index: number) =>
        items.nth(index).getByRole("link").first();
    const offset = () => list.evaluate((element) => element.scrollLeft);

    // the third film shows only its edge
    const edge = await boxOf(items.nth(2));
    await page.mouse.move(edge.x + 10, edge.y + 40);
    await page.mouse.down();
    await expect(poster(2)).toBeFocused();
    await page.waitForTimeout(500);
    expect(await offset()).toBe(0);
    await page.mouse.move(5, 5);
    await page.mouse.up();

    await poster(0).focus();
    const count = await items.count();
    for (let index = 1; index < count; index++) {
        for (
            let press = 0;
            press < 8 &&
            !(await poster(index).evaluate(
                (link) => link === document.activeElement,
            ));
            press++
        )
            await page.keyboard.press("Tab");
        await expect(poster(index)).toBeFocused();
        await expect.poll(wholeInRow(list, items.nth(index))).toBe(true);
    }
});

type GridLayout = Awaited<ReturnType<typeof gridLayout>>;

async function expectDrawnRows(page: Page, cards: Locator, layout: GridLayout) {
    const banner = await boxOf(page.getByRole("banner"));
    await expect
        .poll(
            () =>
                cards.evaluateAll(
                    (elements, { top, pitch, height, caption, bar }) => {
                        const firstTop = top - window.scrollY;
                        const inView = (y: number, bottom: number) =>
                            y < window.innerHeight && bottom > bar;
                        const expected = Array.from(
                            { length: 100 },
                            (_, index) => index,
                        )
                            .filter((index) => {
                                const y = firstTop + index * pitch;
                                return inView(y, y + height);
                            })
                            .flatMap((index) => [index, index]);
                        const visible = elements.flatMap((element) => {
                            const box = element.getBoundingClientRect();
                            return inView(box.top, box.bottom + caption)
                                ? [Math.round((box.top - firstTop) / pitch)]
                                : [];
                        });
                        return {
                            drawnNearWindow:
                                elements.length > 0 && elements.length < 40,
                            everyVisibleRowDrawn:
                                visible.length === expected.length &&
                                visible.every(
                                    (row, index) => row === expected[index],
                                ),
                        };
                    },
                    { ...layout, bar: banner.y + banner.height },
                ),
            {
                message:
                    "The grid draws every visible row and fewer than 40 cards",
            },
        )
        .toEqual({ drawnNearWindow: true, everyVisibleRowDrawn: true });
}

async function showMiddleRows(page: Page, cards: Locator, layout: GridLayout) {
    const top = Math.round(layout.top + 50 * layout.pitch - 110);
    await page.evaluate((position) => window.scrollTo(0, position), top);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
    await expectDrawnRows(page, cards, layout);
}

test("the 200-film grid draws the visible rows and resizes when captions change", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openProfile(page, director);
    const grid = section(page, "Films");
    const cards = grid.getByRole("article");
    const firstPoster = grid.getByRole("link", {
        name: "Movie 2012",
        exact: true,
    });
    await expect(firstPoster).toBeVisible();
    const collapsed = await gridLayout(cards, 20);
    await expectDrawnRows(page, cards, collapsed);
    await centerInWindow(firstPoster);
    await expectDrawnRows(page, cards, collapsed);
    const readMore = page.getByRole("button", {
        name: "Read more",
        exact: true,
    });
    await page.evaluate(() => window.scrollTo(0, 100));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(100);
    await expect(readMore).toBeInViewport({ ratio: 1 });
    await readMore.click();
    await expect(
        page.getByRole("button", { name: "Show less", exact: true }),
    ).toBeVisible();
    await expect(firstPoster).toBeVisible();
    const expanded = await gridLayout(cards, 20);
    // rows drawn past the window's edges hide a smaller move from the check
    expect(expanded.top - collapsed.top).toBeGreaterThan(2 * expanded.pitch);
    const allExtent = await scrollExtent(page);
    await showMiddleRows(page, cards, expanded);

    const roles = grid.getByRole("group", { name: "Role", exact: true });
    const crew = roles.getByRole("button", {
        name: "Director (200)",
        exact: true,
    });
    await crew.click();
    await expect(crew).toHaveAttribute("aria-pressed", "true");
    await expect(firstPoster).toBeVisible();
    await expect(grid.getByText("Director", { exact: true })).toHaveCount(0);
    const withoutCaptions = await gridLayout(cards, 0);
    expectPixels(expanded.pitch - withoutCaptions.pitch, 20);
    expectPixels(allExtent - (await scrollExtent(page)), 100 * 20);
    await showMiddleRows(page, cards, withoutCaptions);

    const all = roles.getByRole("button", { name: "All", exact: true });
    await all.click();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(firstPoster).toBeVisible();
    await expect(
        grid.getByText("Director", { exact: true }).first(),
    ).toBeVisible();
    const restored = await gridLayout(cards, 20);
    expectPixels(restored.pitch, expanded.pitch);
    expectPixels(await scrollExtent(page), allExtent);
    await showMiddleRows(page, cards, restored);
});

for (const { size, test } of atTextSizes(12, 16))
    test(`"More on TMDB" is at least 24px tall where it stands alone at ${size}px default text`, async ({
        page,
    }, info) => {
        const link = page.getByRole("link", { name: /^More on TMDB,/ });
        const height = async () => (await boxOf(link)).height;
        await openProfile(page, sparse);
        expect.soft(await height()).toBeGreaterThanOrEqual(24);
        await scanPage(page, info);

        // with a biography that credits no other source
        const catalogue = createCatalogueResponse();
        await page.route(`**/api/people/${complete.id}`, (route) => {
            const person = catalogue(new URL(route.request().url()));
            return route.fulfill({ json: { ...person, wikipedia: null } });
        });
        await openProfile(page, complete);
        await expect(
            page.getByRole("paragraph").filter({ hasText: biography }),
        ).toBeVisible();
        expect.soft(await height()).toBeGreaterThanOrEqual(24);
        await scanPage(page, info);
    });

test("a person that couldn't be read is read again from Try again", async ({
    page,
}, info) => {
    let reads = 0;
    await page.route(`**/api/people/${director.id}`, async (route) => {
        if (++reads > 1) await route.fallback();
        else
            await route.fulfill({
                status: 400,
                json: { detail: "The catalogue is unavailable." },
            });
    });
    await page.goto(`/person/${director.id}`);
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: "Couldn't load this person.",
            exact: true,
        }),
    ).toBeVisible();
    await expect(page.getByText("The catalogue is unavailable.")).toHaveCount(
        0,
    );
    await scanPage(page, info);

    await tabTo(page, page.getByRole("button", { name: "Try again" }));
    await page.keyboard.press("Enter");
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: director.name,
            exact: true,
        }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Back to Results", exact: true }),
    ).toBeFocused();
    expect(reads).toBe(2);
    await scanPage(page, info);
});

test("a person that isn't there says so, with nothing to try again", async ({
    page,
}, info) => {
    await page.route(`**/api/people/${director.id}`, (route) =>
        route.fulfill({ status: 404, json: { detail: "No such record." } }),
    );
    await page.goto(`/person/${director.id}`);
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: "Person not found",
            exact: true,
        }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(
        0,
    );
    await expect(
        page.getByRole("link", { name: "Back to Results", exact: true }),
    ).toBeVisible();
    await scanPage(page, info);
});

test("a person's roles turn gold in place, and only one that is off deepens under the pointer", async ({
    page,
}, info) => {
    await openProfile(page, director);
    const films = section(page, "Films");
    const roles = films.getByRole("group", { name: "Role", exact: true });
    const all = roles.getByRole("button", { name: "All", exact: true });
    const directed = roles.getByRole("button", {
        name: "Director (200)",
        exact: true,
    });
    const poster = films.getByRole("link", { name: "Movie 2012", exact: true });
    await expect(poster).toBeVisible();

    const ink = await color(all, "foreground");
    const off = await color(all, "foreground/6");
    const deeper = await color(all, "foreground/12");
    const on = await color(all, "imdb-gold/28");
    const edge = await color(all, "imdb-gold");
    // brought into view first, so nothing scrolls between the readings
    await films.scrollIntoViewIfNeeded();
    await directed.hover();
    const places = async () =>
        Promise.all(
            [
                films.getByRole("heading", { name: "Films", exact: true }),
                ...(await roles.getByRole("button").all()),
            ].map(boxOf),
        );
    const before = await places();

    for (const [pressed, other] of [
        [directed, all],
        [all, directed],
    ]) {
        await expect(other).toHaveAttribute("aria-pressed", "true");
        await expect(other).toHaveCSS("background-color", on);
        await expect(other).toHaveCSS("border-top-color", edge);
        await pressed.hover();
        await expect(pressed).toHaveCSS("background-color", deeper);

        await pressed.click();
        await expect(pressed).toHaveAttribute("aria-pressed", "true");
        // from the deeper fill to the gold one, with the pointer still on it
        await expect(pressed).toHaveCSS("background-color", on);
        await expect(pressed).toHaveCSS("border-top-color", edge);
        await expect(pressed).toHaveCSS("color", ink);
        expect(await underPointer(pressed)).toBe(true);
        await expect(other).toHaveAttribute("aria-pressed", "false");
        await expect(other).toHaveCSS("background-color", off);
        await expect(other).toHaveCSS("color", ink);
        expect(await places()).toEqual(before);
        await expect(poster).toBeVisible();
        await scanPage(page, info);
    }
});
