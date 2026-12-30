/**
 * GitLab Pajamas theme adapter
 *
 * maps official GitLab Pajamas design system tokens to CineXplorer's unified
 * theme vocabulary. uses semantic section tokens for cards and shadow-based
 * elevation for overlays.
 *
 * **design system source:**
 * - package: @gitlab/ui (design tokens)
 * - documentation: https://design.gitlab.com/product-foundations/color/
 *
 * **elevation strategy:**
 * - official Pajamas: shadows (gl-shadow-sm/md/lg for elevation)
 * - CineXplorer: derived layer colors for consistency (Carbon-inspired)
 * - trade-off: simple component code + consistency > design system purity
 *
 * **key correction:**
 * Pajamas uses semantic "section" token (neutral-50) for cards - NOT neutral-10
 * which provides only 1.02:1 contrast. GitLab docs state: "each combination has
 * a **noticeable difference** between border and background."
 *
 * **border philosophy:**
 * Pajamas openly acknowledges "partial support" for WCAG 3:1 non-text contrast.
 * uses subtle borders aesthetically, provides stronger variants for clarity.
 *
 * **token organization:**
 * - section 1: official mappings (with contrast corrections)
 * - section 2: derived tokens (border hierarchy, interaction states, layer-03)
 * - section 3: CineXplorer extensions (app-specific semantic colors)
 *
 * related: ADR-005 (Unified Theme Adapter Layer), ADR-006 (Layer-Based Elevation Standard).
 */

import { secondaryButtonColors } from "../button-fills";
import type { UnifiedTheme } from "../types";
import {
    pajamasStatusColorSteps,
    gitlabPajamasPaletteLight,
    gitlabPajamasPaletteDark,
} from "../palettes/gitlab-pajamas";
import { pajamasShadows } from "../shadows";
import { createExtensions } from "../extensions";
import {
    adjustColor,
    deriveBorderHierarchy,
    blendColors,
    deriveInteractionStates,
} from "../utils";
import { barSurface } from "../bar-surface";
import { fieldTokens } from "../fields";

/**
 * GitLab Pajamas palette type (light or dark mode)
 */
export type PajamasPalette =
    typeof gitlabPajamasPaletteLight | typeof gitlabPajamasPaletteDark;

/**
 * create GitLab Pajamas adapter mapping to unified theme vocabulary.
 *
 * Pajamas uses shadow-based elevation similar to Primer, but with semantic
 * section tokens for structural elements like cards.
 *
 * @param mode - color mode (light or dark)
 * @returns UnifiedTheme with all tokens mapped
 *
 * @example
 * ```typescript
 * const lightTheme = createPajamasAdapter('light');
 * const darkTheme = createPajamasAdapter('dark');
 * ```
 */
export function createPajamasAdapter(mode: "light" | "dark"): UnifiedTheme {
    // select palette based on mode
    const palette =
        mode === "light" ? gitlabPajamasPaletteLight : gitlabPajamasPaletteDark;

    // ===================================================================
    // SECTION 1: OFFICIAL MAPPINGS
    // ===================================================================
    // Pajamas provides semantic section tokens and shadow-based elevation
    //
    // contrast compliance requirements:
    // - card: bg_section (neutral-50) provides sufficient contrast against bg_default
    // - border: border_strong (neutral-200/600) meets WCAG 3:1 minimum for UI components

    // core structure (Pajamas semantic + shadow-based)
    const background = palette.bg_default;
    const foreground = palette.fg_default;
    const layer01 = palette.bg_section; // official: cards use bg_section

    // DERIVED: alternating pattern (ADR-008) - Carbon-inspired for consistency
    // dark mode: progressive lightening (7% adjustment from layer-01)
    // light mode: alternating (bg_default ↔ bg_section pattern)
    const layer02 =
        mode === "light"
            ? palette.bg_default // alternates back to background (white)
            : adjustColor(palette.bg_section, 7); // progressive for dark mode

    // popover (typically layer-02 context with shadow)
    const popover = palette.bg_elevated;
    const popoverForeground = palette.fg_default;

    // border (accessible contrast)
    const borderSubtle00 =
        mode === "light"
            ? "#e1e1e3" // tweaked for WCAG: minimally darker (official #ececef had 1.18:1 visibility, need 1.3:1)
            : palette.border_subtle;
    const borderStrong01 =
        mode === "light"
            ? "#888" // tweaked for WCAG: darker gray (official #bfbfc3 had 1.55:1, need 3:1 for UI)
            : "#707078"; // tweaked for WCAG: lighter gray for dark mode (official #626168 had 2.42:1, need 3:1)

    // semantic colors (official Pajamas) - ADR-010 compliant mappings
    // GitLab Pajamas brand colors per design.gitlab.com/brand-design/color:
    // - brand: 3 ORANGES from tanuki logo (Orange 01p/02p/03p)
    // - actions (buttons): ORANGE 01p (#fca326 brightest orange, matches brand)
    // - interactive text (links): PURPLE (#7759c2 Purple 02p light, #a989f5 Purple 01p dark) - UI accent, NOT brand
    //
    // NOTE: all `on-*` tokens follow ADR-011 canonical naming (on-primary, on-secondary, etc.)

    // BRAND: GitLab brand orange (primary brand color from logo) - ADR-010
    const brand = palette.brand_orange; // ORANGE 01p (#fca326, brightest in logo gradient)

    // BRAND SECONDARY: GitLab medium orange (secondary brand color from logo) - ADR-010
    const brandSecondary = palette.brand_orange_medium; // ORANGE 02p (#fc6d26, middle of logo gradient)

    // BRAND TERTIARY: GitLab tanuki red (darkest in logo gradient) - ADR-010
    const brandTertiary = palette.brand_tanuki_red; // ORANGE 03p (#e24329, tanuki red)

    // PRIMARY: brand orange for action buttons (ADR-010)
    // token type: BACKGROUND (for filled buttons)
    // rationale: light mode uses darkened orange for WCAG compliance, dark mode uses brightest for impact
    const primary =
        mode === "light"
            ? "#b54400" // tweaked for WCAG: darkened orange for outline buttons too (official #fc6d26 had 2.86:1 contrast)
            : palette.brand_orange;
    const onPrimary = palette.fg_onEmphasis;

    // SECONDARY: gray background + mandatory 1px border (ADR-010)
    // token type: BACKGROUND + BORDER
    // uses neutral gray for visibility on light backgrounds
    const secondary =
        mode === "light"
            ? "#5f656f" // tweaked for WCAG: darker neutral gray (official #8c929d had 3.13:1 contrast)
            : "#6b6b6b"; // tweaked for WCAG: minimally darker (official #6f6f6f had 4.26:1 contrast)
    const onSecondary =
        mode === "light"
            ? palette.fg_onEmphasis // light mode: white text on dark gray
            : palette.fg_default; // dark mode: light gray text on dark gray

    // MUTED: deemphasized, non-interactive
    const muted = palette.bg_section; // use section token for muted
    const onMuted = palette.fg_muted;

    // TERTIARY: purple foreground token for links/interactive text (ADR-010)
    // token type: FOREGROUND (for text, links, icons)
    // rationale: GitLab uses purple for links (Purple 02p light, Purple 01p dark)
    // brand-aligned but semantically distinct from brand token
    // distinction: tertiary is FOREGROUND (links), primary is BACKGROUND (buttons)
    const tertiary =
        mode === "light"
            ? "#7557c0" // tweaked for WCAG: minimally darker (official #7759c2 had 4.46:1, just needs 4.5:1)
            : "#ac8ef7"; // tweaked for WCAG: minimally lighter (official #a989f5 had 4.48:1 on layer-02, just needs 4.5:1)
    const onTertiary = palette.fg_onEmphasis; // rarely used

    // status colors: destructive, success, warning, info (official GitLab tokens)
    // previous light/dark minimum text contrast: 4.07:1 / 2.46:1
    const destructive =
        mode === "light"
            ? pajamasStatusColorSteps.red700
            : pajamasStatusColorSteps.red200;
    const onDestructive = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 3.53:1 / 3.38:1
    const success =
        mode === "light"
            ? pajamasStatusColorSteps.green700
            : pajamasStatusColorSteps.green200;
    const onSuccess = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 4.20:1 / 3.31:1
    const warning =
        mode === "light"
            ? pajamasStatusColorSteps.orange700
            : pajamasStatusColorSteps.orange200;
    const onWarning = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 3.53:1 / 3.26:1
    const info =
        mode === "light"
            ? pajamasStatusColorSteps.blue700
            : pajamasStatusColorSteps.blue100;
    const onInfo = palette.fg_onEmphasis;

    // shadows (official Pajamas gl-shadow values)
    const shadows = pajamasShadows[mode];

    // ===================================================================
    // SECTION 2: DERIVED TOKENS (for cross-theme consistency)
    // ===================================================================
    // Pajamas lacks per-layer border hierarchy and layer-03. derive these
    // for consistency with unified vocabulary.

    // DERIVED: layer-03 alternates again (ADR-008)
    // dark mode: progressive lightening continues from layer-02
    // light mode: alternates back to gray (same as layer-01)
    const layer03 =
        mode === "light"
            ? palette.bg_section // alternates back to gray (matches layer-01)
            : adjustColor(layer02, 7); // progressive for dark mode

    // border hierarchy: Pajamas provides two border colors (subtle + strong)
    // derivation: generate per-layer borders following Carbon's architectural pattern
    // - light mode (alternating layers): 2 distinct values (subtle + strong)
    // - dark mode (progressive layers): 5 distinct values (progressive lightening)
    const borderHierarchy = deriveBorderHierarchy(
        borderSubtle00, // use adjusted subtle base
        borderStrong01, // use adjusted strong base
        mode === "light" ? "alternating" : "progressive", // pattern selection per ADR-008
    );
    const borderSubtle01 = borderHierarchy.subtle01; // same as subtle00 (light) or +6.3% (dark)
    const borderSubtle02 = borderHierarchy.subtle02; // same as subtle00 (light) or +12.6% (dark)
    const borderStrong02 = borderHierarchy.strong02; // same as strong01 (light) or +20.8% (dark)
    const borderStrong03 = borderHierarchy.strong03; // same as strong01 (light) or +23.7% compound (dark)

    // interaction states: derive hover/selected/active per layer
    const layer01States = deriveInteractionStates(layer01, foreground);
    const layer02States = deriveInteractionStates(layer02, foreground);

    // override layer-hover-01 for light mode to meet WCAG with muted text
    if (mode === "light") {
        layer01States.hover = "#dedde2"; // tweaked for WCAG: lighter for better contrast with dark muted text (derived #d7d6da had 4.23:1)
    }

    // color-based interaction states (ADR-009): for buttons and semantic colors
    const primaryStates = deriveInteractionStates(primary, onPrimary);
    const secondaryStates = deriveInteractionStates(secondary, onSecondary);

    // tertiary interaction states: for links/interactive text (foreground token)
    const tertiaryHover = adjustColor(tertiary, mode === "light" ? -10 : 15); // slightly darker/lighter
    const tertiaryActive = adjustColor(tertiary, mode === "light" ? -15 : 10); // more pronounced

    // focus ring: use tertiary (link purple) for thematic consistency (ADR-015)
    // per ADR-015: ring token maps to tertiary to maintain visual consistency
    // across all focus indicators within each theme
    const ring = palette.fg_link_purple;

    // ===================================================================
    // SECTION 3: CINEXPLORER EXTENSIONS (app-specific)
    // ===================================================================
    // apply centralized CineXplorer extensions adapted to Pajamas' clean,
    // semantic aesthetic

    const extensions = createExtensions(
        {
            muted: palette.bg_section,
            mutedForeground: palette.fg_muted,
            secondaryHover:
                mode === "light"
                    ? "#6f757d" // tweaked for WCAG: darker for drag-active (official #7a808b had 3.97:1)
                    : palette.bg_button_secondary_hover,
        },
        mode,
    );

    // ===================================================================
    // UNIFIED THEME ASSEMBLY
    // ===================================================================

    return {
        // core structure
        background,
        foreground,
        "layer-01": layer01,
        "layer-02": layer02,
        "layer-03": layer03,
        "bar-surface": barSurface(layer01, mode === "dark" ? 87 : 89),
        popover,
        ...fieldTokens(mode, {
            background,
            layer01,
            layer02,
            layer03,
        }),
        "on-popover": popoverForeground,

        // border hierarchy (derived for consistency)
        "border-subtle-00": borderSubtle00,
        "border-subtle-01": borderSubtle01,
        "border-subtle-02": borderSubtle02,
        "border-strong-01": borderStrong01,
        "border-strong-02": borderStrong02,
        "border-strong-03": borderStrong03,

        // shadows (official Pajamas gl-shadow values)
        "shadow-sm": shadows.sm,
        "shadow-md": shadows.md,
        "shadow-lg": shadows.lg,

        // overlay tokens
        backdrop: "rgba(0, 0, 0, 0.7)",
        "on-backdrop": "#ffffff",

        // interaction states (derived)
        "layer-hover-01": layer01States.hover,
        "layer-hover-02": layer02States.hover,
        "layer-selected-01": layer01States.selected,
        "layer-selected-02": layer02States.selected,
        "layer-active-01": layer01States.active,
        "layer-active-02": layer02States.active,

        // semantic colors (ADR-010 + ADR-011 compliant)
        brand, // GitLab brand orange (Orange 01p, brightest)
        "on-brand": onPrimary, // ADR-011: white text on orange background
        brandSecondary, // GitLab medium orange (Orange 02p, middle gradient)
        "on-brandSecondary": onPrimary, // ADR-011: white text on orange background
        brandTertiary, // GitLab tanuki red (Orange 03p, darkest in logo)
        "on-brandTertiary": onPrimary, // ADR-011: white text on tanuki red background
        "button-outline": borderStrong01, // ADR-012: neutral outline (DEFAULT) uses border
        "on-button-outline": foreground, // ADR-012: neutral outline text
        ...secondaryButtonColors(primary, {
            text:
                mode === "light" ? pajamasStatusColorSteps.orange700 : primary,
        }),
        // carry the dark subtle button edge over both the page and layer-01
        "button-subtle": mode === "dark" ? "#717171" : secondary,
        "on-button-subtle": mode === "dark" ? "#ffffff" : onSecondary,
        primary,
        "on-primary": onPrimary, // ADR-011: canonical naming
        secondary,
        "on-secondary": onSecondary, // ADR-011: canonical naming
        muted,
        "on-muted": onMuted, // ADR-011: canonical naming
        tertiary,
        "on-tertiary": onTertiary, // ADR-011: canonical naming

        // interaction state tokens (ADR-009)
        "primary-hover":
            mode === "light"
                ? blendColors(primary, onPrimary, 0.105)
                : primaryStates.hover,
        "primary-active":
            mode === "light"
                ? blendColors(primary, onPrimary, 0.113)
                : primaryStates.active,
        "secondary-hover": mode === "dark" ? "#767676" : secondaryStates.hover,
        "secondary-active": secondaryStates.active,
        "tertiary-hover": tertiaryHover,
        "tertiary-active": tertiaryActive,

        destructive,
        "on-destructive": onDestructive, // ADR-011: canonical naming
        success,
        "on-success": onSuccess, // ADR-011: canonical naming
        warning,
        "on-warning": onWarning, // ADR-011: canonical naming
        info,
        "on-info": onInfo, // ADR-011: canonical naming

        // CineXplorer extensions
        "imdb-gold": extensions["imdb-gold"],
        badge: extensions.badge,
        "on-badge": extensions["on-badge"],
        "drag-active": extensions["drag-active"],
        "drop-zone": extensions["drop-zone"],
        "beam-red": extensions["beam-red"],
        "beam-green": extensions["beam-green"],
        "beam-blue": extensions["beam-blue"],

        // UI elements
        ring,
    };
}
