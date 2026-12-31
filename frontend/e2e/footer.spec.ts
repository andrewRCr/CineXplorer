import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { moviePage, savedMoviePage } from "./catalogue";
import { test as base, expect } from "./fixtures";
import { signInToHome } from "./login";
import {
    ancestor,
    boxOf,
    boxesAtOnce,
    centerInWindow,
    coveredBy,
    hiddenSideways,
    menuOpened,
    overlaps,
    pageWidth,
    paintsAt,
    scrollExtent,
    takesPresses,
    textLines,
    topOf,
    type Rect,
} from "./page-geometry";
import {
    bottomBar,
    filterBar,
    foldedButton,
    openExplore,
    openShell,
    readScroll,
    scrollPageBy,
} from "./phone-shell";
import { target } from "./target";
import { atTextSizes } from "./text-size";

const palettes = [
    ["marquee", "Marquee"],
    ["ibm-carbon", "IBM Carbon"],
    ["github-primer", "GitHub Primer"],
    ["gitlab-pajamas", "GitLab Pajamas"],
    ["material-design-3", "Material Design 3"],
];

const middle = ({ top, bottom }: Rect) => (top + bottom) / 2;

function footerParts(page: Page, palette = "Marquee") {
    const footer = page.getByRole("contentinfo", {
        name: "Application footer with TMDB attribution and theme controls",
    });
    return {
        footer,
        brand: footer.getByText(/^© \d{4} CineXplorer/),
        privacy: footer.getByRole("link", { name: "Privacy", exact: true }),
        terms: footer.getByRole("link", { name: "Terms", exact: true }),
        theme: footer.getByRole("button", { name: palette, exact: true }),
        mode: footer.getByRole("button", {
            name: "Toggle color mode",
            exact: true,
        }),
        logo: footer.getByRole("img", { name: "TMDB logo", exact: true }),
        notice: footer.getByText(/^This product uses the TMDB API/),
    };
}

function pageHeading(page: Page) {
    return page.getByRole("heading", {
        level: 1,
        name: "CineXplorer Privacy Policy",
        exact: true,
    });
}

async function openPrivacy(page: Page) {
    await page.goto("/privacy");
    await expect(pageHeading(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

for (const { size, test } of atTextSizes(12, 16, 24)) {
    test(`the footer switches rows at lg with ${size}px text`, async ({
        page,
    }, info) => {
        await openPrivacy(page);
        const { brand, privacy, terms, theme, mode, logo, notice } =
            footerParts(page);
        const breakpoint = 64 * size;

        for (const { width, wide } of [
            { width: breakpoint - 1, wide: false },
            { width: breakpoint + 1, wide: true },
        ]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expect(async () => {
                    const [
                        site,
                        privacyLink,
                        termsLink,
                        palette,
                        colorMode,
                        image,
                        credit,
                    ] = await boxesAtOnce(page, [
                        brand,
                        privacy,
                        terms,
                        theme,
                        mode,
                        logo,
                        notice,
                    ]);
                    for (const item of [
                        privacyLink,
                        termsLink,
                        palette,
                        colorMode,
                    ])
                        expect(
                            Math.abs(middle(item) - middle(site)),
                        ).toBeLessThan(1);
                    expect(
                        Math.abs(middle(image) - middle(credit)),
                    ).toBeLessThan(1);
                    expect(site.right).toBeLessThanOrEqual(privacyLink.left);
                    expect(privacyLink.right).toBeLessThanOrEqual(
                        termsLink.left,
                    );
                    expect(palette.right).toBeLessThanOrEqual(colorMode.left);
                    if (wide) {
                        expect(
                            Math.abs(middle(image) - middle(site)),
                        ).toBeLessThan(1);
                        expect(image.left).toBeGreaterThanOrEqual(
                            termsLink.right,
                        );
                        expect(credit.right).toBeLessThanOrEqual(palette.left);
                    } else {
                        expect(credit.top).toBeGreaterThanOrEqual(
                            colorMode.bottom,
                        );
                        expect(image.left).toBeCloseTo(site.left, 0);
                    }
                }).toPass();
                await scanPage(page, info);
            });
        }
    });

    test(`the footer fits from 320px to 1920px with ${size}px text`, async ({
        page,
    }, info) => {
        await openPrivacy(page);
        const { footer, brand, privacy, terms, theme, mode, logo, notice } =
            footerParts(page);
        const labels = [
            brand,
            privacy,
            terms,
            theme,
            notice,
            footer.getByText("Debug:", { exact: true }),
        ];
        const debugLinks = ["Theme", "Layout", "Typography"].map((name) =>
            footer.getByRole("link", { name, exact: true }),
        );
        for (const width of [320, 360, 390, 768, 1024, 1280, 1920]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                const windowWidth = await pageWidth(page);
                // a label's own pieces of text touch, so only different parts are compared
                const parts = [
                    ...(await boxesAtOnce(page, [logo, mode])).map((box) => [
                        box,
                    ]),
                    ...(await Promise.all(
                        [...labels, ...debugLinks].map(textLines),
                    )),
                ];
                for (const [index, part] of parts.entries()) {
                    const others = parts.slice(index + 1).flat();
                    for (const rect of part) {
                        expect(rect.left).toBeGreaterThanOrEqual(0);
                        expect(rect.right).toBeLessThanOrEqual(windowWidth);
                        expect(
                            others.filter((other) => overlaps(rect, other)),
                        ).toEqual([]);
                    }
                }
                expect(await hiddenSideways(footer)).toBe(0);
                await scanPage(page, info);
            });
        }
    });

    const touch = test.extend({ hasTouch: true, isMobile: true });
    touch(
        `footer controls have separate 48px press areas with ${size}px text`,
        async ({ page }, info) => {
            await openPrivacy(page);
            const { privacy, terms, theme, mode } = footerParts(page);
            const controls = [privacy, terms, theme, mode];
            for (const width of [320, 390, 1280, 1920]) {
                await test.step(`${width}px wide`, async () => {
                    await page.setViewportSize({ width, height: 844 });
                    const areas = [];
                    for (const control of controls) {
                        await expect(control).toBeVisible();
                        await centerInWindow(control);
                        const [box] = await boxesAtOnce(page, [control]);
                        const x = (box.left + box.right) / 2;
                        const y = middle(box);
                        for (const dx of [-23, 23])
                            for (const dy of [-23, 23])
                                expect(
                                    await paintsAt(control, {
                                        x: x + dx,
                                        y: y + dy,
                                    }),
                                ).toBe(true);
                        expect(await coveredBy(control)).toEqual([]);
                        const scroll = await page.evaluate(
                            () => window.scrollY,
                        );
                        areas.push({
                            left: Math.min(x - 24, box.left),
                            right: Math.max(x + 24, box.right),
                            top: Math.min(y - 24, box.top) + scroll,
                            bottom: Math.max(y + 24, box.bottom) + scroll,
                        });
                    }
                    for (const [index, area] of areas.entries())
                        for (const other of areas.slice(index + 1))
                            expect(overlaps(area, other)).toBe(false);
                    await scanPage(page, info);
                });
            }
        },
    );
}

for (const { size, test } of atTextSizes(16)) {
    for (const [id, label] of palettes) {
        test(`the ${label} footer meets its height limits with ${size}px text`, async ({
            page,
        }, info) => {
            test.skip(size !== 16, "the limits are for the usual text size");
            await page.addInitScript(
                (name) => localStorage.setItem("cinexplorer-theme", name),
                id,
            );
            const { footer, theme } = footerParts(page, label);
            for (const [width, limit] of [
                [1280, 64],
                [390, 104],
            ]) {
                await test.step(`${width}px wide`, async () => {
                    const height = 844;
                    await page.setViewportSize({ width, height });
                    await openPrivacy(page);
                    await expect(theme).toBeVisible();
                    const debug = ancestor(
                        footer.getByText("Debug:", { exact: true }),
                    );
                    const [frame, debugRow] = await boxesAtOnce(page, [
                        footer,
                        debug,
                    ]);
                    // a narrow window's footer goes on under the bottom bar, which stands clear of its last line
                    const underBar =
                        width < 1024
                            ? height - (await topOf(bottomBar(page)))
                            : 0;
                    const tall =
                        frame.bottom -
                        frame.top -
                        (debugRow.bottom - debugRow.top) -
                        underBar;
                    expect
                        .soft(tall, `${width}px wide`)
                        .toBeLessThanOrEqual(limit);
                    await scanPage(page, info);
                });
            }
        });
    }

    test(`the footer shares the page's content edges in both color modes with ${size}px text`, async ({
        page,
    }, info) => {
        await openPrivacy(page);
        const { brand, mode } = footerParts(page);
        // the legal document is narrower than the page container on wide screens
        const pageContainer = ancestor(pageHeading(page), 2);
        for (const width of [390, 1280, 1920]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                const modes: ("light" | "dark")[] = ["light", "dark"];
                for (const colorScheme of modes) {
                    await page.emulateMedia({ colorScheme });
                    await expect(page.locator("html")).toHaveClass(
                        new RegExp(`\\b${colorScheme}\\b`),
                    );
                    await expect(async () => {
                        const [column, site, colorMode] = await boxesAtOnce(
                            page,
                            [pageContainer, brand, mode],
                        );
                        const [leftInset, rightInset] =
                            await pageContainer.evaluate((element) => {
                                const { paddingLeft, paddingRight } =
                                    getComputedStyle(element);
                                return [
                                    parseFloat(paddingLeft),
                                    parseFloat(paddingRight),
                                ];
                            });
                        expect(site.left).toBeCloseTo(
                            column.left + leftInset,
                            0,
                        );
                        expect(colorMode.right).toBeCloseTo(
                            column.right - rightInset,
                            0,
                        );
                    }).toPass();
                    await scanPage(page, info);
                }
            });
        }
    });
}

for (const { width, height, bars } of [
    { width: 390, height: 844, bars: "folded" },
    { width: 390, height: 844, bars: "open" },
    { width: 820, height: 880, bars: "open" },
    { width: 1280, height: 800, bars: "open" },
])
    base(
        `back to top and a notice leave the footer clear at the end of Explore at ${width}px with the bars ${bars}`,
        async ({ page }, info) => {
            base.skip(target.name !== "local", "the films are served locally");
            await signInToHome(page, info);
            await page.setViewportSize({ width, height });
            await page.route("**/api/movies/browse?*", (route) =>
                route.fulfill({ json: moviePage(1, 39) }),
            );
            await page.route("**/api/user-movie-data/**", (route) =>
                route.request().method() === "PATCH"
                    ? route.fulfill({ status: 500, json: { detail: "Failed" } })
                    : route.fallback(),
            );
            await openExplore(page);
            const last = page.getByRole("article").last();
            await expect(async () => {
                await scrollPageBy(page, 4000);
                await expect(
                    page.getByText("No more results"),
                ).toBeInViewport();
            }).toPass();
            await last
                .getByRole("button", { name: "Watchlist", exact: true })
                .press("Enter");
            const notice = page.getByRole("status", {
                name: /^Couldn't update your watchlist/,
            });
            await expect(notice).toBeVisible();

            const backToTop = page.getByRole("button", {
                name: "Scroll to top",
                exact: true,
            });
            const { footer, privacy, terms, theme, mode } = footerParts(page);
            /** reads the three at one moment, with the page this far above its end */
            const expectClear = (above: number) =>
                expect(async () => {
                    expect(
                        (await scrollExtent(page)) - (await readScroll(page)),
                    ).toBeCloseTo(above, 0);
                    const [foot, button, message] = await boxesAtOnce(page, [
                        footer,
                        backToTop,
                        notice,
                    ]);
                    expect(foot.top).toBeLessThan(height);
                    expect(foot.top - button.bottom).toBeGreaterThanOrEqual(12);
                    expect(button.top - message.bottom).toBeGreaterThanOrEqual(
                        12,
                    );
                }).toPass({ timeout: 3000 });
            await scrollPageBy(page, 4000);
            if (width === 390) await expect(foldedButton(page)).toBeVisible();
            if (bars === "open") await openShell(page);
            await expectClear(0);
            for (const control of [privacy, terms, theme, mode])
                await control.click({ trial: true, timeout: 3000 });
            // part of the footer is still in view
            await scrollPageBy(page, -40);
            await expectClear(40);

            await theme.click();
            await expect(page.getByRole("menu")).toBeVisible();
            await page.keyboard.press("Escape");
            await expect(page.getByRole("menu")).toBeHidden();
            await scanPage(page, info);
        },
    );

/** gives the visitor's Library this many films, and refuses each mark, so that a notice shows and stays a while */
async function serveLibrary(page: Page, films: number) {
    await page.route("**/api/user-movie-data/**", (route) => {
        const { pathname, searchParams } = new URL(route.request().url());
        if (route.request().method() === "PATCH")
            return route.fulfill({ status: 500, json: { detail: "Failed" } });
        if (!pathname.endsWith("/movies")) return route.fallback();
        const favorites = searchParams.get("sort") === "place";
        return route.fulfill({
            json: savedMoviePage(1, favorites ? 0 : films, {
                user_watched: true,
            }),
        });
    });
}

function refusedNotice(page: Page) {
    return page.getByRole("status", {
        name: /^Couldn't update your watchlist/,
    });
}

/** checks that a notice stands this far above the footer, and that each of the footer's controls takes a press */
async function expectNoticeClear(page: Page, notice: Locator, gap: number) {
    const { footer, privacy, terms, theme, mode } = footerParts(page);
    await expect(async () => {
        const [foot, message] = await boxesAtOnce(page, [footer, notice]);
        expect(foot.top).toBeLessThan(page.viewportSize()?.height ?? 0);
        // the notice stands on a whole pixel, where the footer can end on part of one
        const clear = foot.top - message.bottom;
        expect(clear).toBeGreaterThan(gap - 0.1);
        expect(clear).toBeLessThan(gap + 1);
        expect(message.bottom).toBeCloseTo(Math.round(message.bottom), 2);
    }).toPass({ timeout: 3000 });
    for (const control of [privacy, terms, theme, mode])
        await control.click({ trial: true, timeout: 3000 });
    await expect(notice).toBeVisible();
}

/** closes a notice by keyboard, and gives where it stood in each frame until it was gone, with the controls it covered */
async function leavingFrames(page: Page, notice: Locator) {
    const { privacy, terms, theme, mode } = footerParts(page);
    const controls = await Promise.all(
        [privacy, terms, theme, mode].map((control) => control.elementHandle()),
    );
    const leaving = await notice.evaluateHandle((element, controls) => {
        const frames: { bottom: number; covered: string[] }[] = [];
        const look = () => {
            if (!element.isConnected) return;
            if (element.getAttribute("data-state") === "closed")
                frames.push({
                    bottom: element.getBoundingClientRect().bottom,
                    covered: controls.flatMap((control) => {
                        if (!control) return ["a missing control"];
                        const { left, top, width, height } =
                            control.getBoundingClientRect();
                        const front = document.elementFromPoint(
                            left + width / 2,
                            top + height / 2,
                        );
                        return control.contains(front)
                            ? []
                            : [
                                  control.getAttribute("aria-label") ??
                                      control.textContent ??
                                      "",
                              ];
                    }),
                });
            requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
        return frames;
    }, controls);
    await notice.press("Escape");
    await expect(notice).toHaveCount(0);
    return leaving.jsonValue();
}

const library = { place: "the Library", path: "/library", films: 39 };
const oneFilm = { place: "a short Explore result", path: "/browse", films: 1 };
for (const { place, path, films, width, height, gap } of [
    { ...library, width: 390, height: 844, gap: 12 },
    { ...library, width: 1280, height: 800, gap: 12 },
    // the whole page fits the window, so nothing scrolls and the footer is always in view
    {
        ...library,
        place: "a Library of one film",
        films: 1,
        width: 1280,
        height: 1000,
        gap: 12,
    },
    // a phone's footer is tall enough that the page's end always shows back to top, 16px above it and 48px tall
    { ...oneFilm, width: 390, height: 844, gap: 12 + 48 + 16 },
    { ...oneFilm, width: 1280, height: 800, gap: 12 },
])
    base(
        `a notice leaves the footer clear at the end of ${place} in ${width}×${height}`,
        async ({ page }, info) => {
            base.skip(target.name !== "local", "the films are served locally");
            await signInToHome(page, info);
            await page.setViewportSize({ width, height });
            await page.route("**/api/movies/browse?*", (route) =>
                route.fulfill({ json: moviePage(1, films) }),
            );
            await serveLibrary(page, films);
            await page.goto(path);
            const last = page.getByRole("article").last();
            const { footer } = footerParts(page);
            await expect(last).toBeVisible();
            if (place === "a Library of one film")
                expect(await scrollExtent(page)).toBe(0);
            const toEnd = () =>
                expect(async () => {
                    await scrollPageBy(page, 6000);
                    expect(
                        (await scrollExtent(page)) - (await readScroll(page)),
                    ).toBeLessThan(1);
                    await expect(footer).toBeInViewport();
                }).toPass();
            await toEnd();
            await last
                .getByRole("button", { name: "Watchlist", exact: true })
                .press("Enter");
            const notice = refusedNotice(page);
            await expect(notice).toBeVisible();
            await toEnd();
            await expect(
                page.getByRole("button", {
                    name: "Scroll to top",
                    exact: true,
                }),
            ).toHaveCount(gap === 12 ? 0 : 1);
            await expectNoticeClear(page, notice, gap);
            await scanPage(page, info);

            // it fades where it stands, and takes no press meant for the footer on its way out
            const [{ bottom }] = await boxesAtOnce(page, [notice]);
            const frames = await leavingFrames(page, notice);
            expect(frames.length).toBeGreaterThan(1);
            for (const frame of frames) {
                expect(frame.covered).toEqual([]);
                expect(frame.bottom).toBeCloseTo(bottom, 0);
            }
        },
    );

for (const { width, height, motion } of [
    { width: 390, height: 844, motion: "no-preference" },
    { width: 1280, height: 800, motion: "no-preference" },
    { width: 1280, height: 800, motion: "reduce" },
] as const)
    base(
        `a notice leaves the open palette menu clear at the page's end in ${width}×${height} with motion set to ${motion}`,
        async ({ page }, info) => {
            base.skip(target.name !== "local", "the films are served locally");
            await page.emulateMedia({ reducedMotion: motion });
            await signInToHome(page, info);
            await page.setViewportSize({ width, height });
            await serveLibrary(page, 39);
            await page.goto("/library");
            const last = page.getByRole("article").last();
            await expect(last).toBeVisible();
            const { footer, theme } = footerParts(page);
            const toEnd = () =>
                expect(async () => {
                    await scrollPageBy(page, 6000);
                    await expect(theme).toBeInViewport({ ratio: 1 });
                }).toPass();
            await toEnd();
            await last
                .getByRole("button", { name: "Watchlist", exact: true })
                .press("Enter");
            const notice = refusedNotice(page);
            await expect(notice).toBeVisible();
            await toEnd();
            const end = await readScroll(page);
            await theme.click();
            const menu = page.getByRole("menu");
            const carbon = menu.getByRole("menuitemradio", {
                name: "IBM Carbon",
                exact: true,
            });
            await expect(async () => {
                const [open, message, button] = await boxesAtOnce(page, [
                    menu,
                    notice,
                    theme,
                ]);
                // it is drawn elsewhere for a moment before it takes its place on the button
                expect(button.top - open.bottom).toBeGreaterThan(7);
                expect(button.top - open.bottom).toBeLessThan(9);
                expect(overlaps(open, message), "over the menu").toBe(false);
                expect(overlaps(button, message), "over its button").toBe(
                    false,
                );
            }).toPass({ timeout: 3000 });
            // pressed where it stands: a click by Playwright could first scroll the page
            const { x, y, width: across, height: down } = await boxOf(carbon);
            await page.mouse.click(x + across / 2, y + down / 2);
            await expect(footerParts(page, "IBM Carbon").theme).toBeVisible();
            await expect(notice, "the notice is still up").toBeVisible();
            expect(await readScroll(page)).toBe(end);

            // with the menu closed it goes back to its place above the footer
            await expect(menu).toBeHidden();
            await expect(async () => {
                const [foot, message] = await boxesAtOnce(page, [
                    footer,
                    notice,
                ]);
                expect(foot.top - message.bottom).toBeGreaterThan(11.9);
                expect(foot.top - message.bottom).toBeLessThan(13);
            }).toPass({ timeout: 3000 });
            await scanPage(page, info);
        },
    );

base(
    "a notice stays clear of the open palette menu as the window gets shorter",
    async ({ page }, info) => {
        base.skip(target.name !== "local", "the films are served locally");
        await signInToHome(page, info);
        await page.setViewportSize({ width: 1280, height: 1200 });
        await serveLibrary(page, 1);
        await page.goto("/library");
        await page
            .getByRole("article")
            .getByRole("button", { name: "Watchlist", exact: true })
            .press("Enter");
        const notice = refusedNotice(page);
        await expect(notice).toBeVisible();
        const { theme } = footerParts(page);
        await theme.click();
        const menu = page.getByRole("menu");
        const expectClear = () =>
            expect(async () => {
                const [open, message, button] = await boxesAtOnce(page, [
                    menu,
                    notice,
                    theme,
                ]);
                expect(button.top - open.bottom).toBeGreaterThan(7);
                expect(button.top - open.bottom).toBeLessThan(9);
                expect(open.top - message.bottom).toBeGreaterThanOrEqual(12);
            }).toPass({ timeout: 3000 });
        await expectClear();
        // the menu is measured again as any motion ends, so the menu's and the notice's own are over first
        await menuOpened(menu);
        await notice.evaluate((element) =>
            Promise.allSettled(
                element.getAnimations().map((motion) => motion.finished),
            ),
        );
        await page.setViewportSize({ width: 1280, height: 1100 });
        await expectClear();
        // the page still fits, so the footer came up with the window's foot and nothing scrolled
        expect(await readScroll(page)).toBe(0);
        await scanPage(page, info);
    },
);

// 320×256 is a 1280×1024 window zoomed to 400%
for (const { width, height } of [
    { width: 320, height: 256 },
    { width: 640, height: 280 },
])
    base(
        `keyboard focus finds back to top in sight at the end of Explore in ${width}×${height}`,
        async ({ page }) => {
            base.skip(target.name !== "local", "the films are served locally");
            await page.setViewportSize({ width, height });
            await page.route("**/api/movies/browse?*", (route) =>
                route.fulfill({ json: moviePage(1, 39) }),
            );
            await openExplore(page);
            const { footer } = footerParts(page);
            await expect(async () => {
                await scrollPageBy(page, 9000);
                await expect(footer).toBeInViewport();
            }).toPass();
            await openShell(page);
            const backToTop = page.getByRole("button", {
                name: "Scroll to top",
                exact: true,
            });
            const filters = filterBar(page);
            const [bar, before] = await boxesAtOnce(page, [filters, backToTop]);
            expect(before.top, "the bars cover it").toBeLessThan(bar.bottom);
            await filters
                .getByRole("button", { name: "Advanced filters", exact: true })
                .focus();
            await expect(async () => {
                await page.keyboard.press("Tab");
                await expect(backToTop).toBeFocused({ timeout: 300 });
            }).toPass({ timeout: 5000 });
            await expect(async () => {
                const [bars, button, foot] = await boxesAtOnce(page, [
                    filters,
                    backToTop,
                    footer,
                ]);
                expect(button.top).toBeGreaterThanOrEqual(bars.bottom);
                expect(button.bottom).toBeLessThanOrEqual(height);
                expect(foot.top - button.bottom).toBeGreaterThanOrEqual(12);
                expect(await takesPresses(backToTop)).toBe(true);
            }).toPass({ timeout: 3000 });
        },
    );

base(
    "a notice leaves the footer clear once a palette's longer name wraps it",
    async ({ page }, info) => {
        base.skip(target.name !== "local", "the films are served locally");
        await signInToHome(page, info);
        let width = 390;
        const height = 1000;
        await page.setViewportSize({ width, height });
        await serveLibrary(page, 1);
        await page.goto("/library");
        const film = page.getByRole("article");
        await expect(film).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const { footer } = footerParts(page);
        const top = async () => (await boxesAtOnce(page, [footer]))[0].top;
        // the widest window whose first row Marquee's name doesn't fit, where GitHub Primer's shorter one does
        const unwrapped = await top();
        while (width > 320 && (await top()) > unwrapped - 12)
            await page.setViewportSize({ width: --width, height });
        const choose = async (from: string, to: string) => {
            await footerParts(page, from).theme.click();
            await page
                .getByRole("menuitemradio", { name: to, exact: true })
                .click();
            await expect(page.getByRole("menu")).toBeHidden();
        };
        await choose("Marquee", "GitHub Primer");
        await page.reload();
        await expect(film).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        expect(await top()).toBeCloseTo(unwrapped, 0);
        await choose("GitHub Primer", "Marquee");
        await expect.poll(top).toBeLessThan(unwrapped - 12);
        // the page still fits the window, so nothing scrolled and its own height is unchanged
        expect(await scrollExtent(page)).toBe(0);

        await film
            .getByRole("button", { name: "Watchlist", exact: true })
            .press("Enter");
        const notice = refusedNotice(page);
        await expect(notice).toBeVisible();
        await expectNoticeClear(page, notice, 12);
        await scanPage(page, info);
    },
);
