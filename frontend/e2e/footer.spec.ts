import type { Page } from "@playwright/test";
import { scanPage } from "./axe";
import { expect } from "./fixtures";
import {
    ancestor,
    boxesAtOnce,
    centerInWindow,
    coveredBy,
    hiddenSideways,
    overlaps,
    pageWidth,
    paintsAt,
    textLines,
    type Rect,
} from "./page-geometry";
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

for (const { test } of atTextSizes(16)) {
    for (const [id, label] of palettes) {
        test(`the ${label} footer meets its height limits`, async ({
            page,
        }, info) => {
            await page.addInitScript(
                (name) => localStorage.setItem("cinexplorer-theme", name),
                id,
            );
            const { footer, theme, notice } = footerParts(page, label);
            for (const [width, limit] of [
                [1280, 64],
                [390, 104],
            ]) {
                await test.step(`${width}px wide`, async () => {
                    await page.setViewportSize({ width, height: 844 });
                    await openPrivacy(page);
                    await expect(theme).toBeVisible();
                    const debug = ancestor(
                        footer.getByText("Debug:", { exact: true }),
                    );
                    const [frame, main, debugRow] = await boxesAtOnce(page, [
                        footer,
                        notice,
                        debug,
                    ]);
                    // the debug row begins after the primary content and the footer's bottom padding clears the bar
                    const height =
                        Math.max(main.bottom, debugRow.top) - frame.top;
                    expect
                        .soft(height, `${width}px wide`)
                        .toBeLessThanOrEqual(limit);
                    await scanPage(page, info);
                });
            }
        });
    }

    test("the footer shares the page's content edges in both color modes", async ({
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
