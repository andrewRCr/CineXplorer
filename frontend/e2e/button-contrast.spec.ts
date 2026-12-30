import { Box, Button, ChakraProvider } from "@chakra-ui/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Locator } from "@playwright/test";
import { createThemeSystem, getTheme } from "@/theme";
import { themeNames } from "@/theme/color/registry";
import { expect, test } from "./fixtures";

const labels = [
    "Save",
    "Cancel on page",
    "Options",
    "Cancel in dialog",
    "Options on panel",
];
const lightSecondaryFeedbackThemes = [
    "ibm-carbon",
    "github-primer",
    "gitlab-pajamas",
];
const darkSubtleFeedbackThemes = ["ibm-carbon", "gitlab-pajamas"];

function luminance(color: number[]) {
    const [red, green, blue] = color.slice(0, 3).map((channel) => {
        const srgb = channel / 255;
        return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: number[], second: number[]) {
    const a = luminance(first);
    const b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// catch a return to the nearly identical fills in the affected palettes
const minimumStateContrast = 1.04;

async function colorsOf(button: Locator) {
    const { fill, text, border, underlay } = await button.evaluate(
        (element) => {
            const surface = element.parentElement;
            const context = document.createElement("canvas").getContext("2d");
            if (!surface || !context) throw new Error("Missing button surface");

            const paint = (color: string) => {
                context.fillStyle = color;
                context.fillRect(0, 0, 1, 1);
                return [...context.getImageData(0, 0, 1, 1).data];
            };
            const underlay = paint(getComputedStyle(surface).backgroundColor);
            if (underlay[3] !== 255)
                throw new Error("Button surface is translucent");
            const style = getComputedStyle(element);
            const fill = paint(style.backgroundColor);
            const fillPixels = context.getImageData(0, 0, 1, 1);
            const text = paint(style.color);
            context.putImageData(fillPixels, 0, 0);
            const border =
                style.borderTopStyle === "none" ||
                !parseFloat(style.borderTopWidth)
                    ? fill
                    : paint(style.borderTopColor);

            return { fill, text, border, underlay };
        },
    );
    return {
        fill,
        ratio: contrast(fill, text),
        edge: contrast(fill, underlay),
        innerBorder: contrast(border, fill),
        outerBorder: contrast(border, underlay),
    };
}

for (const theme of themeNames) {
    for (const mode of ["light", "dark"]) {
        test(`${theme} ${mode} buttons stay readable through interaction`, async ({
            page,
            browserName,
        }) => {
            const markup = renderToStaticMarkup(
                createElement(ChakraProvider, {
                    value: createThemeSystem(getTheme(theme)),
                    children: [
                        createElement(
                            Box,
                            { bg: "background", p: "8", key: "page" },
                            createElement(Button, { variant: "solid" }, "Save"),
                            createElement(
                                Button,
                                { variant: "secondary" },
                                "Cancel on page",
                            ),
                            createElement(
                                Button,
                                { variant: "subtle" },
                                "Options",
                            ),
                        ),
                        createElement(
                            Box,
                            { bg: "layer-01", p: "8", key: "dialog" },
                            createElement(
                                Button,
                                { variant: "secondary" },
                                "Cancel in dialog",
                            ),
                            createElement(
                                Button,
                                { variant: "subtle" },
                                "Options on panel",
                            ),
                        ),
                    ],
                }),
            );
            // sample the settled palette while the browser supplies the hover and active states
            await page.setContent(
                `<!doctype html><html class="${mode}"><head><style>button { transition: none !important; }</style></head><body>${markup}</body></html>`,
            );

            for (const label of labels) {
                const button = page.getByRole("button", {
                    name: label,
                    exact: true,
                });
                await page.mouse.move(0, 0);
                const resting = await colorsOf(button);
                expect
                    .soft(resting.ratio, `${label} at rest`)
                    .toBeGreaterThanOrEqual(4.5);

                await button.hover();
                const hovered = await colorsOf(button);
                expect
                    .soft(hovered.ratio, `${label} on hover`)
                    .toBeGreaterThanOrEqual(4.5);

                await page.mouse.down();
                const pointerPressed = await colorsOf(button);
                await page.mouse.up();
                expect
                    .soft(pointerPressed.ratio, `${label} on pointer press`)
                    .toBeGreaterThanOrEqual(4.5);

                await page.mouse.move(0, 0);
                await button.focus();
                await expect(button).toBeFocused();
                await page.keyboard.down("Space");
                const keyboardActive = await button.evaluate((element) =>
                    element.matches(":active"),
                );
                const keyboardPressed = await colorsOf(button);
                await page.keyboard.up("Space");
                // require Chromium's active state and check the rendered color on every engine
                if (browserName === "chromium")
                    expect(keyboardActive).toBe(true);
                expect
                    .soft(keyboardPressed.ratio, `${label} on Space`)
                    .toBeGreaterThanOrEqual(4.5);

                const states = {
                    rest: resting,
                    hover: hovered,
                    pointer: pointerPressed,
                    Space: keyboardPressed,
                };
                if (label.startsWith("Cancel")) {
                    for (const [state, colors] of Object.entries(states)) {
                        expect
                            .soft(
                                colors.innerBorder,
                                `${label} border against fill during ${state}`,
                            )
                            .toBeGreaterThanOrEqual(3);
                        expect
                            .soft(
                                colors.outerBorder,
                                `${label} border against surface during ${state}`,
                            )
                            .toBeGreaterThanOrEqual(3);
                    }
                }

                if (
                    mode === "light" &&
                    lightSecondaryFeedbackThemes.includes(theme) &&
                    label.startsWith("Cancel")
                ) {
                    expect
                        .soft(
                            contrast(resting.fill, hovered.fill),
                            `${label} hover changes the fill`,
                        )
                        .toBeGreaterThanOrEqual(minimumStateContrast);
                    expect
                        .soft(
                            contrast(hovered.fill, pointerPressed.fill),
                            `${label} press differs from hover`,
                        )
                        .toBeGreaterThanOrEqual(minimumStateContrast);
                    expect
                        .soft(
                            contrast(resting.fill, pointerPressed.fill),
                            `${label} press differs from rest`,
                        )
                        .toBeGreaterThanOrEqual(minimumStateContrast);
                    if (keyboardActive)
                        expect
                            .soft(
                                keyboardPressed.fill,
                                `${label} Space uses the same fill as pointer press`,
                            )
                            .toEqual(pointerPressed.fill);
                }

                if (
                    mode === "dark" &&
                    darkSubtleFeedbackThemes.includes(theme) &&
                    label.startsWith("Options")
                ) {
                    expect
                        .soft(
                            contrast(resting.fill, hovered.fill),
                            `${label} hover changes the fill`,
                        )
                        .toBeGreaterThanOrEqual(minimumStateContrast);
                    for (const [state, colors] of Object.entries(states)) {
                        expect
                            .soft(
                                colors.edge,
                                `${label} boundary during ${state}`,
                            )
                            .toBeGreaterThanOrEqual(3);
                    }
                }
            }
        });
    }
}
