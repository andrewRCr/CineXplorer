/**
 * IBM Carbon theme adapter
 *
 * maps official IBM Carbon design system tokens to CineXplorer's unified
 * theme vocabulary. Carbon provides the most complete token vocabulary of the
 * adapted design systems, requiring minimal derivation.
 *
 * **design system source:**
 * - package: @carbon/themes v11.0.0
 * - documentation: https://carbondesignsystem.com/elements/color/usage/
 *
 * **elevation strategy:**
 * - primary method: layer progression (background → layer-01 → layer-02 → layer-03)
 * - each layer has distinct color (minimal shadows, color indicates depth)
 * - per-layer border tokens maintain visibility at each elevation
 *
 * **CineXplorer architectural standard:**
 * Carbon's layer-based elevation philosophy serves as the architectural standard
 * for CineXplorer's unified theme system. all themes derive layer colors to match
 * this approach, prioritizing component simplicity and cross-theme consistency.
 *
 * **key advantage:**
 * Carbon's rich official vocabulary requires the LEAST derivation of the other adapted
 * design systems. both dark and light modes use 100% official layer tokens (ADR-008).
 * light mode: adopts Carbon's official alternating pattern (white/gray/white/gray).
 * dark mode: uses Carbon's official progressive pattern (#161616 → #262626 → #393939 → #525252).
 *
 * **critical corrections applied:**
 * - dark mode (G100): border uses border_strong_01 (#6f6f6f) not border_default (#393939 = invisible!)
 * - added layer-03 token (gray-70, #525252) for highest elevation
 * - added per-layer border hierarchy (border-strong-01/02/03, border-subtle-00/02)
 *
 * **token organization:**
 * - section 1: official mappings (with research-driven corrections)
 * - section 2: derived tokens (minimal - only interaction states and shadows)
 * - section 3: CineXplorer extensions (app-specific semantic colors)
 *
 * related: ADR-005 (Unified Theme Adapter Layer), ADR-006 (Layer-Based Elevation Standard).
 */

import { secondaryButtonColors } from "../button-fills";
import type { UnifiedTheme } from "../types";
import {
    carbonStatusColorSteps,
    ibmCarbonPaletteLight,
    ibmCarbonPaletteDark,
} from "../palettes/ibm-carbon";
import { carbonShadows } from "../shadows";
import { createExtensions } from "../extensions";
import { adjustColor, blendColors, deriveInteractionStates } from "../utils";
import { barSurface } from "../bar-surface";
import { fieldTokens } from "../fields";

/**
 * IBM Carbon palette type (light or dark mode)
 */
export type CarbonPalette =
    typeof ibmCarbonPaletteLight | typeof ibmCarbonPaletteDark;

/**
 * create IBM Carbon adapter mapping to unified theme vocabulary.
 *
 * Carbon provides the richest official token vocabulary, requiring minimal
 * derivation compared to Primer and Pajamas.
 *
 * @param mode - color mode (light or dark)
 * @returns UnifiedTheme with all tokens mapped
 *
 * @example
 * ```typescript
 * const lightTheme = createCarbonAdapter('light');
 * const darkTheme = createCarbonAdapter('dark');
 * ```
 */
export function createCarbonAdapter(mode: "light" | "dark"): UnifiedTheme {
    // select palette based on mode
    const palette =
        mode === "light" ? ibmCarbonPaletteLight : ibmCarbonPaletteDark;

    // ===================================================================
    // SECTION 1: OFFICIAL MAPPINGS
    // ===================================================================
    // Carbon provides the most complete official vocabulary. most tokens map
    // directly from Carbon's layer system and border hierarchy.
    //
    // CRITICAL CORRECTION (dark mode G100):
    // - border: border_strong_01 (#6f6f6f) NOT border_default (#393939)
    // - border_default (#393939) matches layer-02 (#393939) = invisible borders!

    // core structure (Carbon's explicit layer system)
    const background = palette.bg_default;
    const foreground = palette.fg_default;
    const layer01 = palette.bg_layer_01; // official: cards, first layer

    // OFFICIAL TOKENS (both modes) - ADR-008: adopt Carbon's alternating pattern for light mode
    // dark mode: progressive lightening (#161616 → #262626 → #393939 → #525252)
    // light mode: alternating (white → gray → white → gray)
    const layer02 = palette.bg_layer_02;
    const layer03 = palette.bg_layer_03;

    // DEPRECATED (ADR-008): previous derived progressive approach for light mode
    // these values attempted universal progressive darkening but failed visual hierarchy requirements.
    // kept for reference:
    //   layer02 (light): adjustColor(palette.bg_layer_01, -12) = ~#e2e2e2
    //   layer03 (light): adjustColor(palette.bg_layer_01, -24) = ~#d0d0d0

    // popover (typically layer-02/03 context)
    const popover = palette.bg_layer_02;
    const popoverForeground = palette.fg_default;

    // border hierarchy (Carbon's official per-layer borders)
    const borderSubtle00 = palette.border_subtle_00; // low-contrast dividers on background/layer-01
    // derive borderSubtle01 as midpoint between subtle00 and subtle02
    // in light mode (alternating): same as subtle00/02
    // in dark mode (progressive): +6.3% from subtle00
    const borderSubtle01 =
        mode === "light"
            ? palette.border_subtle_00
            : adjustColor(palette.border_subtle_00, 6.3);
    const borderSubtle02 = palette.border_subtle_02; // low-contrast dividers on layer-02
    const borderStrong01 = palette.border_strong_01; // accessible borders on layer-01
    const borderStrong02 = palette.border_strong_02; // accessible borders on layer-02
    const borderStrong03 = palette.border_strong_03; // accessible borders on layer-03

    // semantic colors (official Carbon) - ADR-010 compliant mappings
    // IBM Carbon uses a 1-tier unified blue architecture:
    // - brand: BLUE (#0f62fe - IBM brand color)
    // - actions (buttons): BLUE (same as brand)
    // - interactive text (links): BLUE (same as brand)
    // note: same color value, semantically distinct tokens
    //
    // NOTE: all `on-*` tokens follow ADR-011 canonical naming (on-primary, on-secondary, etc.)

    // BRAND: IBM Blue (brand identity color) - ADR-010
    const brand = palette.fg_accent; // IBM Blue (#0f62fe light, #78a9ff dark)

    // PRIMARY: blue background token for action buttons (ADR-010)
    // token type: BACKGROUND (fg_accent used as background)
    // rationale: IBM uses unified blue for everything (brand = actions = links)
    // note: same value as brand and tertiary, but semantically distinct
    const primary = palette.fg_accent; // BLUE (#0f62fe light, #78a9ff dark)
    const onPrimary = palette.fg_onEmphasis;

    // SECONDARY: gray background + mandatory 1px border (ADR-010)
    // token type: BACKGROUND + BORDER
    const secondary = palette.bg_button_secondary;
    const onSecondary =
        mode === "light" ? palette.fg_onEmphasis : palette.fg_default;

    // MUTED: deemphasized, non-interactive
    const muted = palette.bg_layer_01; // use layer-01 for muted
    const onMuted = palette.fg_muted;

    // TERTIARY: blue foreground token for links/interactive text (ADR-010)
    // token type: FOREGROUND (for text, links, icons)
    // rationale: IBM's unified blue philosophy - same color for all interactive elements
    // note: same value as primary and brand, but semantically distinct
    // distinction: tertiary is FOREGROUND (links), primary is BACKGROUND (buttons)
    const tertiary = palette.fg_accent; // BLUE (#0f62fe light, #78a9ff dark)
    const onTertiary = palette.fg_onEmphasis; // rarely used

    // status colors: destructive, success, warning, info (all official Carbon tokens)
    // previous light/dark minimum text contrast: 3.64:1 / 2.20:1
    const destructive =
        mode === "light"
            ? carbonStatusColorSteps.red70
            : carbonStatusColorSteps.red20;
    const onDestructive = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 3.95:1 / 2.90:1
    const success =
        mode === "light"
            ? carbonStatusColorSteps.green70
            : carbonStatusColorSteps.green20;
    const onSuccess = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 1.46:1 / 3.90:1
    const warning =
        mode === "light"
            ? carbonStatusColorSteps.yellow70
            : carbonStatusColorSteps.yellow20;
    const onWarning = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 6.01:1 / 2.16:1
    const info =
        mode === "light" ? palette.fg_info : carbonStatusColorSteps.blue20;
    const onInfo = palette.fg_onEmphasis;

    // shadows (minimal for Carbon - layer colors indicate elevation)
    const shadows = carbonShadows[mode];

    // ===================================================================
    // SECTION 2: DERIVED TOKENS (minimal - Carbon provides most)
    // ===================================================================
    // Carbon provides most tokens officially. only derive interaction states
    // if they're not available in the palette.

    // interaction states: derive hover/selected/active per layer
    // Carbon has official hover states, but we ensure consistency across layers
    const layer01States = deriveInteractionStates(layer01, foreground);
    const layer02States = deriveInteractionStates(layer02, foreground);

    // color-based interaction states (ADR-009): for buttons and semantic colors
    const primaryStates = deriveInteractionStates(primary, onPrimary);
    const secondaryStates = deriveInteractionStates(secondary, onSecondary);

    // tertiary interaction states: for links/interactive text (foreground token)
    // uses color adjustments instead of opacity overlays since tertiary is a text color
    const tertiaryHover = palette.fg_accent_hover; // Carbon provides official hover
    const tertiaryActive = adjustColor(tertiary, mode === "light" ? -10 : 10); // slightly darker/lighter

    // focus ring: use accent color for consistency
    const ring = palette.fg_accent;

    // ===================================================================
    // SECTION 3: CINEXPLORER EXTENSIONS (app-specific)
    // ===================================================================
    // apply centralized CineXplorer extensions adapted to Carbon's neutral,
    // professional aesthetic

    const extensions = createExtensions(
        {
            muted: palette.bg_layer_01,
            mutedForeground: palette.fg_muted,
            secondaryHover: palette.bg_button_secondary_hover,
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
        "bar-surface": barSurface(layer01, mode === "dark" ? 83 : 90),
        popover,
        ...fieldTokens(mode, {
            background,
            layer01,
            layer02,
            layer03,
        }),
        "on-popover": popoverForeground,

        // border hierarchy (mostly official Carbon, subtle01 derived)
        "border-subtle-00": borderSubtle00,
        "border-subtle-01": borderSubtle01,
        "border-subtle-02": borderSubtle02,
        "border-strong-01": borderStrong01,
        "border-strong-02": borderStrong02,
        "border-strong-03": borderStrong03,

        // shadows (conservative - Carbon relies on layers)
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
        brand, // IBM Blue
        "on-brand": onPrimary, // ADR-011: maps to on-primary (brand IS primary blue)
        "button-outline": borderStrong01, // ADR-012: neutral outline (DEFAULT) uses border
        "on-button-outline": foreground, // ADR-012: neutral outline text
        // Carbon's deeper blue keeps the label readable over the hover and press fills
        ...secondaryButtonColors(primary, {
            text: mode === "light" ? palette.fg_info : primary,
        }),
        "button-subtle": secondary, // ADR-012: subtle buttons use secondary color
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
                ? blendColors(primary, onPrimary, 0.05)
                : primaryStates.hover,
        "primary-active":
            mode === "light"
                ? blendColors(primary, onPrimary, 0.065)
                : primaryStates.active,
        // a lighter hover fill keeps the dark button edge visible with a white label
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
