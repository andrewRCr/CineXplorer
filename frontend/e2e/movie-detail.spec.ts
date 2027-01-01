import { waitForFilmReady } from "./film-ready";
import type { Locator, Page } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { markIcons } from "@/components/movie/markIcons";
import { scanPage } from "./axe";
import { firstBrowseFilm } from "./browse-films";
import { fullMovieDetail } from "./catalogue";
import { openFilmControls, openRatedFilm } from "./film-log-fixture";
import { filmStill, serveFilmImages } from "./film-images";
import {
    ancestor,
    centerInWindow,
    compositeOpacity,
    iconOf,
    paintsAt,
    shapesOf,
} from "./page-geometry";
import {
    expectArrowsBesidePortraits,
    expectThreePeopleAndPart,
    expectWholeCredits,
    shownLines,
} from "./people-rows";
import { expectInRoom } from "./phone-shell";
import { expectSecondClickIgnored } from "./row-arrows";
import { expectSettledBelowTheBar, withRing } from "./settled-focus";
import { test, expect } from "./fixtures";
import { color, tabTo } from "./tracking-input";
import { target } from "./target";

test("movie detail returns to the same browse filters", async ({
    page,
}, info) => {
    const movie = await firstBrowseFilm(
        page,
        "/browse?minYear=1980&maxYear=1983",
    );
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    await scanPage(page, info);
    await page
        .getByRole("link", { name: movie.title, exact: true })
        .first()
        .click();
    await expect(
        page.getByRole("heading", { name: movie.title, exact: true }),
    ).toBeVisible();
    await waitForFilmReady(page);
    await scanPage(page, info);
    await page
        .getByRole("link", { name: "Back to Results", exact: true })
        .click();
    await expect(page).toHaveURL(
        (url) =>
            url.pathname === "/browse" &&
            url.searchParams.get("minYear") === "1980" &&
            url.searchParams.get("maxYear") === "1983",
    );
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
});

const film = fullMovieDetail(1);

function filmHeading(page: Page, { title }: { title: string }) {
    return page.getByRole("heading", { level: 1, name: title, exact: true });
}

async function expectTitleSize(page: Page, size: string) {
    const title = filmHeading(page, film);
    await expect(title).toBeVisible();
    expect
        .soft(
            await title.evaluate(
                (element) => getComputedStyle(element).fontSize,
            ),
            "Title size",
        )
        .toBe(size);
}

async function openFilm(page: Page) {
    if (!film.backdrop_path) throw new Error("The film must have a still");
    await page.goto(`/movie/${film.tmdb_id}`, {
        waitUntil: "domcontentloaded",
    });
    await expect(filmHeading(page, film)).toBeVisible();
    return {
        // as the window changes, the old copy stays under the new one until the browser has it
        still: filmStill(page, film.backdrop_path).last(),
        poster: page.getByRole("img", {
            name: `Poster for ${film.title}`,
            exact: true,
        }),
        back: page.getByRole("link", { name: "Back to Results", exact: true }),
        banner: page.getByRole("banner"),
    };
}

/**
 * the focused back link draws a halo in the page's colour under its ring, so the ring never rests on the still and
 * stands out as it does on the page
 */
async function expectBackLinkFocusHalo(back: Locator) {
    await back.focus();
    await expect(back).toHaveCSS("outline-style", "solid");
    // the ring and its halo transition in, so read them once they settle
    await expect
        .poll(
            () =>
                back.evaluate((element) => {
                    const style = getComputedStyle(element);
                    // colours painted one over another on one pixel, so any two spellings of a colour compare equal
                    // and a see-through colour shows what it lets through
                    const paint = new OffscreenCanvas(1, 1).getContext("2d");
                    if (!paint) throw new Error("The browser must paint");
                    const pixel = (...colours: string[]) => {
                        paint.clearRect(0, 0, 1, 1);
                        for (const colour of colours) {
                            paint.fillStyle = colour;
                            paint.fillRect(0, 0, 1, 1);
                        }
                        const [r = 0, g = 0, b = 0, a = 0] = Array.from(
                            paint.getImageData(0, 0, 1, 1).data,
                        );
                        return { r, g, b, a };
                    };
                    const luminance = ({
                        r,
                        g,
                        b,
                    }: {
                        r: number;
                        g: number;
                        b: number;
                    }) => {
                        const linear = (value: number) => {
                            const channel = value / 255;
                            return channel <= 0.04045
                                ? channel / 12.92
                                : ((channel + 0.055) / 1.055) ** 2.4;
                        };
                        return (
                            0.2126 * linear(r) +
                            0.7152 * linear(g) +
                            0.0722 * linear(b)
                        );
                    };
                    const page = style
                        .getPropertyValue("--chakra-colors-background")
                        .trim();
                    if (!page) throw new Error("The page must have a colour");
                    const reach =
                        parseFloat(style.outlineWidth) +
                        parseFloat(style.outlineOffset);
                    const shadow =
                        /(rgba?\([^)]+\)) 0px 0px 0px ([\d.]+)px/.exec(
                            style.boxShadow,
                        );
                    if (!shadow?.[1])
                        return {
                            opaque: false,
                            clearsTheRing: false,
                            thePageColour: false,
                            ringStandsOut: false,
                        };
                    const halo = pixel(shadow[1]);
                    // the ring as it shows over its halo
                    const ring = pixel(shadow[1], style.outlineColor);
                    const [lighter, darker] = [
                        luminance(halo),
                        luminance(ring),
                    ].sort((one, other) => other - one);
                    return {
                        opaque: halo.a === 255,
                        clearsTheRing:
                            reach > 0 && parseFloat(shadow[2] ?? "0") >= reach,
                        thePageColour:
                            JSON.stringify(halo) ===
                            JSON.stringify(pixel(page)),
                        ringStandsOut:
                            ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05) >=
                            3,
                    };
                }),
            {
                message:
                    "A halo of the page's colour reaches past the focused ring, which stands out on it",
            },
        )
        .toEqual({
            opaque: true,
            clearsTheRing: true,
            thePageColour: true,
            ringStandsOut: true,
        });
    await back.blur();
}

async function chooseSuggestedFilm(
    page: Page,
    movie: Pick<typeof film, "tmdb_id" | "title">,
    query: string,
) {
    const banner = page.getByRole("banner");
    await banner
        .getByRole("combobox", { name: "Search films", exact: true })
        .fill(query);
    await banner
        .getByRole("listbox", { name: "Suggestions", exact: true })
        .getByRole("option", { name: new RegExp(`^${movie.title} \\(`) })
        .click();
    await expect(page).toHaveURL(
        `/movie/${movie.tmdb_id}?from=search&query=${encodeURIComponent(query)}`,
    );
    await expect(filmHeading(page, movie)).toBeVisible();
    await waitForFilmReady(page);
}

test.describe("film navigation", () => {
    test.skip(target.name !== "local", "Uses the local film catalogue");
    test.use({ viewport: { width: 1280, height: 800 } });

    test("resets scroll for another film and keeps it for the same film", async ({
        page,
    }) => {
        await serveFilmImages(page);
        // the browse card is below the first row and also appears in suggestions
        const earlierFilm = fullMovieDetail(8);
        const scrollY = () => page.evaluate(() => window.scrollY);
        await page.goto("/browse");
        await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
        const card = page
            .getByRole("link", { name: earlierFilm.title, exact: true })
            .first();
        await page.evaluate(() => window.scrollTo(0, 240));
        await expect(card).toBeInViewport({ ratio: 1 });
        expect(
            await scrollY(),
            "Browse is scrolled before opening the film",
        ).toBeGreaterThan(0);
        await card.click();
        await expect(filmHeading(page, earlierFilm)).toBeVisible();
        await waitForFilmReady(page);
        expect(await scrollY(), "The film opens at the top from browse").toBe(
            0,
        );

        await chooseSuggestedFilm(page, film, "movie");
        const people = ["Cast", "Crew"].map((name) => {
            const row = page.getByRole("region", { name, exact: true });
            const list = row.getByRole("list");
            return {
                name,
                next: row.getByRole("button", {
                    name: `Next ${name.toLowerCase()}`,
                    exact: true,
                }),
                scrollLeft: () =>
                    list.evaluate((element) => element.scrollLeft),
            };
        });
        for (const { next } of people) await next.click();
        await page.evaluate(() => window.scrollTo(0, 160));
        for (const { name, scrollLeft } of people) {
            await expect
                .poll(scrollLeft, {
                    message: `${name} is scrolled before changing films`,
                })
                .toBeGreaterThan(0);
        }
        expect(
            await scrollY(),
            "The film is scrolled before changing films",
        ).toBeGreaterThan(0);

        // return to the film loaded from browse while its detail is still cached
        await chooseSuggestedFilm(page, earlierFilm, "movie");
        expect(await scrollY(), "The cached film opens at the top").toBe(0);
        for (const { name, scrollLeft } of people) {
            expect(await scrollLeft(), `${name} returns to its start`).toBe(0);
        }

        await page.evaluate(() => window.scrollTo(0, 160));
        const before = await scrollY();
        expect(
            before,
            "The film is scrolled before choosing it again",
        ).toBeGreaterThan(0);
        const address = page.url();
        await chooseSuggestedFilm(page, earlierFilm, "movie 8");
        expect(page.url()).not.toBe(address);
        expect(
            Math.abs((await scrollY()) - before),
            "Choosing the same film keeps the page position",
        ).toBeLessThanOrEqual(1);
    });
});

function bounds(locator: Locator) {
    return locator.evaluate((element) => {
        const { left, right, top, bottom, width, height } =
            element.getBoundingClientRect();
        return { left, right, top, bottom, width, height };
    });
}

function moreOnTmdbLink(page: Page) {
    return page.getByRole("link", {
        name: "More on TMDB, opens TMDB in a new tab",
        exact: true,
    });
}

/** the facts list's box, from its first term to its last definition */
async function factsBounds(page: Page) {
    const parts = await Promise.all(
        [
            ...(await page.getByRole("term").all()),
            ...(await page.getByRole("definition").all()),
        ].map(bounds),
    );
    const top = Math.min(...parts.map((part) => part.top));
    const bottom = Math.max(...parts.map((part) => part.bottom));
    const left = Math.min(...parts.map((part) => part.left));
    const right = Math.max(...parts.map((part) => part.right));
    return {
        top,
        bottom,
        left,
        right,
        width: right - left,
        height: bottom - top,
    };
}

function castRow(page: Page) {
    return page.getByRole("region", { name: "Cast", exact: true });
}

function fullCastLink(page: Page) {
    return castRow(page).getByRole("link", {
        name: "Full cast and crew, opens TMDB in a new tab",
        exact: true,
    });
}

const directorNames = [
    "Maximiliano Fernández de la Fuente Villalobos",
    "Apichatpong Weerasethakul",
];
const writerNames = [
    "Gabriela Fernández Villalobos",
    "Cristóbal Santiago de la Cruz",
];
const starNames = ["Imani Cole", "Diego Vega", "Lin Zhou"];
const mergedLabel = "Written and directed by";

function creditsBand(page: Page) {
    return page.getByRole("region", { name: "Film credits", exact: true });
}

function creditLine(scope: Page | Locator, label: string) {
    return scope
        .getByRole("paragraph")
        .filter({ hasText: new RegExp(`^${label} `) });
}

function creditPerson(line: Locator, name: string) {
    return line.getByRole("link", { name, exact: true });
}

async function expectCreditLine(
    page: Page,
    scope: Page | Locator,
    label: string,
    names: string[],
    count?: number,
    wraps = false,
    { cast, crew }: Pick<typeof film, "cast" | "crew"> = film,
) {
    const line = creditLine(scope, label);
    await expect(line).toHaveText(
        `${label} ${names.join(", ")}${count === undefined ? "" : ` +${count}`}`,
    );
    await expect(line.getByRole("link")).toHaveCount(names.length);
    for (const name of names) {
        const link = creditPerson(line, name);
        const person = [...(cast ?? []), ...(crew ?? [])].find(
            (credit) => credit.name === name,
        );
        if (!person) throw new Error(`Expected ${name} in the film's credits`);
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", `/person/${person.id}`);
    }
    const counts = line.getByText(/^\s*\+\d+$/);
    if (count === undefined) {
        await expect(counts).toHaveCount(0);
    } else {
        await expect(counts).toHaveText(`+${count}`);
    }
    await expect(line).toHaveCSS("white-space", wraps ? "normal" : "nowrap");
    const [column, box, metrics] = await Promise.all([
        bounds(filmHeading(page, film)),
        bounds(line),
        line.evaluate((element) => {
            const box = element.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(element);
            const inside = [...range.getClientRects()].every(
                (rect) =>
                    rect.width === 0 ||
                    (rect.left >= box.left - 1 && rect.right <= box.right + 1),
            );
            return {
                inside,
                spill: element.scrollWidth - element.clientWidth,
                lineHeight: parseFloat(getComputedStyle(element).lineHeight),
            };
        }),
    ]);
    // a part clipped inside a wrapper would also cross the line's edges
    const parts = [
        line.getByText(label, { exact: true }),
        ...names.map((name) => creditPerson(line, name)),
        ...(count === undefined ? [] : [counts]),
    ];
    const clipped = await Promise.all(
        parts.map((part) =>
            part.evaluate((element) => {
                const style = getComputedStyle(element);
                return (
                    ["hidden", "clip"].includes(style.overflowX) &&
                    element.scrollWidth > element.clientWidth
                );
            }),
        ),
    );
    expect(box.left).toBeGreaterThanOrEqual(column.left - 1);
    expect(box.right).toBeLessThanOrEqual(column.right + 1);
    expect(metrics.spill, "The credit fits its column").toBeLessThanOrEqual(0);
    expect(metrics.inside, "Every name and count stays within the line").toBe(
        true,
    );
    expect(clipped.some(Boolean), "No name is cut off inside the credit").toBe(
        false,
    );
    if (wraps) {
        expect(box.height).toBeGreaterThan(metrics.lineHeight + 1);
    } else {
        expect(Math.abs(box.height - metrics.lineHeight)).toBeLessThanOrEqual(
            1,
        );
    }
}

async function measureMergedCredit(line: Locator, name: string) {
    const person = await creditPerson(line, name).elementHandle();
    return line.evaluate(
        (element, { label, person }) => {
            const style = getComputedStyle(element);
            const probe = document.createElement("span");
            Object.assign(probe.style, {
                position: "fixed",
                visibility: "hidden",
                whiteSpace: "nowrap",
                width: "max-content",
                font: style.font,
                letterSpacing: style.letterSpacing,
                wordSpacing: style.wordSpacing,
            });
            // clone the name to measure it at its rendered weight
            probe.append(person.cloneNode(true));
            element.append(probe);
            const name = probe.getBoundingClientRect().width;
            probe.prepend(`${label} `);
            const withLabel = probe.getBoundingClientRect().width;
            probe.append(" +1");
            const withCount = probe.getBoundingClientRect().width;
            probe.remove();
            return {
                name,
                withLabel,
                withCount,
                available: element.clientWidth,
            };
        },
        { label: mergedLabel, person },
    );
}

async function expectFilmCredits(page: Page, directors = directorNames) {
    const band = creditsBand(page);
    await expect(band).toHaveCSS("border-top-width", "1px");
    await expect(band).toHaveCSS("border-bottom-width", "1px");
    await expectCreditLine(
        page,
        page,
        "Directed by",
        directors,
        3 - directors.length,
    );
    await expectCreditLine(page, band, "Written by", writerNames, 1);
    await expectCreditLine(page, band, "Starring", starNames);
}

async function expectWholeCrewName(page: Page) {
    const name = "Valentina Rodríguez Altamirano de la Vega y Ortiz";
    const crewName = page
        .getByRole("region", { name: "Crew", exact: true })
        .getByRole("listitem")
        .getByText(name, { exact: true });
    const metrics = await crewName.evaluate((element) => {
        // the name found by its text, measured as the lines it sets
        const range = document.createRange();
        range.selectNodeContents(element);
        const { height } = range.getBoundingClientRect();
        const { left, right, top, bottom, width } =
            element.getBoundingClientRect();
        return {
            height,
            lineHeight: parseFloat(getComputedStyle(element).lineHeight),
            width,
            clientHeight: element.clientHeight,
            scrollHeight: element.scrollHeight,
            fits: [...range.getClientRects()].every(
                (rect) =>
                    rect.left >= left &&
                    rect.right <= right &&
                    rect.top >= top &&
                    rect.bottom <= bottom,
            ),
        };
    });
    expect
        .soft(metrics.height, `${name} wraps at ${metrics.width}px`)
        .toBeGreaterThan(2 * metrics.lineHeight);
    expect
        .soft(metrics.scrollHeight, `${name} is not clipped`)
        .toBe(metrics.clientHeight);
    expect
        .soft(
            metrics.fits,
            `Every line of ${name} fits inside the name element`,
        )
        .toBe(true);
}

function peopleList(page: Page, name: string) {
    return page
        .getByRole("region", { name, exact: true })
        .getByRole("list", { name, exact: true });
}

function rowOffset(list: Locator) {
    return list.evaluate((element) => element.scrollLeft);
}

async function expectWholePersonRing(list: Locator, person: Locator) {
    await expect(person).toHaveCSS("outline-style", "solid");
    await expect(person).toHaveCSS("outline-width", "2px");
    await expect(person).toHaveCSS("outline-offset", "2px");
    await expect(person).toHaveCSS(
        "outline-color",
        await color(person, "ring"),
    );
    const name = await person.getAttribute("href");
    await expect
        .poll(
            async () => {
                const [port, ring] = await Promise.all([
                    bounds(list),
                    withRing(person),
                ]);
                return Math.max(
                    0,
                    port.left - ring.left,
                    ring.right - port.right,
                    port.top - ring.top,
                    ring.bottom - port.bottom,
                );
            },
            { message: `The whole focus ring for ${name} fits inside the row` },
        )
        .toBeLessThanOrEqual(0.5);
}

async function expectCastSnaps(page: Page) {
    const list = castRow(page).getByRole("list");
    const cards = list.getByRole("listitem");
    const stride =
        (await bounds(cards.nth(1))).left - (await bounds(cards.first())).left;
    await list.evaluate((element, stride) => {
        element.scrollLeft = stride;
    }, stride);
    await expect
        .poll(() =>
            list.evaluate(
                (element, stride) => Math.abs(element.scrollLeft - stride),
                stride,
            ),
        )
        .toBeLessThanOrEqual(1);

    const settled = await list.evaluate(
        (element, stride) =>
            new Promise<number>((resolve) => {
                element.addEventListener(
                    "scrollend",
                    () => resolve(element.scrollLeft),
                    { once: true },
                );
                element.scrollLeft = stride / 3;
            }),
        stride,
    );
    expect
        .soft(
            Math.abs(settled - Math.round(settled / stride) * stride),
            `Cast settled at ${settled}px with a ${stride}px stride`,
        )
        .toBeLessThanOrEqual(1);
}

function filmBarButtons(bar: Locator) {
    return {
        Watched: bar.getByRole("button", { name: "Watched", exact: true }),
        Like: bar.getByRole("button", { name: "Like", exact: true }),
        Watchlist: bar.getByRole("button", { name: "Watchlist", exact: true }),
        "Review or log": bar.getByRole("button", {
            name: "Review or log",
            exact: true,
        }),
    };
}

/** what the icon of a film marked watched draws */
const filledEye = renderToStaticMarkup(
    createElement(markIcons.watched.on),
).replace(/^<svg[^>]*>|<\/svg>$/g, "");

/** the circle behind a found mark's icon */
function markCircle(mark: Locator) {
    return ancestor(iconOf(mark));
}

/** wait out the pop-up's opening animation, so its box is measured where it comes to rest */
async function settle(popUp: Locator) {
    await expect(popUp).toBeVisible();
    await popUp.evaluate((element) =>
        Promise.allSettled(
            element
                .getAnimations({ subtree: true })
                .filter(
                    (animation) =>
                        animation.effect?.getComputedTiming().iterations !==
                        Infinity,
                )
                .map((animation) => animation.finished),
        ),
    );
}

/**
 * the open controls' four tiles: one row of one width that fills the pop-up's row, Log drawn as the marks are, and the
 * film's year muted beside its title
 */
async function expectPopUpTiles(popUp: Locator, form: "sheet" | "menu") {
    const tiles = filmBarButtons(popUp);
    const tileBoxes = await Promise.all(Object.values(tiles).map(bounds));
    const tileTops = tileBoxes.map(({ top }) => top);
    expect
        .soft(
            Math.max(...tileTops) - Math.min(...tileTops),
            `The ${form}'s four tiles share a row`,
        )
        .toBeLessThanOrEqual(1);
    const tileWidths = tileBoxes.map(({ width }) => width);
    expect
        .soft(
            Math.max(...tileWidths) - Math.min(...tileWidths),
            `The ${form}'s four tiles share one width`,
        )
        .toBeLessThanOrEqual(1);
    const title = popUp.getByText(film.title, { exact: true });
    const heading = await bounds(
        popUp.getByText(`${film.title} 1981`, { exact: true }),
    );
    expect
        .soft(
            Math.abs(
                Math.max(...tileBoxes.map(({ right }) => right)) -
                    Math.min(...tileBoxes.map(({ left }) => left)) -
                    heading.width,
            ),
            `The four tiles fill the ${form}'s row`,
        )
        .toBeLessThanOrEqual(1);
    for (const mark of [tiles.Like, tiles["Review or log"]])
        await expect
            .soft(
                markCircle(mark),
                `Log is drawn as the ${form}'s marks that are off are`,
            )
            .toHaveCSS("background-color", await color(mark, "foreground/6"));
    await expect
        .soft(
            popUp.getByText("1981", { exact: true }),
            `The ${form}'s year is muted`,
        )
        .not.toHaveCSS("color", await color(title, "foreground"));
    return { tiles, tileBoxes };
}

async function expectTouchTargets(controls: Record<string, Locator>) {
    for (const [name, control] of Object.entries(controls)) {
        const { width, height } = await bounds(control);
        expect.soft(width, `${name} touch width`).toBeGreaterThanOrEqual(48);
        expect.soft(height, `${name} touch height`).toBeGreaterThanOrEqual(48);
    }
}

/** both people rows' arrows, next and then previous, are touch targets */
async function expectArrowTargets(page: Page) {
    const arrow = (name: string) =>
        page.getByRole("button", { name, exact: true });
    await expectTouchTargets({
        "Next cast": arrow("Next cast"),
        "Next crew": arrow("Next crew"),
    });
    for (const label of ["cast", "crew"]) await arrow(`Next ${label}`).click();
    await expectTouchTargets({
        "Previous cast": arrow("Previous cast"),
        "Previous crew": arrow("Previous crew"),
    });
}

async function waitForArtwork(page: Page, ...images: Locator[]) {
    await Promise.all(
        images.map((image) =>
            image.evaluate((element: HTMLImageElement) => element.decode()),
        ),
    );
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function loadHeldStill(
    page: Page,
    expectedHeight: (bodyWidth: number) => number,
) {
    const image = await serveFilmImages(page, { still: "hold" });
    const frame = await openFilm(page);
    try {
        await image.requested;
        const { height } = await bounds(frame.still);
        const bodyWidth = await page.evaluate(
            () => document.body.getBoundingClientRect().width,
        );
        const expected = expectedHeight(bodyWidth);
        expect
            .soft(
                Math.abs(height - expected),
                `Held still height was ${height}px, expected ${expected}px`,
            )
            .toBeLessThanOrEqual(1);
    } finally {
        image.release();
    }
    await image.answered;
    const castPhoto = castRow(page).getByRole("presentation").first();
    await waitForArtwork(page, frame.still, frame.poster, castPhoto);
    return frame;
}

async function expectFullWidthStill(page: Page, still: Locator) {
    const { left, right, width, scrollWidth } = await page.evaluate(() => {
        const { left, right, width } = document.body.getBoundingClientRect();
        return {
            left,
            right,
            width,
            scrollWidth: document.documentElement.scrollWidth,
        };
    });
    const box = await bounds(still);
    expect
        .soft(
            { left: box.left, right: box.right },
            "Still edges match the body's edges",
        )
        .toEqual({ left, right });
    expect
        .soft(scrollWidth, "The page fits its body")
        .toBeLessThanOrEqual(width);
}

async function expectWordmarkAlignment(
    { banner, back, poster }: Awaited<ReturnType<typeof openFilm>>,
    viewportWidth: number,
) {
    const wordmark = banner.getByRole("link", {
        name: "CineXplorer",
        exact: true,
    });
    const { left } = await bounds(wordmark);
    expect
        .soft(
            (await bounds(back)).left,
            `Back link aligns with the wordmark at ${viewportWidth}px`,
        )
        .toBe(left);
    expect
        .soft(
            (await bounds(poster)).left,
            `Poster aligns with the wordmark at ${viewportWidth}px`,
        )
        .toBe(left);
}

test.describe("rows of people", () => {
    test.skip(target.name !== "local", "Uses the local film catalogue");

    for (const width of [1280, 820])
        test(`the arrows lie beside the faces at ${width}px`, async ({
            page,
        }) => {
            await page.emulateMedia({ reducedMotion: "reduce" });
            await page.setViewportSize({ width, height: 900 });
            await serveFilmImages(page);
            await openFilm(page);
            for (const name of ["Cast", "Crew"])
                await expectArrowsBesidePortraits(page, name);
            await expectWholeCredits(page);
        });

    test("a row with room for everyone starts at the page's edge", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
            route.fulfill({ json: { ...film, crew: film.crew?.slice(0, 3) } }),
        );
        await openFilm(page);
        const row = page.getByRole("region", { name: "Crew", exact: true });
        await expect(row.getByRole("button")).toHaveCount(0);
        const list = row.getByRole("list");
        await expect(list.getByRole("listitem")).toHaveCount(3);
        const [region, people] = [await bounds(row), await bounds(list)];
        expect(Math.abs(people.left - region.left)).toBeLessThanOrEqual(1);
        expect(Math.abs(people.right - region.right)).toBeLessThanOrEqual(1);
    });

    test("a phone breaks a long job with a hyphen", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await serveFilmImages(page);
        await openFilm(page);
        const job = page
            .getByRole("region", { name: "Crew", exact: true })
            .getByRole("listitem")
            .filter({ hasText: "Ari Chen" })
            .getByRole("paragraph", { includeHidden: true });
        expect(await shownLines(job)).toEqual(["Cinematog-", "raphy"]);
        await expectWholeCredits(page);
        await expectThreePeopleAndPart(page);
    });

    test("a character's long name is cut at two lines", async ({ page }) => {
        const character = "Captain Alexandria Montgomery of the Northern Reach";
        await page.setViewportSize({ width: 390, height: 844 });
        await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
            route.fulfill({
                json: {
                    ...film,
                    cast: film.cast?.map((person, index) =>
                        index ? person : { ...person, character },
                    ),
                },
            }),
        );
        await openFilm(page);
        const name = page.getByText(character, { exact: true });
        await expect(name).toBeVisible();
        const { lines, cut } = await name.evaluate((element) => ({
            lines:
                element.clientHeight /
                parseFloat(getComputedStyle(element).lineHeight),
            cut: element.scrollHeight - element.clientHeight,
        }));
        expect(lines).toBeCloseTo(2, 1);
        expect(cut, "the rest is cut").toBeGreaterThan(0);
    });
});

test.describe("film artwork", () => {
    test.skip(target.name !== "local", "Uses the local film catalogue");

    for (const { scale, size } of [
        { scale: 1.5, size: "w342" },
        { scale: 2, size: "w500" },
    ]) {
        test.describe(`at ${scale}x`, () => {
            test.use({ deviceScaleFactor: scale });

            test(`the poster loads ${size}`, async ({ page }) => {
                await serveFilmImages(page);
                const { poster } = await openFilm(page);
                await waitForArtwork(page, poster);
                expect(
                    await poster.evaluate(
                        (element: HTMLImageElement) => element.currentSrc,
                    ),
                ).toBe(`https://image.tmdb.org/t/p/${size}${film.poster_path}`);
            });
        });
    }

    test("focus moved by narrowing the window stays in view", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 680 });
        await openFilm(page);
        const watched = page
            .getByRole("region", { name: "Your film" })
            .getByRole("button", { name: "Watched", exact: true });
        await watched.focus();
        await expect(watched).toBeFocused();

        await page.setViewportSize({ width: 390, height: 680 });
        const button = page.getByRole("button", {
            name: "Mark, rate or log",
            exact: true,
        });
        await expect(button).toBeFocused();
        // the page settles over a few frames after narrowing, so the button must hold still in view
        await expectSettledBelowTheBar(
            page,
            button,
            680,
            "The focused controls button settles in view",
        );
    });

    test("focus moved by widening a scrolled page rests below the bar", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 680 });
        await openFilm(page);
        const button = page.getByRole("button", {
            name: "Mark, rate or log",
            exact: true,
        });
        // scroll the page until the button sits just under the bar
        const start = await page.evaluate(() => window.scrollY);
        await page.mouse.move(200, 400);
        await page.mouse.wheel(0, (await bounds(button)).top - 115);
        await expect
            .poll(() => page.evaluate(() => window.scrollY))
            .not.toBe(start);
        await button.focus();

        await page.setViewportSize({ width: 1280, height: 680 });
        const watched = page
            .getByRole("region", { name: "Your film" })
            .getByRole("button", { name: "Watched", exact: true });
        await expect(watched).toBeFocused();
        await expectSettledBelowTheBar(
            page,
            watched,
            680,
            "The focused Watched settles below the bar",
        );
    });

    test("focus returned by Escape from a menu scrolled under the bar rests below it", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 800, height: 680 });
        await openFilm(page);
        const button = page.getByRole("button", {
            name: "Mark, rate or log",
            exact: true,
        });
        const start = await page.evaluate(() => window.scrollY);
        await page.mouse.move(20, 400);
        await page.mouse.wheel(0, (await bounds(button)).top - 150);
        await expect
            .poll(() => page.evaluate(() => window.scrollY))
            .not.toBe(start);
        await button.click();
        const menu = page.getByRole("dialog", { name: "Your film" });
        await expect(menu).toBeVisible();
        await menu.evaluate((element) =>
            Promise.all(
                element.getAnimations().map(({ finished }) => finished),
            ),
        );
        // scroll the open menu's button up behind the bar
        await page.mouse.move(20, 400);
        await page.mouse.wheel(0, 140);
        await expect
            .poll(async () => {
                const [box, bar] = await Promise.all([
                    bounds(button),
                    bounds(page.getByRole("banner")),
                ]);
                return box.bottom <= bar.bottom;
            })
            .toBe(true);

        await page.keyboard.press("Escape");
        await expect(button).toBeFocused();
        await expectSettledBelowTheBar(
            page,
            button,
            680,
            "The focused controls button settles below the bar",
        );
    });

    test("focus on More on TMDB settles below the bar as a phone turns on its side", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await serveFilmImages(page);
        await openFilm(page);
        const link = moreOnTmdbLink(page);
        await link.focus();
        await expect(link).toBeFocused();

        await page.setViewportSize({ width: 844, height: 390 });
        await expect(link).toBeFocused();
        await expectSettledBelowTheBar(
            page,
            link,
            390,
            "The focused More on TMDB settles below the bar",
        );
    });

    test("Enter on Read more leaves the focused Show less in view", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 720 });
        await serveFilmImages(page);
        const { still, poster } = await openFilm(page);
        await waitForArtwork(page, still, poster);
        const more = page.getByRole("button", { name: "Read more" });
        await tabTo(page, more);
        await expectInRoom(page, more, "Tab brings Read more into view");

        await page.keyboard.press("Enter");
        const less = page.getByRole("button", { name: "Show less" });
        await expect(less).toBeFocused();
        await expect(less).toHaveCSS("outline-style", "solid");
        await expectSettledBelowTheBar(
            page,
            less,
            720,
            "The focused Show less settles in view, its ring and all",
        );
    });

    for (const end of [true, false]) {
        const cause = end ? "at its end" : "on narrowing to 390px";
        test(`a row's arrow hands focus to the first whole person ${cause}`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: 1280, height: 680 });
            await serveFilmImages(page);
            await openFilm(page);
            const crew = page.getByRole("region", {
                name: "Crew",
                exact: true,
            });
            const next = crew.getByRole("button", { name: "Next crew" });
            const list = peopleList(page, "Crew");
            await tabTo(page, next);

            const targetOffset = end
                ? await list.evaluate(
                      (row) => row.scrollWidth - row.clientWidth,
                  )
                : await rowOffset(list);
            if (end) {
                await page.keyboard.press("Enter");
            } else {
                await page.setViewportSize({ width: 390, height: 680 });
            }
            await expect(next).toHaveCount(0);
            await expect
                .poll(async () =>
                    Math.abs((await rowOffset(list)) - targetOffset),
                )
                .toBeLessThanOrEqual(1);

            const port = await bounds(list);
            const first = await list.getByRole("listitem").evaluateAll(
                (items, { left, right }) =>
                    items.findIndex((item) => {
                        const box = item.getBoundingClientRect();
                        return (
                            box.left >= left - 0.5 && box.right <= right + 0.5
                        );
                    }),
                port,
            );
            expect(first).toBeGreaterThanOrEqual(0);
            const person = list
                .getByRole("listitem")
                .nth(first)
                .getByRole("link");
            await expect(person).toBeFocused();
            await expectSettledBelowTheBar(
                page,
                person,
                680,
                "The focused person settles in view",
            );
            await expectWholePersonRing(list, person);
            expect(
                Math.abs((await rowOffset(list)) - targetOffset),
            ).toBeLessThanOrEqual(1);
        });
    }

    test("each cast and crew member is one Tab stop with a whole ring", async ({
        page,
    }) => {
        await serveFilmImages(page);
        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 800 });
            await openFilm(page);
            for (const [name, people] of [
                ["Cast", film.cast ?? []],
                ["Crew", film.crew ?? []],
            ] as const) {
                const list = peopleList(page, name);
                const items = list.getByRole("listitem");
                await expect(items).toHaveCount(people.length);
                await expect(list.getByRole("link")).toHaveCount(people.length);
                let revealed = false;
                for (const [index, person] of people.entries()) {
                    const link = items
                        .nth(index)
                        .getByRole("link", { name: person.name, exact: true });
                    await expect(link).toHaveAttribute(
                        "href",
                        `/person/${person.id}`,
                    );
                    const [port, card] = await Promise.all([
                        bounds(list),
                        bounds(link),
                    ]);
                    const wasClipped = card.right > port.right;
                    const before = await rowOffset(list);
                    if (index === 0) {
                        await tabTo(page, link);
                    } else {
                        await page.keyboard.press("Tab");
                    }
                    await expect(link).toBeFocused();
                    await expectWholePersonRing(list, link);
                    if (wasClipped) {
                        expect(await rowOffset(list)).toBeGreaterThan(before);
                        revealed = true;
                    }
                }
                expect(revealed).toBe(true);
                await page.keyboard.press("Tab");
                expect(
                    await list.evaluate((element) =>
                        element.contains(document.activeElement),
                    ),
                ).toBe(false);
            }
        }
    });

    for (const name of ["Cast", "Crew"]) {
        test(`a press on a ${name} member at the row's edge opens that person`, async ({
            page,
        }) => {
            await serveFilmImages(page);
            await page.setViewportSize({ width: 390, height: 800 });
            await openFilm(page);
            const list = peopleList(page, name);
            await centerInWindow(list);
            const links = list.getByRole("link");
            const port = await bounds(list);
            let index = 0;
            while ((await bounds(links.nth(index))).right <= port.right)
                index++;
            const edge = links.nth(index);
            const card = await bounds(edge);
            expect(card.left).toBeLessThan(port.right - 10);
            const address = await edge.getAttribute("href");
            const before = await rowOffset(list);

            await page.mouse.move((card.left + port.right) / 2, card.top + 40);
            await page.mouse.down();
            await expect(edge).toBeFocused();
            await page.waitForTimeout(500);
            expect(await rowOffset(list)).toBe(before);
            await page.mouse.up();
            await expect(page).toHaveURL(new RegExp(`${address}$`));
        });

        test(`a quick second click on a ${name} arrow that has just gone leaves the page as it is`, async ({
            page,
        }) => {
            await serveFilmImages(page);
            await page.setViewportSize({ width: 1280, height: 800 });
            await page.emulateMedia({ reducedMotion: "reduce" });
            await openFilm(page);
            await expectSecondClickIgnored(
                page,
                page.getByRole("region", { name, exact: true }),
                name.toLowerCase(),
            );
        });
    }

    test("a person who has focus stays in the row's view as the window narrows", async ({
        page,
    }) => {
        await serveFilmImages(page);
        await page.setViewportSize({ width: 1280, height: 800 });
        await openFilm(page);
        for (const name of ["Cast", "Crew"] as const) {
            await page.setViewportSize({ width: 1280, height: 800 });
            const list = peopleList(page, name);
            const link = list.getByRole("link").nth(6);
            await link.focus();
            expect(await rowOffset(list)).toBe(0);
            await page.setViewportSize({ width: 390, height: 800 });
            await expect
                .poll(async () => {
                    const [port, card] = await Promise.all([
                        bounds(list),
                        bounds(link),
                    ]);
                    return (
                        card.left >= port.left - 0.5 &&
                        card.right <= port.right + 0.5
                    );
                })
                .toBe(true);
            await expect(link).toBeFocused();
        }
    });

    test("desktop reserves and grows the still behind the poster", async ({
        page,
    }, info) => {
        await page.emulateMedia({ colorScheme: "dark" });
        const frame = await loadHeldStill(page, () => 300);
        await expectFullWidthStill(page, frame.still);
        await expectFilmCredits(page);
        await expectTitleSize(page, "36px");
        await expect(
            page.getByRole("button", { name: "Read more" }),
        ).toHaveCount(0);
        await expect(
            frame.back.getByText("Results", { exact: true }),
            "The desktop back link shows the place it returns to",
        ).toBeVisible();
        await expectBackLinkFocusHalo(frame.back);
        const still = await bounds(frame.still);
        const poster = await bounds(frame.poster);
        expect.soft(still.height, "Still height at 1280px").toBe(300);
        expect.soft(poster.width, "Desktop poster width").toBe(220);
        expect
            .soft(still.bottom - poster.top, "Desktop poster overlap")
            .toBe(132);
        expect
            .soft(
                (await bounds(moreOnTmdbLink(page))).height,
                "Desktop TMDB link height",
            )
            .toBeGreaterThanOrEqual(24);
        const panel = page.getByRole("region", { name: "Your film" });
        const [controls, overview, facts, tagline] = await Promise.all([
            bounds(panel),
            bounds(page.getByText(film.overview ?? "", { exact: true })),
            factsBounds(page),
            bounds(page.getByText(film.tagline ?? "", { exact: true })),
        ]);
        expect
            .soft(controls.top, "The panel sits below the poster")
            .toBeGreaterThan(poster.bottom);
        expect
            .soft(controls.left, "The panel aligns with the poster")
            .toBe(poster.left);
        expect
            .soft(overview.left, "The overview sits to the right of the poster")
            .toBeGreaterThan(poster.right);
        expect
            .soft(facts.left, "The facts sit to the right of the overview")
            .toBeGreaterThan(overview.right);
        expect
            .soft(
                Math.abs(facts.top - tagline.top),
                "The facts align with the tagline",
            )
            .toBeLessThanOrEqual(1);
        const [credit, title] = await Promise.all([
            bounds(creditLine(page, "Directed by")),
            bounds(filmHeading(page, film)),
        ]);
        expect
            .soft(credit.top, "The desktop credit line starts under the title")
            .toBeGreaterThan(title.bottom);
        expect
            .soft(credit.bottom, "The desktop credit line ends above the year")
            .toBeLessThan(
                (await bounds(page.getByText("1981", { exact: true }))).top,
            );
        const { "Review or log": log, ...marks } = filmBarButtons(panel);
        const logBox = await bounds(log);
        expect.soft(logBox.height, "Review or log mouse height").toBe(40);
        const markBoxes = await Promise.all(Object.values(marks).map(bounds));
        const markTops = markBoxes.map(({ top }) => top);
        expect
            .soft(
                Math.max(...markTops) - Math.min(...markTops),
                "The three marks share a row",
            )
            .toBeLessThanOrEqual(1);
        const markWidths = markBoxes.map(({ width }) => width);
        expect
            .soft(
                Math.max(...markWidths) - Math.min(...markWidths),
                "The three marks share one width",
            )
            .toBeLessThanOrEqual(1);
        expect
            .soft(
                Math.abs(
                    Math.max(...markBoxes.map(({ right }) => right)) -
                        Math.min(...markBoxes.map(({ left }) => left)) -
                        logBox.width,
                ),
                "The three marks fill the panel's row",
            )
            .toBeLessThanOrEqual(1);
        for (const [name, mark] of Object.entries(marks)) {
            // how far the icon sits inside the mark's top, and its name inside the mark's foot
            const room = await mark.evaluate((element) => {
                const box = element.getBoundingClientRect();
                // the mark's contents, its icon over its name, as the boxes they draw
                const range = document.createRange();
                range.selectNodeContents(element);
                const drawn = [...range.getClientRects()].filter(
                    ({ width, height }) => width > 0 && height > 0,
                );
                const highest = drawn.reduce<DOMRect | undefined>(
                    (found, rect) =>
                        !found || rect.top < found.top ? rect : found,
                    undefined,
                );
                const lowest = drawn.reduce<DOMRect | undefined>(
                    (found, rect) =>
                        !found || rect.bottom > found.bottom ? rect : found,
                    undefined,
                );
                if (!highest || !lowest)
                    return { iconOverName: false, above: -1, below: -1 };
                return {
                    // the icon is the square box drawn wholly above the name's
                    iconOverName:
                        highest !== lowest &&
                        highest.height >= 16 &&
                        Math.abs(highest.width - highest.height) <= 1 &&
                        highest.bottom <= lowest.top,
                    above: highest.top - box.top,
                    below: box.bottom - lowest.bottom,
                };
            });
            expect
                .soft(room.iconOverName, `${name}'s icon sits over its name`)
                .toBe(true);
            expect
                .soft(room.above, `${name}'s icon sits inside its top`)
                .toBeGreaterThanOrEqual(4);
            expect
                .soft(room.below, `${name}'s name sits inside its foot`)
                .toBeGreaterThanOrEqual(4);
        }
        expect
            .soft(
                (await bounds(fullCastLink(page))).height,
                "Desktop Full cast and crew link height",
            )
            .toBeGreaterThanOrEqual(24);
        await expectWholeCrewName(page);
        await expectWordmarkAlignment(frame, 1280);
        await scanPage(page, info);
        await page
            .getByRole("button", { name: "Toggle color mode", exact: true })
            .click();
        await expect
            .poll(() => page.evaluate(() => localStorage.getItem("theme")))
            .toBe("light");
        // the toggle took a mouse press; a key press shows focus rings again, as it does for a keyboard visitor
        await page.keyboard.press("Tab");
        await expectBackLinkFocusHalo(frame.back);
        await scanPage(page, info);

        for (const [width, height] of [
            [1600, 375],
            [2560, 440],
        ]) {
            await page.setViewportSize({ width, height: 800 });
            await waitForArtwork(page, frame.still, frame.poster);
            expect
                .soft(
                    (await bounds(frame.still)).height,
                    `Still height at ${width}px`,
                )
                .toBe(height);
            if (width === 1600) await expectWordmarkAlignment(frame, width);
        }
    });

    test("desktop starts with the back link after a still fails", async ({
        page,
    }) => {
        const image = await serveFilmImages(page, { still: "fail" });
        const { banner, back, still, poster } = await openFilm(page);
        await image.answered;
        await expect(still).toHaveCount(0);
        await waitForArtwork(page, poster);

        const backBox = await bounds(back);
        expect
            .soft(
                backBox.top - (await bounds(banner)).bottom,
                "Only the page's top padding separates the top bar and back link",
            )
            .toBe(16);
        expect
            .soft(
                (await bounds(poster)).top,
                "The poster starts below the back link",
            )
            .toBeGreaterThanOrEqual(backBox.bottom);
    });

    test.describe("phone", () => {
        test.use({
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
        });

        test("the controls button ends clear of the bottom bar on the first screen", async ({
            page,
        }) => {
            // one director, so the button ends where it does on a film with a short credit line
            const crew = film.crew ?? [];
            const director = crew.find(({ job }) => job === "Director");
            const shortCredit = {
                ...film,
                crew: crew.filter(
                    (person) =>
                        person.job !== "Director" || person === director,
                ),
            };
            await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
                route.fulfill({ json: shortCredit }),
            );
            await serveFilmImages(page);
            const { still, poster } = await openFilm(page);
            await waitForArtwork(page, still, poster);
            await page.evaluate(() =>
                document.fonts.ready.then(() => undefined),
            );
            const button = page.getByRole("button", {
                name: "Mark, rate or log",
                exact: true,
            });
            const [box, scrollY] = await Promise.all([
                bounds(button),
                page.evaluate(() => window.scrollY),
            ]);
            // the window's height less the open bar's 72px and room for the button's focus ring
            expect(box.bottom + scrollY).toBeLessThanOrEqual(764);
        });

        test("shows a cropped still behind the back link and poster on phone and tablet", async ({
            page,
        }, info) => {
            const { still, poster, back } = await loadHeldStill(
                page,
                () => 180,
            );
            await expectFullWidthStill(page, still);
            await expectBackLinkFocusHalo(back);
            await expectTitleSize(page, "24px");
            await expectThreePeopleAndPart(page);
            await expectWholeCrewName(page);
            await expectCastSnaps(page);
            const artwork = await still.evaluate(
                (element: HTMLImageElement) => ({
                    fit: getComputedStyle(element).objectFit,
                    source: element.currentSrc,
                }),
            );
            expect
                .soft(artwork.fit, "Phone still covers the band")
                .toBe("cover");
            expect
                .soft(artwork.source, "Phone still uses w1280")
                .toBe(`https://image.tmdb.org/t/p/w1280${film.backdrop_path}`);

            const stillBox = await bounds(still);
            const posterBox = await bounds(poster);
            const backBox = await bounds(back);
            expect.soft(stillBox.height, "Phone still height").toBe(180);
            expect.soft(posterBox.width, "Phone poster width").toBe(124);
            expect
                .soft(stillBox.bottom - posterBox.top, "Phone poster overlap")
                .toBe(48);
            expect
                .soft(backBox.top, "The back link starts inside the band")
                .toBeGreaterThanOrEqual(stillBox.top);
            expect
                .soft(backBox.bottom, "The back link ends inside the band")
                .toBeLessThanOrEqual(stillBox.bottom);
            await expect(
                back.getByText("Results", { exact: true }),
                "The phone back link shows the arrow alone",
            ).toBeHidden();
            const backShape = await back.evaluate((link) => {
                const { width, height } = link.getBoundingClientRect();
                const radius = parseFloat(
                    getComputedStyle(link).borderTopLeftRadius,
                );
                return { width, height, round: radius >= height / 2 };
            });
            expect
                .soft(backShape.width, "The phone back link is as wide as tall")
                .toBe(backShape.height);
            expect
                .soft(backShape.round, "The phone back link is round")
                .toBe(true);

            // the heading spans its title block
            const titleBox = await bounds(filmHeading(page, film));
            expect
                .soft(
                    titleBox.left - posterBox.right,
                    "The gap between the phone title and poster",
                )
                .toBe(16);
            expect
                .soft(titleBox.top, "The title starts beside the poster")
                .toBeLessThan(posterBox.bottom);
            const genres = film.genres ?? [];
            const genreBoxes = await Promise.all(
                genres.map(({ name }, index) =>
                    bounds(
                        page.getByText(
                            index < genres.length - 1 ? `${name},` : name,
                            { exact: true },
                        ),
                    ),
                ),
            );
            const genreTops = genreBoxes.map(({ top }) => top);
            expect
                .soft(
                    Math.max(...genreTops),
                    "Phone genres wrap to a second line",
                )
                .toBeGreaterThan(Math.min(...genreTops));
            expect
                .soft(
                    Math.max(...genreBoxes.map(({ right }) => right)),
                    "Phone genres fit inside the title block",
                )
                .toBeLessThanOrEqual(titleBox.right);
            const directing = creditLine(page, "Directed by");
            await expect(
                creditPerson(directing, directorNames[0]),
            ).toBeVisible();
            await expect(creditsBand(page)).toHaveCount(0);
            const [creditBox, title, year] = await Promise.all([
                bounds(directing),
                bounds(filmHeading(page, film)),
                bounds(page.getByText("1981", { exact: true })),
            ]);
            expect(
                creditBox.top,
                "The credit line starts under the title",
            ).toBeGreaterThan(title.bottom);
            expect(
                creditBox.bottom,
                "The credit line ends above the year",
            ).toBeLessThan(year.top);

            const button = page.getByRole("button", {
                name: "Mark, rate or log",
                exact: true,
            });
            const overview = page.getByText(film.overview ?? "", {
                exact: true,
            });
            const readMore = page.getByRole("button", { name: "Read more" });
            const showLess = page.getByRole("button", { name: "Show less" });
            await expect(readMore).toBeVisible();
            const [buttonBox, overviewBox, readMoreBox] = await Promise.all([
                bounds(button),
                bounds(overview),
                bounds(readMore),
            ]);
            expect
                .soft(
                    Math.abs(
                        (buttonBox.left + buttonBox.right) / 2 -
                            (overviewBox.left + overviewBox.right) / 2,
                    ),
                    "The controls button is centered under the overview",
                )
                .toBeLessThanOrEqual(1);
            expect
                .soft(
                    buttonBox.top - readMoreBox.bottom,
                    "Gap below the overview",
                )
                .toBe(12);
            const [taglineBox, factsBox] = await Promise.all([
                bounds(page.getByText(film.tagline ?? "", { exact: true })),
                factsBounds(page),
            ]);
            expect
                .soft(taglineBox.bottom, "The tagline sits above the overview")
                .toBeLessThanOrEqual(overviewBox.top);
            expect
                .soft(factsBox.top, "The facts sit below the controls button")
                .toBeGreaterThanOrEqual(buttonBox.bottom);
            await expectTouchTargets({
                "Back to Results": back,
                "Read more": readMore,
                "More on TMDB": moreOnTmdbLink(page),
                "Full cast and crew": fullCastLink(page),
                "Mark, rate or log": button,
            });

            await readMore.click();
            await expect(showLess).toHaveAttribute("aria-expanded", "true");
            await expect
                .poll(
                    () =>
                        overview.evaluate(
                            (text) => text.scrollHeight - text.clientHeight,
                        ),
                    { message: "The open overview shows all its text" },
                )
                .toBe(0);

            await showLess.click();
            await expect(readMore).toBeVisible();
            await expect
                .poll(() =>
                    overview.evaluate((text) => {
                        const lineHeight = parseFloat(
                            getComputedStyle(text).lineHeight,
                        );
                        return Math.abs(
                            text.getBoundingClientRect().height -
                                4 * lineHeight,
                        );
                    }),
                )
                .toBeLessThanOrEqual(1);
            await scanPage(page, info);

            await button.click();
            const sheet = page.getByRole("dialog", { name: "Your film" });
            await settle(sheet);
            await scanPage(page, info);
            const [sheetBox, view] = await Promise.all([
                bounds(sheet),
                page.evaluate(() => ({
                    width: document.documentElement.clientWidth,
                    height: window.innerHeight,
                })),
            ]);
            expect
                .soft(
                    Math.abs(sheetBox.bottom - view.height),
                    "The sheet rests on the window's foot",
                )
                .toBeLessThanOrEqual(1);
            expect
                .soft(
                    Math.abs(sheetBox.width - view.width),
                    "The sheet is as wide as the window",
                )
                .toBeLessThanOrEqual(1);
            expect
                .soft(
                    Math.abs(sheetBox.left),
                    "The sheet starts at the window's left edge",
                )
                .toBeLessThanOrEqual(1);
            const { tiles, tileBoxes } = await expectPopUpTiles(sheet, "sheet");
            const rating = await bounds(
                sheet.getByRole("radiogroup", {
                    name: "Your rating",
                    exact: true,
                }),
            );
            expect
                .soft(rating.top, "The stars start below the tiles")
                .toBeGreaterThan(
                    Math.max(...tileBoxes.map(({ bottom }) => bottom)),
                );
            await expectTouchTargets(tiles);
            const stars = sheet.getByRole("radio");
            await expect(stars).toHaveCount(5);
            await expectTouchTargets(
                Object.fromEntries(
                    [0, 1, 2, 3, 4].map((index) => [
                        `Sheet star ${index + 1}`,
                        stars.nth(index),
                    ]),
                ),
            );
            await expect(tiles.Watched).toBeFocused();

            await page.setViewportSize({ width: 800, height: 844 });
            await expect(sheet).toHaveCount(0);
            await expect(button).toBeFocused();
            await expect(button).toHaveAttribute("aria-expanded", "false");
            // the sheet locks the page's scroll and hides the page beside it while open; closed, the page is
            // exposed and takes focus, as the button found by its role just did, and the wheel scrolls it
            const [beforeScroll, roomBelow] = await page.evaluate(() => [
                window.scrollY,
                document.documentElement.scrollHeight -
                    window.innerHeight -
                    window.scrollY,
            ]);
            // the page can come to rest at its foot as it refits, so the wheel turns toward the end with room
            const down = roomBelow >= 128;
            await page.mouse.move(400, 600);
            await page.mouse.wheel(0, down ? 128 : -128);
            const scrolled = expect.poll(() =>
                page.evaluate(() => window.scrollY),
            );
            if (down) await scrolled.toBeGreaterThan(beforeScroll);
            else await scrolled.toBeLessThan(beforeScroll);
            await expect
                .poll(async () => (await bounds(still)).height)
                .toBe(260);
            await waitForArtwork(page, still, poster);
            await expectTitleSize(page, "24px");
            await expect(readMore).toBeVisible();
            const [tabletPoster, facts] = await Promise.all([
                bounds(poster),
                factsBounds(page),
            ]);
            expect.soft(tabletPoster.width, "Tablet poster width").toBe(180);
            expect
                .soft(facts.top, "The tablet facts sit below the poster")
                .toBeGreaterThan(tabletPoster.bottom);
            expect
                .soft(facts.left, "The tablet facts align with the poster")
                .toBe(tabletPoster.left);
            await expect
                .soft(creditsBand(page), "The tablet shows the credits band")
                .toBeVisible();
            await expect
                .soft(
                    creditLine(creditsBand(page), "Written by"),
                    "Widened from the phone, the writers' line counts the writers it leaves out",
                )
                .toHaveText(`Written by ${writerNames[0]} +2`);
            await expect
                .soft(
                    back.getByText("Results", { exact: true }),
                    "The tablet back link shows the arrow alone",
                )
                .toBeHidden();
            await expect
                .soft(back, "The tablet back link keeps its full name")
                .toBeVisible();
            const [tabletButton, tabletOverview] = await Promise.all([
                bounds(button),
                bounds(overview),
            ]);
            expect
                .soft(
                    tabletButton.top,
                    "The tablet controls button sits under the overview",
                )
                .toBeGreaterThan(tabletOverview.bottom);
            await button.click();
            const menu = page.getByRole("dialog", { name: "Your film" });
            await settle(menu);
            const [menuBox, tabletWindow] = await Promise.all([
                bounds(menu),
                page.evaluate(() => ({
                    width: window.innerWidth,
                    visible: document.documentElement.clientWidth,
                })),
            ]);
            const below = menuBox.top - tabletButton.bottom;
            expect
                .soft(below, "The menu opens under its button")
                .toBeGreaterThanOrEqual(0);
            expect
                .soft(below, "The menu opens against its button")
                .toBeLessThanOrEqual(16);
            const buttonMiddle = (tabletButton.left + tabletButton.right) / 2;
            expect
                .soft(
                    menuBox.left <= buttonMiddle &&
                        buttonMiddle <= menuBox.right,
                    "The menu spans its button's middle",
                )
                .toBe(true);
            expect
                .soft(
                    Math.abs(
                        menuBox.width - Math.min(360, tabletWindow.width - 16),
                    ),
                    "The menu is 360px wide or the window less 16px",
                )
                .toBeLessThanOrEqual(1);
            expect
                .soft(
                    menuBox.left >= 0 && menuBox.right <= tabletWindow.visible,
                    "The menu stays inside the window",
                )
                .toBe(true);
            await expectPopUpTiles(menu, "menu");
            await page.keyboard.press("Escape");
            await expect(menu).toHaveCount(0);
            await scanPage(page, info);
            await expectArrowTargets(page);

            await page.setViewportSize({ width: 1280, height: 844 });
            await expect
                .soft(
                    creditLine(creditsBand(page), "Written by"),
                    "Widened on to desktop, the writers' line names both writers again",
                )
                .toHaveText(`Written by ${writerNames.join(", ")} +1`);
        });

        test("a long word and blank texts keep the phone page's width and rows", async ({
            page,
        }) => {
            let texts: { tagline: string | null; overview: string } = {
                tagline: "Unbreakable".repeat(6),
                overview: film.overview ?? "",
            };
            await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
                route.fulfill({ json: { ...film, ...texts } }),
            );
            await serveFilmImages(page);
            const { still, poster } = await openFilm(page);
            await waitForArtwork(page, still, poster);
            const widths = await page.evaluate(() => ({
                page: document.documentElement.scrollWidth,
                body: document.body.getBoundingClientRect().width,
            }));
            expect
                .soft(
                    widths.page,
                    "A long word leaves the page no wider than its body",
                )
                .toBeLessThanOrEqual(widths.body);

            const heading = filmHeading(page, film);
            const button = page.getByRole("button", {
                name: "Mark, rate or log",
                exact: true,
            });
            const spaceAboveControls = async (next: typeof texts) => {
                texts = next;
                await page.reload();
                await expect(button).toBeVisible();
                const [title, controls] = await Promise.all([
                    bounds(heading),
                    bounds(button),
                ]);
                return controls.top - title.bottom;
            };
            const blank = await spaceAboveControls({
                tagline: "  ",
                overview: "   ",
            });
            const none = await spaceAboveControls({
                tagline: null,
                overview: "",
            });
            expect
                .soft(blank, "Blank texts leave no row above the controls")
                .toBe(none);
        });
    });

    test("desktop keeps the credits inside the title column", async ({
        page,
    }) => {
        await serveFilmImages(page);
        await page.setViewportSize({ width: 1024, height: 800 });
        const { still, poster } = await openFilm(page);
        await waitForArtwork(page, still, poster);
        await expectFilmCredits(page, directorNames.slice(0, 1));

        const longName =
            "Maximiliano Fernández de la Fuente Villalobos y Montenegro de la Cruz y Delgado";
        const otherCrew = (film.crew ?? []).filter(
            ({ job }) =>
                !["Director", "Writer", "Screenplay"].includes(job ?? ""),
        );
        const served = {
            ...film,
            crew: [
                { id: 901, name: longName, job: "Director" },
                { id: 902, name: "Ana Ruiz", job: "Writer" },
                { id: 903, name: "Bo Li", job: "Screenplay" },
                ...otherCrew,
            ],
        };
        await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
            route.fulfill({ json: served }),
        );
        for (const width of [1024, 1280]) {
            await page.setViewportSize({ width, height: 800 });
            const frame = await openFilm(page);
            await waitForArtwork(page, frame.still, frame.poster);
            const band = creditsBand(page);
            await expectCreditLine(
                page,
                page,
                "Directed by",
                [longName],
                undefined,
                width === 1024,
                served,
            );
            await expectCreditLine(
                page,
                band,
                "Written by",
                ["Ana Ruiz", "Bo Li"],
                undefined,
                false,
                served,
            );
            await expectCreditLine(page, band, "Starring", starNames);
        }
    });

    test("counts a writer on tablet and names them again on desktop", async ({
        page,
    }) => {
        await serveFilmImages(page);
        await page.setViewportSize({ width: 1280, height: 800 });
        const { still, poster } = await openFilm(page);
        await waitForArtwork(page, still, poster);
        const band = creditsBand(page);
        const writing = creditLine(band, "Written by");
        await expectCreditLine(page, band, "Written by", writerNames, 1);

        await page.setViewportSize({ width: 800, height: 800 });
        await expectCreditLine(
            page,
            band,
            "Written by",
            writerNames.slice(0, 1),
            2,
        );
        await expect(creditPerson(writing, writerNames[1])).toHaveCount(0);

        await page.setViewportSize({ width: 1280, height: 800 });
        await expectCreditLine(page, band, "Written by", writerNames, 1);
    });

    test("the full film's directors and writers are too long for one desktop line together", async ({
        page,
    }) => {
        await serveFilmImages(page);
        await page.setViewportSize({ width: 1280, height: 800 });
        const { still, poster } = await openFilm(page);
        await waitForArtwork(page, still, poster);
        for (const { scope, label, jobs } of [
            { scope: page, label: "Directed by", jobs: ["Director"] },
            {
                scope: creditsBand(page),
                label: "Written by",
                jobs: ["Writer", "Screenplay"],
            },
        ]) {
            const names = (film.crew ?? [])
                .filter(({ job }) => jobs.includes(job ?? ""))
                .map(({ name }) => name);
            const line = creditLine(scope, label);
            const person = await creditPerson(line, names[0]).elementHandle();
            // every name in the line's own type, as one unbroken line would set them
            const { all, available } = await line.evaluate(
                (element, { label, names, person }) => {
                    const probe = document.createElement("span");
                    probe.style.cssText =
                        "position: fixed; visibility: hidden; white-space: nowrap; width: max-content";
                    probe.append(`${label} `);
                    names.forEach((name, index) => {
                        if (index > 0) probe.append(", ");
                        const part = person?.cloneNode(false);
                        if (!part) throw new Error("Expected a credited name");
                        part.textContent = name;
                        probe.append(part);
                    });
                    element.append(probe);
                    const width = probe.getBoundingClientRect().width;
                    probe.remove();
                    return { all: width, available: element.clientWidth };
                },
                { label, names, person },
            );
            expect
                .soft(all, `Every name ${label} overflows the 1280px line`)
                .toBeGreaterThan(available);
        }
    });

    test("counts the second of a pair the desktop's lines have no room for", async ({
        page,
    }) => {
        await serveFilmImages(page);
        await page.setViewportSize({ width: 1280, height: 800 });
        const directors = [
            "Maximiliano Fernández de la Fuente Villalobos",
            "Apichatpong Weerasethakul Juan Esteban Alejandro Salinas de la Cruz",
        ];
        const writers = [
            "Gabriela Fernández Villalobos",
            "Cristóbal Santiago de la Cruz del Valle de los Ángeles del Mar Rodríguez Montoya",
        ];
        const otherCrew = (film.crew ?? []).filter(
            ({ job }) =>
                !["Director", "Writer", "Screenplay"].includes(job ?? ""),
        );
        const served = {
            ...film,
            crew: [
                ...directors.map((name, index) => ({
                    id: 901 + index,
                    name,
                    job: "Director",
                })),
                ...writers.map((name, index) => ({
                    id: 911 + index,
                    name,
                    job: "Writer",
                })),
                ...otherCrew,
            ],
        };
        await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
            route.fulfill({ json: served }),
        );
        const { still, poster } = await openFilm(page);
        await waitForArtwork(page, still, poster);
        await expectCreditLine(
            page,
            page,
            "Directed by",
            directors.slice(0, 1),
            1,
            false,
            served,
        );
        await expectCreditLine(
            page,
            creditsBand(page),
            "Written by",
            writers.slice(0, 1),
            1,
            false,
            served,
        );
    });

    for (const { title, names } of [
        {
            title: "wraps when the merged credit fits only without its label",
            names: [directorNames[0]],
        },
        {
            title: "wraps when the merged credit fits only without its count",
            names: [
                "Maximiliano Fernández de la Fuente Ribas",
                "María Fernanda Montenegro de la Cruz y Villalobos Fernández de Santiago",
            ],
        },
    ]) {
        test(title, async ({ page }) => {
            await page.setViewportSize({ width: 800, height: 800 });
            const otherCrew = (film.crew ?? []).filter(
                ({ job }) =>
                    !["Director", "Writer", "Screenplay"].includes(job ?? ""),
            );
            const served = {
                ...film,
                crew: [
                    ...names.flatMap((name, index) =>
                        ["Director", "Screenplay"].map((job) => ({
                            id: 901 + index,
                            name,
                            job,
                        })),
                    ),
                    ...otherCrew,
                ],
            };
            await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
                route.fulfill({ json: served }),
            );
            await serveFilmImages(page);
            const { still, poster } = await openFilm(page);
            await waitForArtwork(page, still, poster);
            const line = creditLine(page, mergedLabel);
            const width = await measureMergedCredit(line, names[0]);
            expect(
                width.name,
                "The first name fits by itself",
            ).toBeLessThanOrEqual(width.available);
            if (names.length === 1) {
                expect(
                    width.withLabel,
                    "The label makes the line too wide",
                ).toBeGreaterThan(width.available);
            } else {
                expect(
                    width.withLabel,
                    "The label and first name fit",
                ).toBeLessThanOrEqual(width.available);
                expect(
                    width.withCount,
                    "The count makes the line too wide",
                ).toBeGreaterThan(width.available);
            }

            await expect(
                line.getByText(mergedLabel, { exact: true }),
            ).toBeVisible();
            await expectCreditLine(
                page,
                page,
                mergedLabel,
                names.slice(0, 1),
                names.length === 2 ? 1 : undefined,
                true,
                served,
            );
            const band = creditsBand(page);
            await expect(creditLine(band, "Written by")).toHaveCount(0);
            await expect(creditLine(band, mergedLabel)).toHaveCount(0);
            await expect(creditLine(band, "Starring")).toBeVisible();
        });
    }

    test.describe("wide touch input", () => {
        test.use({ hasTouch: true });

        test("sizes the film controls for touch at 1280px", async ({
            page,
        }) => {
            await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
                route.fulfill({
                    json: { ...film, overview: `${film.overview} `.repeat(3) },
                }),
            );
            await serveFilmImages(page);
            const { back, still, poster } = await openFilm(page);
            await waitForArtwork(page, still, poster);

            const bar = page.getByRole("region", { name: "Your film" });
            await expect(
                bar.getByText("Your rating", { exact: true }),
            ).toHaveCount(0);
            await expect(
                bar.getByRole("radiogroup", {
                    name: "Your rating",
                    exact: true,
                }),
            ).toBeVisible();
            await expect(
                bar.getByRole("button", { name: "Rate", exact: true }),
            ).toHaveCount(0);
            const readMore = page.getByRole("button", { name: "Read more" });
            await expect(readMore).toBeVisible();
            await expectTouchTargets({
                "Back to Results": back,
                "Read more": readMore,
                "More on TMDB": moreOnTmdbLink(page),
                "Full cast and crew": fullCastLink(page),
                ...filmBarButtons(bar),
            });
            await expectArrowTargets(page);
        });
    });
});

test.describe("a rated film's marks", () => {
    test.skip(target.name !== "local", "Uses the local film catalogue");

    for (const { form, width, across } of [
        { form: "panel", width: 1280, across: 36 },
        { form: "pop-up", width: 390, across: 44 },
    ] as const)
        test(`sit on circles in the ${form}, gold for one that is on`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width, height: 844 });
            await openRatedFilm(page);
            const controls = await openFilmControls(page, form);
            await scanPage(page, info);
            const buttons = filmBarButtons(controls);
            const clear = "rgba(0, 0, 0, 0)";
            for (const { name, isOn } of [
                { name: "Watched", isOn: true },
                { name: "Like", isOn: true },
                { name: "Watchlist", isOn: false },
                // the panel's is a button of its own, with no circle
                ...(form === "pop-up"
                    ? [{ name: "Review or log", isOn: false } as const]
                    : []),
            ] as const)
                await test.step(name, async () => {
                    const mark = buttons[name];
                    const circle = markCircle(mark);
                    const label = mark.getByText(
                        name === "Review or log" ? "Log" : name,
                        { exact: true },
                    );
                    await page.mouse.move(0, 0);
                    const ink = await color(mark, "foreground");
                    await expect
                        .soft(circle)
                        .toHaveCSS(
                            "background-color",
                            await color(
                                mark,
                                isOn ? "imdb-gold/28" : "foreground/6",
                            ),
                        );
                    await expect
                        .soft(iconOf(mark))
                        .toHaveCSS(
                            "color",
                            isOn ? await color(mark, "imdb-gold") : ink,
                        );
                    await expect.soft(label).toHaveCSS("color", ink);
                    await expect
                        .soft(mark, "no tile behind the icon and label")
                        .toHaveCSS("background-color", clear);
                    await expect
                        .soft(mark, "no edge around the icon and label")
                        .toHaveCSS("border-top-color", clear);

                    const [whole, round, words] = await Promise.all([
                        bounds(mark),
                        bounds(circle),
                        bounds(label),
                    ]);
                    expect.soft(round.width).toBe(across);
                    expect.soft(round.height).toBe(across);
                    expect
                        .soft(
                            await circle.evaluate((element) =>
                                parseFloat(
                                    getComputedStyle(element)
                                        .borderTopLeftRadius,
                                ),
                            ),
                        )
                        .toBeGreaterThanOrEqual(across / 2);
                    expect.soft(round.top).toBeGreaterThanOrEqual(whole.top);
                    expect.soft(words.top).toBeGreaterThanOrEqual(round.bottom);
                    expect.soft(words.bottom).toBeLessThanOrEqual(whole.bottom);
                    // the whole of the button takes a press: its corners, the circle and the label
                    for (const [x, y] of [
                        [whole.left + 5, whole.top + 5],
                        [whole.right - 5, whole.bottom - 5],
                        [
                            (round.left + round.right) / 2,
                            (round.top + round.bottom) / 2,
                        ],
                        [
                            (words.left + words.right) / 2,
                            (words.top + words.bottom) / 2,
                        ],
                    ])
                        expect
                            .soft(await paintsAt(mark, { x, y }), `${x}, ${y}`)
                            .toBe(true);

                    await label.hover();
                    await expect
                        .soft(circle, "under the pointer")
                        .toHaveCSS(
                            "background-color",
                            await color(
                                mark,
                                isOn ? "imdb-gold/28" : "foreground/12",
                            ),
                        );
                    await expect
                        .soft(mark, "no tile under the pointer")
                        .toHaveCSS("background-color", clear);
                    await expect
                        .soft(label, "the label under the pointer")
                        .toHaveCSS("color", ink);

                    await page.keyboard.press("Shift");
                    await mark.focus();
                    await expect.soft(mark).toHaveCSS("outline-style", "solid");
                    await expect.soft(mark).toHaveCSS("outline-width", "2px");
                    await expect
                        .soft(mark)
                        .toHaveCSS("outline-color", await color(mark, "ring"));
                });

            // a press on the label alone turns the mark on
            await buttons.Watchlist.getByText("Watchlist", {
                exact: true,
            }).click();
            await expect(buttons.Watchlist).toHaveAttribute(
                "aria-pressed",
                "true",
            );
        });

    test("deepen under the pointer for a signed-out visitor too", async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 1280, height: 844 });
        await openFilm(page);
        const panel = page.getByRole("region", {
            name: "Your film",
            exact: true,
        });
        await expect(
            panel.getByRole("button", { name: "Watched", exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
        const { Watched, Like, Watchlist } = filmBarButtons(panel);
        for (const mark of [Watched, Like, Watchlist]) {
            await expect(mark).toHaveAttribute("aria-disabled", "true");
            const circle = markCircle(mark);
            await expect
                .soft(circle)
                .toHaveCSS(
                    "background-color",
                    await color(mark, "foreground/6"),
                );
            await mark.hover();
            await expect
                .soft(circle, "under the pointer")
                .toHaveCSS(
                    "background-color",
                    await color(mark, "foreground/12"),
                );
        }
    });

    for (const { form, width, edge } of [
        { form: "panel", width: 1280, edge: "border-strong-01" },
        { form: "pop-up", width: 390, edge: "border-strong-02" },
    ] as const)
        test(`show Watched on, with no sign of a lock, and empty stars as outlines in the ${form}`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width, height: 844 });
            await openRatedFilm(page);
            const controls = await openFilmControls(page, form);
            await scanPage(page, info);
            const { Watched: watched } = filmBarButtons(controls);
            await expect(watched).toHaveAttribute("aria-disabled", "true");
            const eye = iconOf(watched);
            await expect.soft(eye).toHaveCount(1);
            expect
                .soft(await eye.innerHTML(), "the filled eye")
                .toBe(filledEye);
            await expect
                .soft(eye)
                .toHaveCSS("color", await color(watched, "imdb-gold"));
            expect.soft(await compositeOpacity(eye)).toBe(1);
            const circle = markCircle(watched);
            const gold = await color(watched, "imdb-gold/28");
            await expect.soft(circle).toHaveCSS("background-color", gold);
            await watched.hover();
            await expect
                .soft(circle, "under the pointer")
                .toHaveCSS("background-color", gold);

            const empty = controls.getByRole("radio", {
                name: "5 stars",
                exact: true,
            });
            const outline = iconOf(empty).first();
            const shape = shapesOf(outline);
            await expect.soft(shape, "an empty star").toHaveCSS("fill", "none");
            await expect
                .soft(shape, "an empty star")
                .toHaveCSS("stroke", await color(empty, edge));
            await expect
                .soft(iconOf(empty).last(), "an empty star's gold")
                .toHaveCSS("color", "rgba(0, 0, 0, 0)");
            expect.soft(await compositeOpacity(outline)).toBe(1);

            const reason = controls
                .getByText("Rated or logged films stay watched.", {
                    exact: true,
                })
                // its description for screen readers comes first
                .nth(1);
            await expect(reason).toHaveCount(0);
            // a control marked as disabled still takes this press
            await watched.click({ force: true });
            await expect(reason).toBeVisible();
            await expect(watched).toHaveAttribute("aria-pressed", "true");
        });

    test("are gold beside its stars on the button that opens the pop-up", async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await openRatedFilm(page);
        const button = page.getByRole("button", {
            name: "Your film: watched, liked, rated 3½ stars",
            exact: true,
        });
        await scanPage(page, info);
        const gold = await color(button, "imdb-gold");
        // the two marks, three stars and a half, then the arrow
        const icons = await iconOf(button).all();
        expect(icons).toHaveLength(7);
        for (const [index, icon] of icons.slice(0, -1).entries())
            await expect
                .soft(icon, `icon ${index + 1}`)
                .toHaveCSS("color", gold);
        await expect(iconOf(button).last()).not.toHaveCSS("color", gold);
    });
});

test("a film that couldn't be read is read again from Try again", async ({
    page,
}, info) => {
    test.skip(target.name !== "local", "Uses the local film catalogue");
    let reads = 0;
    await page.route(`**/api/movies/${film.tmdb_id}`, async (route) => {
        if (++reads > 1) await route.fallback();
        else
            await route.fulfill({
                status: 400,
                json: { detail: "The catalogue is unavailable." },
            });
    });
    await page.goto(`/movie/${film.tmdb_id}`);
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: "Couldn't load this film.",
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
            name: film.title,
            exact: true,
        }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Back to Results", exact: true }),
    ).toBeFocused();
    expect(reads).toBe(2);
    await scanPage(page, info);
});

test("Try again in a short scrolled window leaves focus in view", async ({
    page,
}) => {
    test.skip(target.name !== "local", "Uses the local film catalogue");
    await page.setViewportSize({ width: 740, height: 340 });
    let failed = false;
    await page.route(`**/api/movies/${film.tmdb_id}`, async (route) => {
        if (failed) await route.fallback();
        else {
            failed = true;
            await route.fulfill({ status: 400, json: { detail: "Refused" } });
        }
    });
    await page.goto(`/movie/${film.tmdb_id}`);
    const again = page.getByRole("button", { name: "Try again" });
    const back = page.getByRole("link", {
        name: "Back to Results",
        exact: true,
    });
    await tabTo(page, again);
    await page.mouse.wheel(0, 130);
    await expect(back).not.toBeInViewport();
    await expect(again).toBeInViewport({ ratio: 1 });

    await page.keyboard.press("Enter");
    await expect(filmHeading(page, film)).toBeVisible();
    await expect(back).toBeFocused();
    await expect(back).toBeInViewport({ ratio: 1 });
});

test("a film that isn't there says so, with nothing to try again", async ({
    page,
}, info) => {
    await page.route(`**/api/movies/${film.tmdb_id}`, (route) =>
        route.fulfill({ status: 404, json: { detail: "No such record." } }),
    );
    await page.goto(`/movie/${film.tmdb_id}`);
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: "Film not found",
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
