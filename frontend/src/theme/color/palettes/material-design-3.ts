/**
 * Material Design 3 color palette (baseline static)
 *
 * contains official Material Design 3 baseline tokens and named Material color-scale steps.
 * all CineXplorer-specific extensions (rating, badges, etc.) are handled in the adapter layer.
 *
 * source: https://m3.material.io/styles/color/static/baseline
 * package: Material Design 3 (baseline static palette)
 *
 * all values verified from official Material Design 3 documentation.
 *
 * note: Material Design 3 baseline does not include success/warning/info colors.
 * these will be derived in the adapter using industry-standard conventions.
 */

/**
 * Material Design 3 color palette - light mode
 *
 * organized by semantic role following Material's token structure.
 * values are official hex colors from Material Design 3 baseline.
 */
export const materialPaletteLight = {
    // primary colors (Purple - Material's signature color)
    /** primary brand color - Used for FABs, prominent buttons */
    primary: "#6750A4",
    /** text/icons on primary color surfaces */
    onPrimary: "#FFFFFF",

    // secondary colors (Gray-purple)
    /** secondary actions, less prominent components */
    secondary: "#625B71",
    /** text/icons on secondary color surfaces */
    onSecondary: "#FFFFFF",

    // tertiary colors (Maroon)
    /** tertiary accent for contrasting accents */
    tertiary: "#7D5260",
    /** text/icons on tertiary color surfaces */
    onTertiary: "#FFFFFF",

    // error colors
    /** error states, destructive actions */
    error: "#B3261E",
    /** text/icons on error color surfaces */
    onError: "#FFFFFF",

    // surface colors (6-tier elevation system)
    /** lowest surface - Page background */
    surfaceContainerLowest: "#FFFFFF",
    /** default surface - Cards, sheets, menus */
    surface: "#FEF7FF",
    /** mid-elevation surface container */
    surfaceContainer: "#F3EDF7",
    /** high-elevation surface container */
    surfaceContainerHigh: "#ECE6F0",
    /** highest-elevation surface container (unused in initial mapping) */
    surfaceContainerHighest: "#E6E0E9",
    /** surface variant - For active/inactive states */
    surfaceVariant: "#E7E0EC",

    // surface text colors
    /** primary text on surfaces */
    onSurface: "#1D1B20",
    /** text/icons for active/inactive component states */
    onSurfaceVariant: "#49454F",

    // outline/border colors
    /** standard borders - "Subtle color used for boundaries" */
    outline: "#79747E",
    /** lower-contrast borders - Used where 3:1 contrast not required */
    outlineVariant: "#CAC4D0",
} as const;

/**
 * Material Design 3 color palette - dark mode
 *
 * dark theme optimized for low-light environments.
 * maintains semantic parity with light mode.
 */
export const materialPaletteDark = {
    // primary colors (Purple - lighter in dark mode)
    /** primary brand color - Lighter purple for dark backgrounds */
    primary: "#D0BCFF",
    /** text/icons on primary color surfaces */
    onPrimary: "#381E72",

    // secondary colors (Gray-purple - lighter in dark mode)
    /** secondary actions, less prominent components */
    secondary: "#CCC2DC",
    /** text/icons on secondary color surfaces */
    onSecondary: "#332D41",

    // tertiary colors (Pink - lighter in dark mode)
    /** tertiary accent for contrasting accents */
    tertiary: "#EFB8C8",
    /** text/icons on tertiary color surfaces */
    onTertiary: "#492532",

    // error colors (Pink-red - lighter in dark mode)
    /** error states, destructive actions */
    error: "#F2B8B5",
    /** text/icons on error color surfaces */
    onError: "#601410",

    // surface colors (6-tier elevation system - darker base)
    /** lowest surface - Page background (near black) */
    surfaceContainerLowest: "#0F0D13",
    /** default surface - Cards, sheets, menus */
    surface: "#141218",
    /** mid-elevation surface container */
    surfaceContainer: "#211F26",
    /** high-elevation surface container */
    surfaceContainerHigh: "#2B2930",
    /** highest-elevation surface container (unused in initial mapping) */
    surfaceContainerHighest: "#36343B",
    /** surface variant - For active/inactive states */
    surfaceVariant: "#49454F",

    // surface text colors
    /** primary text on surfaces */
    onSurface: "#E6E0E9",
    /** text/icons for active/inactive component states */
    onSurfaceVariant: "#CAC4D0",

    // outline/border colors
    /** standard borders - Higher contrast for dark mode */
    outline: "#938F99",
    /** lower-contrast borders - Mid-tone gray in dark mode */
    outlineVariant: "#49454F",
} as const;

export type MaterialPalette = typeof materialPaletteLight;

/** official scale steps used by status text. source: https://github.com/material-components/material-components-web/blob/master/packages/mdc-theme/_color-palette.scss */
// baseline error steps: https://github.com/material-components/material-components-web/blob/master/packages/mdc-tokens/v0_161/_md-ref-palette.scss
export const materialStatusColorSteps = {
    green900: "#1b5e20",
    error30: "#8c1d18",
    blue900: "#0d47a1",
    green300: "#81c784",
    blue300: "#64b5f6",
} as const;
