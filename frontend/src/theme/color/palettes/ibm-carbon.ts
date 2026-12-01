/**
 * IBM Carbon Design System color palette
 *
 * official IBM Carbon Design System colors for light and dark modes.
 * source: https://carbondesignsystem.com/guidelines/color/overview/
 * package: @carbon/themes v11.0.0
 *
 * all values verified from official Carbon v11.0.0 design tokens.
 * Carbon uses a 3-layer system with semantic token names that map to the IBM Design Language color scale.
 *
 * **IMPORTANT:** this file contains ONLY official Carbon tokens.
 * CineXplorer-specific extensions (rating colors, custom semantics) are in adapter/extensions.ts.
 */

/**
 * IBM Carbon color palette - light mode (White theme)
 *
 * organized by semantic function following Carbon's token structure.
 * values are official hex colors from IBM Carbon Design System v11.0.0.
 */
export const ibmCarbonPaletteLight = {
    // base colors - Layer System
    /** primary page background - Pure white (background) */
    bg_default: "#ffffff",
    /** first layer - Cards, panels (layer-01, gray-10) */
    bg_layer_01: "#f4f4f4",
    /** second layer - Modals, elevated surfaces (layer-02, alternates to white) */
    bg_layer_02: "#ffffff",
    /** third layer - Highest elevation, dropdowns over modals (layer-03, gray-10) */
    bg_layer_03: "#f4f4f4",

    // legacy aliases (deprecated - use bg_layer_* tokens)
    /** @deprecated use bg_layer_01 */
    bg_muted: "#f4f4f4",
    /** @deprecated use bg_layer_02 */
    bg_inset: "#ffffff",

    /** selected state backgrounds */
    bg_emphasis: "#e0e0e0",
    /** field/layer hover state (field-01-hover, gray10Hover) */
    bg_field_hover: "#e8e8e8",

    // foreground colors
    /** primary text color (text-01) - Near black */
    fg_default: "#161616",
    /** secondary text, reduced emphasis (text-02) */
    fg_muted: "#525252",
    /** tertiary text, minimal emphasis (text-03) */
    fg_subtle: "#a8a8a8",
    /** text on emphasis backgrounds - white for contrast */
    fg_onEmphasis: "#ffffff",

    // semantic colors - Accent (Links, interactive)
    /** links, primary interactive (interactive-01, blue-60) */
    fg_accent: "#0f62fe",
    /** link hover state (blue-70 - darker/more saturated, official Carbon hover) */
    fg_accent_hover: "#0353e9",
    /** primary action button background */
    bg_success: "#24a148",
    /** success button hover - darker green */
    bg_success_hover: "#1f8139",

    // semantic colors - Danger (Destructive actions)
    /** error/danger text (support-01) */
    fg_danger: "#da1e28",
    /** destructive action button */
    bg_danger: "#da1e28",
    /** danger button hover (hover-danger) */
    bg_danger_hover: "#ba1b23",

    // border colors - Hierarchy
    /** subtle borders on background/layer-01 (border-subtle-00, gray-20) */
    border_subtle_00: "#e0e0e0",
    /** subtle borders on layer-02 (border-subtle-02, gray-20) */
    border_subtle_02: "#e0e0e0",
    /** strong borders on layer-01 (border-strong-01, gray-50) */
    border_strong_01: "#8d8d8d",
    /** strong borders on layer-02 (border-strong-02, gray-50) */
    border_strong_02: "#8d8d8d",
    /** strong borders on layer-03 (border-strong-03, gray-50) */
    border_strong_03: "#8d8d8d",

    // legacy aliases (deprecated - use border hierarchy tokens)
    /** @deprecated use border_subtle_00 */
    border_default: "#e0e0e0",
    /** @deprecated use border_strong_01/02/03 */
    border_muted: "#8d8d8d",

    // button colors
    /** secondary button background (interactive-02) */
    bg_button_secondary: "#393939",
    /** secondary button hover (hover-secondary) */
    bg_button_secondary_hover: "#4c4c4c",

    // interactive states
    /** primary hover state (hover-primary, blue-70) */
    bg_accent_hover: "#0353e9",
    /** primary active state (active-primary, blue-80) */
    bg_accent_active: "#002d9c",

    // additional status colors (OFFICIAL Carbon)
    /** warning state (support-03) - OFFICIAL Carbon color */
    fg_warning: "#f1c21b",
    /** info state (support-04) - OFFICIAL Carbon color */
    fg_info: "#0043ce",
} as const;

/**
 * IBM Carbon color palette - dark mode (G100 theme)
 *
 * uses Carbon's darkest theme (g100) with inverted scale for proper depth hierarchy.
 * maintains IBM's strict accessibility standards (WCAG AA).
 */
export const ibmCarbonPaletteDark = {
    // base colors - Layer System
    /** primary page background - Near black (background, gray-100) */
    bg_default: "#161616",
    /** first layer - Cards, panels (layer-01, gray-90) */
    bg_layer_01: "#262626",
    /** second layer - Modals, elevated surfaces (layer-02, gray-80) */
    bg_layer_02: "#393939",
    /** third layer - Highest elevation, dropdowns over modals (layer-03, gray-70) */
    bg_layer_03: "#525252",

    // legacy aliases (deprecated - use bg_layer_* tokens)
    /** @deprecated use bg_layer_01 */
    bg_muted: "#262626",
    /** @deprecated use bg_layer_02 */
    bg_inset: "#393939",

    /** selected state backgrounds */
    bg_emphasis: "#393939",
    /** field/layer hover state (field-01-hover, gray90Hover) */
    bg_field_hover: "#333333",

    // foreground colors
    /** primary text color (text-01) - Near white */
    fg_default: "#f4f4f4",
    /** secondary text, reduced emphasis (text-02) */
    fg_muted: "#c6c6c6",
    /** tertiary text, minimal emphasis (text-03) */
    fg_subtle: "#6f6f6f",
    /** text on emphasis backgrounds - black for contrast */
    fg_onEmphasis: "#161616",

    // semantic colors - Accent (Links, interactive)
    /** links in dark mode (link-01, blue-40) - lighter for contrast */
    fg_accent: "#78a9ff",
    /** link hover state (blue-30 - brighter for dark mode visibility) */
    fg_accent_hover: "#a6c8ff",
    /** primary action button background (blue-60 - same as light) */
    bg_success: "#42be65",
    /** success button hover - brighter green for dark bg */
    bg_success_hover: "#24a148",

    // semantic colors - Danger (Destructive actions)
    /** error/danger text (support-01 dark) - lighter red */
    fg_danger: "#fa4d56",
    /** destructive action button */
    bg_danger: "#fa4d56",
    /** danger button hover (hover-danger) */
    bg_danger_hover: "#ba1b23",

    // border colors - Hierarchy (CRITICAL FIX: #393939 borders invisible on layer-02!)
    /** subtle borders on background/layer-01 (border-subtle-00, gray-80) */
    border_subtle_00: "#393939",
    /** subtle borders on layer-02 (border-subtle-02, gray-70) */
    border_subtle_02: "#525252",
    /** strong borders on layer-01 (border-strong-01, gray-60) - VISIBLE on #262626 */
    border_strong_01: "#6f6f6f",
    /** strong borders on layer-02 (border-strong-02, gray-50) - VISIBLE on #393939 */
    border_strong_02: "#8d8d8d",
    /** strong borders on layer-03 (border-strong-03, gray-40) - VISIBLE on #525252 */
    border_strong_03: "#a8a8a8",

    // legacy aliases (deprecated - use border hierarchy tokens)
    /** @deprecated use border_subtle_00 */
    border_default: "#393939",
    /** @deprecated use border_strong_01 */
    border_muted: "#6f6f6f",

    // button colors
    /** secondary button background (interactive-02) */
    bg_button_secondary: "#6f6f6f",
    /** secondary button hover (hover-secondary) */
    bg_button_secondary_hover: "#606060",

    // interactive states
    /** primary hover state (hover-primary, blue-70) */
    bg_accent_hover: "#0353e9",
    /** primary active state (active-primary, blue-80) */
    bg_accent_active: "#002d9c",

    // additional status colors (OFFICIAL Carbon)
    /** warning state (support-03) - OFFICIAL Carbon color (same in dark) */
    fg_warning: "#f1c21b",
    /** info state (support-04, blue-50) - OFFICIAL Carbon color (lighter blue for dark) */
    fg_info: "#4589ff",
} as const;

/**
 * type-safe palette color names for light mode
 */
export type IBMCarbonPaletteColorLight = keyof typeof ibmCarbonPaletteLight;

/**
 * type-safe palette color names for dark mode
 */
export type IBMCarbonPaletteColorDark = keyof typeof ibmCarbonPaletteDark;

/** official scale steps used by status text. source: https://unpkg.com/@carbon/colors@11.0.0/index.scss */
export const carbonStatusColorSteps = {
    green70: "#0e6027",
    red70: "#a2191f",
    yellow70: "#684e00",
    green20: "#a7f0ba",
    red20: "#ffd7d9",
    yellow20: "#fddc69",
    blue20: "#d0e2ff",
} as const;
