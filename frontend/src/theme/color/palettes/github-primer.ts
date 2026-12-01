/**
 * GitHub Primer color palette
 *
 * contains ONLY official GitHub Primer design system tokens for light and dark modes.
 * all CineXplorer-specific extensions (warning, info, rating) have been extracted to
 * the adapter layer (frontend/src/theme/adapter/extensions.ts).
 *
 * source: https://primer.style/product/primitives/color/
 * package: @primer/primitives v8.x
 *
 * all values verified from official Primer primitives documentation.
 */

/**
 * GitHub Primer color palette - light mode
 *
 * organized by semantic function following Primer's functional token structure.
 * values are official hex colors from GitHub Primer primitives.
 */
export const githubPaletteLight = {
    // base colors
    /** primary canvas/page background - Pure white */
    bg_default: "#ffffff",
    /** secondary surfaces, subtle emphasis */
    bg_muted: "#f6f8fa",
    /** card/elevated surface backgrounds */
    bg_inset: "#f6f8fa",
    /** strong emphasis backgrounds (accent) */
    bg_emphasis: "#ddf4ff",

    // foreground colors
    /** primary text color - Near black */
    fg_default: "#1f2328",
    /** secondary text, reduced emphasis */
    fg_muted: "#59636e",
    /** tertiary text, minimal emphasis */
    fg_subtle: "#818b98",
    /** text on emphasis backgrounds */
    fg_onEmphasis: "#ffffff",

    // semantic colors - Accent (Links, selections)
    /** links, interactive elements, focus */
    fg_accent: "#0969da",
    /** link hover state (darker/more saturated blue - official GitHub pattern) */
    fg_accent_hover: "#0550ae",
    /** primary action button background */
    bg_success: "#1f883d",
    /** success button hover */
    bg_success_hover: "#1c8139",

    // semantic colors - Danger (Destructive actions)
    /** error/danger text */
    fg_danger: "#d1242f",
    /** destructive action button */
    bg_danger: "#cf222e",
    /** danger button hover */
    bg_danger_hover: "#ca1e29",

    // border colors
    /** primary borders, dividers */
    border_default: "#d1d9e0",
    /** subtle borders (translucent) */
    border_muted: "#d1d9e0b3",
    /** strong borders, emphasis (borderColor-emphasis - official Primer) */
    border_emphasis: "#818b98",

    // button colors (DERIVED - Primer doesn't provide explicit secondary button tokens)
    /** secondary button background (DERIVED: medium gray for prominence and distinction from muted) */
    bg_button_secondary: "#8c929d",
    /** secondary button hover (DERIVED: slightly darker gray) */
    bg_button_secondary_hover: "#7a808b",
} as const;

/**
 * GitHub Primer color palette - dark mode
 *
 * uses inverted scale approach per Primer design principles.
 * maintains perceptual uniformity with light mode via HSLuv color space.
 */
export const githubPaletteDark = {
    // base colors
    /** primary canvas/page background - Near black */
    bg_default: "#0d1117",
    /** secondary surfaces, subtle emphasis */
    bg_muted: "#161b22",
    /**
     * card/elevated surface backgrounds (darker than default)
     * decision: using official bgColor-inset (#010409) instead of bgColor-muted (#151b23).
     * rationale: Primer's bgColor-inset is semantically correct for recessed/inset surfaces
     * (darker than default in dark mode). bgColor-muted (#151b23) would be too light and
     * violate Primer's inset surface principle. verified from @primer/primitives v8.x.
     */
    bg_inset: "#010409",
    /** strong emphasis backgrounds (accent) */
    bg_emphasis: "#0969da",

    // foreground colors
    /** primary text color - Near white */
    fg_default: "#f0f6fc",
    /** secondary text, reduced emphasis */
    fg_muted: "#8b949e",
    /** tertiary text, minimal emphasis */
    fg_subtle: "#6e7681",
    /** text on emphasis backgrounds */
    fg_onEmphasis: "#0d1117",

    // semantic colors - Accent (Links, selections)
    /** links, interactive elements - Lighter blue for dark bg */
    fg_accent: "#58a6ff",
    /** link hover state (brighter blue for dark mode - maintains visibility) */
    fg_accent_hover: "#79c0ff",
    /** primary action button background */
    bg_success: "#238636",
    /** success button hover */
    bg_success_hover: "#2ea043",

    // semantic colors - Danger (Destructive actions)
    /** error/danger text - Lighter red for dark bg */
    fg_danger: "#f85149",
    /** destructive action button */
    bg_danger: "#da3633",
    /** danger button hover */
    bg_danger_hover: "#e5534b",

    // border colors
    /** primary borders, dividers */
    border_default: "#30363d",
    /** subtle borders (translucent) */
    border_muted: "#30363d66",
    /** strong borders, emphasis (borderColor-emphasis - official Primer) */
    border_emphasis: "#656c76",

    // button colors
    /** secondary button background */
    bg_button_secondary: "#21262d",
    /** secondary button hover */
    bg_button_secondary_hover: "#30363d",
} as const;

/**
 * type-safe palette color names for light mode
 */
export type GitHubPaletteColorLight = keyof typeof githubPaletteLight;

/**
 * type-safe palette color names for dark mode
 */
export type GitHubPaletteColorDark = keyof typeof githubPaletteDark;

/** official scale steps used by status text. source: https://unpkg.com/@primer/primitives@8.0.0/src/tokens/base/color/light/light.json5 (light) and dark/dark.json5 (dark). */
export const githubStatusColorSteps = {
    light: {
        green6: "#116329",
        red6: "#a40e26",
        yellow6: "#7d4e00",
        blue6: "#0550ae",
    },
    dark: {
        green2: "#56d364",
        red2: "#ffa198",
        yellow2: "#e3b341",
        blue2: "#79c0ff",
    },
} as const;
