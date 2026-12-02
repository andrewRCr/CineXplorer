/**
 * CineXplorer original color palette (dark mode only)
 *
 * @deprecated REFERENCE ONLY - DO NOT IMPORT OR USE IN APPLICATION CODE.
 *
 * this palette is preserved for historical reference during future custom theme development.
 * the application uses its own default Marquee palette beside four adapted design systems
 * (GitHub Primer, IBM Carbon, GitLab Pajamas, Material Design 3), mapped to semantic tokens.
 *
 * this palette documents the colors that were actually in use in the original
 * theme system before migration to semantic tokens. unused colors (gradients,
 * nearBlack, customGrayBorder) have been excluded.
 */

/**
 * original CineXplorer color palette - dark mode only.
 * colors organized by usage category for easy reference.
 *
 * @deprecated DO NOT USE - Reference only. import from design system palettes instead.
 */
export const cinexplorerOriginalPalette = {
    // ===================================================================
    // BASE COLORS
    // ===================================================================

    /** pure white - Used for primary text and some borders */
    white: "#FFFFFF",

    /** pure black - Used sparingly in specific components */
    black: "#000000",

    // ===================================================================
    // GRAY SCALE (Chakra UI grays)
    // ===================================================================

    /** light gray - Used for muted/secondary text */
    gray_200: "#E2E8F0",

    /** medium-light gray - Used for muted text (text.muted) */
    gray_300: "#CBD5E0",

    /** medium gray - Used for secondary text (text.secondary) */
    gray_400: "#A0AEC0",

    /** medium-dark gray - Used for subtle borders and info text */
    gray_500: "#718096",

    /** dark gray - Used for separators and borders */
    gray_700: "#4A5568",

    // ===================================================================
    // DARK BACKGROUNDS (Custom Dark Surfaces)
    // ===================================================================

    /** Discord-inspired dark - Primary background color */
    discord_dark: "#23272f",

    /** Chakra gray 900 - Used for sub-items, hover, and selected states */
    chakra_gray_900: "#1a202c",

    /** Tailwind zinc 900 - Used for navigation surfaces and skeletons */
    tailwind_zinc_900: "#18181b",

    // ===================================================================
    // ACCENT COLORS (Blue)
    // ===================================================================

    /** primary blue - Used for primary accent color */
    blue_500: "#3182CE",

    /** dark blue - Used for secondary accent */
    blue_700: "#2C5282",

    /** light blue - Used for highlights */
    blue_63b3ed: "#63b3ed",

    /** medium blue - Used for links */
    blue_4299e1: "#4299e1",

    // ===================================================================
    // STATUS COLORS
    // ===================================================================

    // error colors
    /** error text color */
    red_500: "#E53E3E",

    /** error border (light pink) */
    error_border: "#fed7d7",

    // success colors
    /** success text color */
    success_green: "#48bb78",

    /** dark success text color */
    success_green_dark: "#2f855a",

    /** success border (light green) */
    success_border: "#c6f6d5",

    // ===================================================================
    // TAG COLORS
    // ===================================================================

    /** teal tag color */
    teal: "#38B2AC",

    /** purple tag color */
    purple: "#805AD5",
} as const;

/**
 * type-safe palette color names.
 * use for referencing palette colors with TypeScript autocomplete.
 *
 * @deprecated DO NOT USE - Reference only. use design system token types instead.
 */
export type CinexplorerOriginalColor = keyof typeof cinexplorerOriginalPalette;

/**
 * USAGE NOTES:
 *
 * this palette is preserved as a reference for future custom theme development.
 * it documents the actual colors that were in use before semantic token migration.
 *
 * colors NOT included (were defined but unused):
 * - nearBlack (#0d0e0e) - No usage found
 * - gradientGrayLeft, gradientGrayCentered, gradientNavy - No usage found
 * - customGrayBorder (#718096) - Duplicate of gray_500, not referenced
 *
 * when developing a custom CineXplorer theme in the future, this palette can serve
 * as a starting point for color inspiration or as a fallback reference.
 *
 * current theme system uses GitHub Primer colors mapped to semantic tokens.
 */
