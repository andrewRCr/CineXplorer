import { Box, Button, ChakraProvider } from "@chakra-ui/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Locator } from "@playwright/test";
import { createThemeSystem, getTheme } from "@/theme";
import { themeNames } from "@/theme/color/registry";
import { expect, test } from "./fixtures";

const labels = ["Save", "Cancel on page", "Options", "Cancel in dialog"];
const lightSecondaryFeedbackThemes = [
    "ibm-carbon",
    "github-primer",
    "gitlab-pajamas",
];
const darkSubtleFeedbackThemes = ["ibm-carbon", "gitlab-pajamas"];

function largestChannelChange(before: number[], after: number[]) {
    return Math.max(
        ...before
            .slice(0, 3)
            .map((channel, index) => Math.abs(channel - after[index])),
    );
}

// keep the affected fills distinguishable beyond small rounding or tint changes
const minimumFillStep = 6;

async function colorsOf(button: Locator) {
    return button.evaluate((element) => {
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
        const text = paint(style.color);

        const luminance = (color: number[]) => {
            const [red, green, blue] = color.slice(0, 3).map((channel) => {
                const srgb = channel / 255;
                return srgb <= 0.04045
                    ? srgb / 12.92
                    : ((srgb + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05;
        };
        const background = luminance(fill);
        const foreground = luminance(text);
        return {
            fill,
            ratio:
                Math.max(background, foreground) /
                Math.min(background, foreground),
        };
    });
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
                        ),
                    ],
                }),
            );
            // sample the settled palette while the browser supplies the hover and active states
            await page.setContent(
                `<!doctype html><html class="${mode}"><head><style>button { transition: none !important; }</style></head><body>${markup}</body></html>`,
            );

            for (const label of labels) {
                const button = page.getByRole("button", { name: label });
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

                if (
                    mode === "light" &&
                    lightSecondaryFeedbackThemes.includes(theme) &&
                    label.startsWith("Cancel")
                ) {
                    expect
                        .soft(
                            largestChannelChange(resting.fill, hovered.fill),
                            `${label} hover changes the fill`,
                        )
                        .toBeGreaterThanOrEqual(minimumFillStep);
                    expect
                        .soft(
                            largestChannelChange(
                                hovered.fill,
                                pointerPressed.fill,
                            ),
                            `${label} pointer press changes the fill`,
                        )
                        .toBeGreaterThanOrEqual(minimumFillStep);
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
                    label === "Options"
                ) {
                    expect
                        .soft(
                            largestChannelChange(resting.fill, hovered.fill),
                            `${label} hover changes the fill`,
                        )
                        .toBeGreaterThanOrEqual(minimumFillStep);
                }
            }
        });
    }
}
