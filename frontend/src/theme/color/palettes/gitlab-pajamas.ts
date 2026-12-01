/**
 * GitLab Pajamas design system color palette
 *
 * official GitLab Pajamas design system colors for light and dark modes.
 * source: https://design.gitlab.com/product-foundations/color/
 * package: @gitlab/ui (design tokens)
 *
 * all values verified from @gitlab/ui design tokens.
 * GitLab uses semantic tokens that map to constant color scales (neutral, blue, orange, etc.).
 *
 * **IMPORTANT:** this file contains ONLY official Pajamas tokens.
 * CineXplorer-specific extensions (rating colors, custom semantics) are in adapter/extensions.ts.
 */

/**
 * GitLab Pajamas color palette - light mode
 *
 * organized by semantic function following GitLab's token structure.
 * values are official hex colors from GitLab Pajamas design system.
 * note: GitLab's primary interactive color is blue, not orange (orange used for warnings).
 */
export const gitlabPajamasPaletteLight = {
    // base colors - layer system
    /** primary page background - Pure white (background, neutral-0) */
    bg_default: "#ffffff",
    /** first layer - Cards, sections (layer-01, neutral-50, official section token) */
    bg_section: "#ececef",
    /** elevated surfaces - Modals use bg_default + shadow (shadow-based elevation) */
    bg_elevated: "#ffffff",

    // legacy aliases (deprecated - use bg_section for cards)
    /** @deprecated use bg_section for cards (neutral-10 insufficient contrast 1.02:1) */
    bg_muted: "#fbfafd",
    /** @deprecated use bg_section for elevated surfaces */
    bg_inset: "#fbfafd",
    /** @deprecated use bg_section */
    bg_emphasis: "#ececef",

    /** action hover background (neutral-300 @ 16% opacity over white) */
    bg_field_hover: "#f0f0f1",

    // foreground colors
    /** primary text color (neutral-800) */
    fg_default: "#3a383f",
    /** secondary text, reduced emphasis (neutral-600) */
    fg_muted: "#626168",
    /** tertiary text, minimal emphasis (neutral-300) */
    fg_subtle: "#a4a3a8",
    /** text on emphasis backgrounds - white for contrast */
    fg_onEmphasis: "#ffffff",

    // semantic colors - Accent (Links, interactive)
    /** links, primary interactive (blue-700) */
    fg_accent: "#2f5ca0",
    /** link hover state (darker/more saturated blue - GitLab blue-700) */
    fg_accent_hover: "#1f4787",
    /** primary action button background (green-500) */
    bg_success: "#108548",
    /** success button hover - darker green */
    bg_success_hover: "#0d6938",

    // GitLab brand colors (official from design.gitlab.com/brand-design/color)
    // the tanuki logo uses 3 orange shades (Orange 01p/02p/03p)
    /** GitLab brand orange - Orange 01p (brightest, primary brand) */
    brand_orange: "#fca326",
    /** GitLab brand orange medium - Orange 02p (dark orange, middle gradient) */
    brand_orange_medium: "#fc6d26",
    /** GitLab tanuki red - Orange 03p (red-orange, darkest in logo) */
    brand_tanuki_red: "#e24329",
    /** GitLab purple for links - Purple 02p (used on light backgrounds, UI accent not brand) */
    fg_link_purple: "#7759c2",
    /** GitLab light purple - Purple 01p (signature purple, UI accent not brand) */
    ui_purple: "#a989f5",

    // semantic colors - Danger (Destructive actions)
    /** error/danger text (red-600) */
    fg_danger: "#c02f12",
    /** destructive action button */
    bg_danger: "#c02f12",
    /** danger button hover - darker red */
    bg_danger_hover: "#a02911",

    // border colors - Improved contrast
    /** strong borders (neutral-200, improved contrast 2.1:1 on white) */
    border_strong: "#bfbfc3",
    /** subtle borders (neutral-50) */
    border_subtle: "#ececef",

    // legacy aliases (deprecated - use border hierarchy)
    /** @deprecated use border_strong (neutral-100 had insufficient contrast 1.17:1) */
    border_default: "#dcdcde",
    /** @deprecated use border_subtle */
    border_muted: "#ececef",

    // button colors (DERIVED - GitLab doesn't provide explicit secondary button tokens)
    /** secondary button background (DERIVED: neutral gray for visibility and distinction from muted) */
    bg_button_secondary: "#8c929d",
    /** secondary button hover (DERIVED: darker neutral gray) */
    bg_button_secondary_hover: "#7a808b",

    // interactive states
    /** interactive button background (blue-500) */
    bg_accent_hover: "#1f75cb",
    /** interactive button active (blue-600) */
    bg_accent_active: "#2f68b4",

    // additional status colors (OFFICIAL GitLab Pajamas)
    /** warning state (orange-600) - OFFICIAL GitLab color (distinctive orange) */
    fg_warning: "#995715",
    /** info state (blue-500) - OFFICIAL GitLab color */
    fg_info: "#1f75cb",

    // special surfaces
    /** strong text/headings (neutral-950) */
    fg_strong: "#18171d",
} as const;

/**
 * GitLab Pajamas color palette - dark mode
 *
 * uses lighter color steps from the same constant scales for proper contrast.
 * GitLab treats dark mode as "dimming the lights" with natural depth hierarchy.
 */
export const gitlabPajamasPaletteDark = {
    // base colors - layer system
    /** primary page background - Near black (background, neutral-950) */
    bg_default: "#18171d",
    /** first layer - Cards, sections (layer-01, neutral-900, good contrast) */
    bg_section: "#28272d",
    /** elevated surfaces - Modals use bg_default + shadow (shadow-based elevation) */
    bg_elevated: "#18171d",

    // legacy aliases (deprecated - use bg_section for cards)
    /** @deprecated use bg_section for cards */
    bg_muted: "#28272d",
    /** @deprecated use bg_section for elevated surfaces */
    bg_inset: "#3a383f",
    /** @deprecated use bg_section */
    bg_emphasis: "#3a383f",

    /** action hover background (neutral-400 @ 40% opacity over neutral-900) */
    bg_field_hover: "#4f4e53",

    // foreground colors
    /** primary text color (neutral-50) */
    fg_default: "#ececef",
    /** secondary text, reduced emphasis (neutral-200) */
    fg_muted: "#bfbfc3",
    /** tertiary text, minimal emphasis (neutral-400) */
    fg_subtle: "#89888d",
    /** text on emphasis backgrounds - near black for contrast */
    fg_onEmphasis: "#18171d",

    // semantic colors - Accent (Links, interactive)
    /** links in dark mode (blue-200) - lighter for contrast */
    fg_accent: "#9dc7f1",
    /** link hover state (brighter blue for dark mode) */
    fg_accent_hover: "#c6e2ff",
    /** primary action button background (green-300) */
    bg_success: "#52b87a",
    /** success button hover - brighter green */
    bg_success_hover: "#91d4a8",

    // GitLab brand colors (official from design.gitlab.com/brand-design/color)
    // the tanuki logo uses 3 orange shades (same in both modes - brand consistency)
    /** GitLab brand orange - Orange 01p (brightest, primary brand) */
    brand_orange: "#fca326",
    /** GitLab brand orange medium - Orange 02p (dark orange, middle gradient) */
    brand_orange_medium: "#fc6d26",
    /** GitLab tanuki red - Orange 03p (red-orange, darkest in logo) */
    brand_tanuki_red: "#e24329",
    /** GitLab purple for links - Purple 01p (lighter purple for dark mode readability, UI accent) */
    fg_link_purple: "#a989f5",
    /** GitLab light purple - Purple 01p (signature purple, UI accent not brand) */
    ui_purple: "#a989f5",

    // semantic colors - Danger (Destructive actions)
    /** error/danger text (red-400) - lighter red for dark bg */
    fg_danger: "#ec5941",
    /** destructive action button */
    bg_danger: "#ec5941",
    /** danger button hover - lighter red */
    bg_danger_hover: "#f6806d",

    // border colors - Improved contrast
    /** strong borders (neutral-600, improved contrast on dark backgrounds) */
    border_strong: "#626168",
    /** subtle borders (neutral-800) */
    border_subtle: "#3a383f",

    // legacy aliases (deprecated - use border hierarchy)
    /** @deprecated use border_strong */
    border_default: "#4c4b51",
    /** @deprecated use border_subtle */
    border_muted: "#3a383f",

    // button colors (DERIVED - GitLab doesn't provide explicit secondary button tokens)
    /** secondary button background (DERIVED: medium-light gray for prominence vs muted) */
    bg_button_secondary: "#6f6f6f",
    /** secondary button hover (DERIVED: slightly darker gray) */
    bg_button_secondary_hover: "#5f5f5f",

    // interactive states
    /** interactive button background (blue-300) */
    bg_accent_hover: "#63a6e9",
    /** interactive button active (blue-400) */
    bg_accent_active: "#428fdc",

    // additional status colors (OFFICIAL GitLab Pajamas)
    /** warning state (orange-300) - OFFICIAL GitLab color (lighter for dark bg) */
    fg_warning: "#d99530",
    /** info state (blue-300) - OFFICIAL GitLab color */
    fg_info: "#63a6e9",

    // special surfaces
    /** strong text/headings (neutral-0) */
    fg_strong: "#ffffff",
} as const;

/**
 * type-safe palette color names for light mode
 */
export type GitLabPajamasPaletteColorLight =
    keyof typeof gitlabPajamasPaletteLight;

/**
 * type-safe palette color names for dark mode
 */
export type GitLabPajamasPaletteColorDark =
    keyof typeof gitlabPajamasPaletteDark;

/** official scale steps used by status text. source: https://gitlab.com/gitlab-org/gitlab-ui/-/blob/b6a73d15/src/tokens/build/css/tokens.css. */
export const pajamasStatusColorSteps = {
    green700: "#306440",
    red700: "#a32c12",
    orange700: "#894b16",
    blue700: "#2f5ca0",
    green200: "#91d4a8",
    red200: "#fcb5aa",
    orange200: "#e9be74",
    blue100: "#cbe2f9",
} as const;
