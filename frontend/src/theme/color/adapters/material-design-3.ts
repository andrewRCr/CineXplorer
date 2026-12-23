/**
 * Material Design 3 theme adapter (baseline static)
 *
 * maps official Material Design 3 baseline tokens to CineXplorer's unified
 * theme vocabulary. Material uses a 3-tier color architecture similar to GitLab:
 * - brand: purple (Material's signature primary color)
 * - primary: purple (filled button backgrounds)
 * - tertiary: maroon (contrasting accent for links/interactive text)
 *
 * **design system source:**
 * - documentation: https://m3.material.io/styles/color/static/baseline
 * - package: Material Design 3 (baseline static palette)
 *
 * **elevation strategy:**
 * - Material uses a 6-tier surface elevation system (surface-container-lowest → highest)
 * - we map 4 of the 6 tiers to our layer-01/02/03 system for optimal contrast
 * - elevation communicated through surface color progression (no shadows in baseline)
 *
 * **token organization:**
 * - section 1: official mappings from Material baseline
 * - section 2: derived tokens (borders, interaction states, shadows)
 * - section 3: CineXplorer extensions (app-specific semantic colors)
 *
 * related: ADR-010 (Primary/Secondary/Tertiary hierarchy).
 */

import type { UnifiedTheme } from "../types";
import {
    materialStatusColorSteps,
    materialPaletteLight,
    materialPaletteDark,
} from "../palettes/material-design-3";
import { createExtensions } from "../extensions";
import {
    adjustColor,
    deriveBorderHierarchy,
    deriveInteractionStates,
} from "../utils";
import { barSurface } from "../bar-surface";
import { fieldTokens } from "../fields";

/**
 * Material Design 3 palette type (light or dark mode)
 */
export type MaterialPalette =
    typeof materialPaletteLight | typeof materialPaletteDark;

/**
 * create Material Design 3 adapter mapping to unified theme vocabulary
 *
 * @param mode - color mode (light or dark)
 * @returns UnifiedTheme with all tokens mapped
 *
 * @example
 * ```typescript
 * const lightTheme = createMaterialAdapter('light');
 * const darkTheme = createMaterialAdapter('dark');
 * ```
 */
export function createMaterialAdapter(mode: "light" | "dark"): UnifiedTheme {
    // select palette based on mode
    const palette =
        mode === "light" ? materialPaletteLight : materialPaletteDark;

    // ===================================================================
    // SECTION 1: OFFICIAL MAPPINGS (Material baseline)
    // ===================================================================
    // Material Design 3 provides a 6-tier surface elevation system
    //
    // OFFICIAL PROGRESSIVE PATTERN (Material Design 3 specification):
    // light: #FFFFFF → #FEF7FF → #F3EDF7 → #ECE6F0 → #E6E0E9 → #E6E0E9 (progressive darkening)
    // dark:  #0F0D13 → #141218 → #211F26 → #2B2930 → #36343B → #36343B (progressive lightening)
    //
    // note: we skip surfaceContainerLowest (pure white/black) for better contrast.
    // Material's "surface" token is semantically the page background, not elevated content.
    //
    // CINEXPLORER PATTERN (ADR-008 - light mode alternating for visual nesting):
    // light: surface (#FEF7FF) → high (#ECE6F0) → surface (#FEF7FF) → high (#ECE6F0) [ALTERNATING]
    // dark:  surface (#141218) → container (#211F26) → high (#2B2930) → highest (#36343B) [PROGRESSIVE]
    //
    // rationale: progressive darkening on white backgrounds becomes indistinguishable in light mode.
    // alternating creates clear visual "nesting" - you can see when elements are inside others.

    // core structure (ADR-008 compliant mapping)
    const background = palette.surface; // #FEF7FF light, #141218 dark (page background)
    const foreground = palette.onSurface; // #1D1B20 light, #E6E0E9 dark
    const layer01 =
        mode === "light"
            ? palette.surfaceContainerHigh // #ECE6F0 light (gray - alternates from white)
            : palette.surfaceContainer; // #211F26 dark (progressive)
    const layer02 =
        mode === "light"
            ? palette.surface // #FEF7FF light (white - alternates back!)
            : palette.surfaceContainerHigh; // #2B2930 dark (progressive)
    const layer03 =
        mode === "light"
            ? palette.surfaceContainerHigh // #ECE6F0 light (gray - alternates back!)
            : palette.surfaceContainerHighest; // #36343B dark (progressive)

    // popover (typically layer-02 or layer-03 context)
    const popover = layer02;
    const popoverForeground = foreground;

    // semantic colors (official Material baseline) - ADR-010 compliant mappings
    // Material Design 3 uses a 3-tier color architecture:
    // - brand: purple (Material's signature primary color)
    // - primary: purple (action buttons, same as brand for Material)
    // - tertiary: maroon (contrasting accent per Material baseline)
    //
    // NOTE: Material provides native `on-*` tokens (onPrimary, onSecondary, etc.) that we use directly.
    // all follow ADR-011 canonical naming convention.

    // BRAND: purple (Material's signature brand color)
    // token type: BRAND (logo, brand identity)
    const brand = palette.primary; // PURPLE (#6750A4 light, #D0BCFF dark)

    // PRIMARY: purple background token for action buttons (ADR-010)
    // token type: BACKGROUND (for filled buttons, FABs)
    // rationale: Material uses primary purple for prominent actions
    // note: same value as brand (Material unifies brand + primary unlike GitLab)
    const primary = palette.primary; // PURPLE (#6750A4 light, #D0BCFF dark)
    const onPrimary = palette.onPrimary; // Material native on-* token

    // SECONDARY: gray-purple background + mandatory 1px border (ADR-010)
    // token type: BACKGROUND + BORDER
    const secondary = palette.secondary; // #625B71 light, #CCC2DC dark
    const onSecondary = palette.onSecondary; // Material native on-* token

    // MUTED: deemphasized, non-interactive (using surface-variant per Material)
    const muted = palette.surfaceVariant; // #E7E0EC light, #49454F dark
    const onMuted = palette.onSurfaceVariant; // Material native on-* token

    // TERTIARY: maroon foreground token for links/interactive text (ADR-010)
    // token type: FOREGROUND (for text, links, icons)
    // rationale: Material baseline specifies tertiary as contrasting accent
    // distinction: tertiary is FOREGROUND (links), primary is BACKGROUND (buttons)
    const tertiary = palette.tertiary; // MAROON (#7D5260 light, #EFB8C8 dark)
    const onTertiary = palette.onTertiary; // Material native on-* token

    // status colors
    // NOTE: Material baseline only provides error (destructive). success/warning/info are derived.
    // previous light/dark minimum text contrast: 4.43:1 / 5.76:1.
    const destructive =
        mode === "light" ? materialStatusColorSteps.error30 : palette.error;
    const onDestructive = palette.onError; // Material native on-* token

    // ===================================================================
    // SECTION 2: DERIVED TOKENS (unofficial - for consistency)
    // ===================================================================
    // these tokens don't exist in Material baseline but are derived to provide
    // consistent vocabulary across all themes. clearly marked as derived.

    // border hierarchy: Material provides outline + outline-variant
    // - outline: standard borders (#79747E light, #938F99 dark)
    // - outline-variant: lower contrast borders (#CAC4D0 light, #49454F dark)
    const borderSubtle00 = palette.outlineVariant; // lower contrast
    const borderStrong01 = palette.outline; // standard/strong borders

    // derive remaining border tokens from Material's two border colors
    const borderHierarchy = deriveBorderHierarchy(
        palette.outlineVariant, // subtle base
        palette.outline, // strong base
        mode === "light" ? "alternating" : "progressive", // ADR-008: alternating in light, progressive in dark
    );
    const borderSubtle01 = borderHierarchy.subtle01; // same as subtle00 (light) or +6.3% (dark)
    const borderSubtle02 = borderHierarchy.subtle02;
    const borderStrong02 = borderHierarchy.strong02;
    const borderStrong03 = borderHierarchy.strong03;

    // interaction states: derive hover/selected/active per layer
    // Material doesn't provide these systematically - we derive from layer colors
    const layer01States = deriveInteractionStates(layer01, foreground);
    const layer02States = deriveInteractionStates(layer02, foreground);

    // color-based interaction states (ADR-009): for buttons and semantic colors
    const primaryStates = deriveInteractionStates(primary, onPrimary);
    const secondaryStates = deriveInteractionStates(secondary, onSecondary);

    // tertiary interaction states: for links/interactive text (foreground token)
    // note: Material's tertiary colors require stronger adjustments for visibility:
    // - light mode: -20% (vs -10% in other themes) for better contrast with maroon base
    // - dark mode: +30% (vs +10% in other themes) because base is already very light (#EFB8C8)
    const tertiaryHover =
        mode === "light"
            ? adjustColor(palette.tertiary, -20) // darken for light mode (increased for visibility)
            : adjustColor(palette.tertiary, 30); // lighten for dark mode (increased for visibility)
    const tertiaryActive =
        mode === "light"
            ? adjustColor(palette.tertiary, -15) // more pronounced darkening
            : adjustColor(palette.tertiary, 5); // subtle lightening

    // SHADOWS: Material baseline doesn't define shadows (relies on surface tonal elevation)
    // rationale for derived shadows:
    //   - MD3's primary elevation: tonal surface progression (lighter = higher)
    //     already implemented via our 4-tier layer system (background → layer-01/02/03)
    //   - our shadows: optional enhancement for cross-theme consistency (ADR-006)
    //   - NOT required for elevation visibility (layers handle that per ADR-006)
    //   - philosophical alignment: both MD3 and our system prioritize surface color over shadows
    //   - conservative opacity ensures shadows supplement rather than conflict with tonal elevation
    // note: CineXplorer's unified theme system prioritizes consistent vocabulary across themes
    //       over perfect fidelity to any single design system (ADR-006)
    const shadowSm =
        mode === "light"
            ? "0 1px 2px 0 rgba(0, 0, 0, 0.05)"
            : "0 1px 2px 0 rgba(0, 0, 0, 0.3)";
    const shadowMd =
        mode === "light"
            ? "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
            : "0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -1px rgba(0, 0, 0, 0.3)";
    const shadowLg =
        mode === "light"
            ? "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)"
            : "0 10px 15px -3px rgba(0, 0, 0, 0.4), 0 4px 6px -2px rgba(0, 0, 0, 0.3)";

    // focus ring: use tertiary accent for consistency
    const ring = palette.tertiary;

    // additional status colors (derived - Material baseline lacks official tokens)
    // derived from Material color roles for consistency
    // previous light/dark minimum text contrast: 3.71:1 / 4.38:1
    const success =
        mode === "light"
            ? materialStatusColorSteps.green900
            : materialStatusColorSteps.green300;
    const onSuccess = mode === "light" ? "#FFFFFF" : "#000000"; // derived
    // previous light/dark minimum text contrast: 2.03:1 / 5.21:1.
    // derived darker orange: no canonical orange step passes all text surfaces.
    const warning = mode === "light" ? "#954b00" : "#FFA726";
    const onWarning = mode === "light" ? "#FFFFFF" : "#000000";
    // previous light/dark minimum text contrast: 3.34:1 / 3.99:1
    const info =
        mode === "light"
            ? materialStatusColorSteps.blue900
            : materialStatusColorSteps.blue300;
    const onInfo = mode === "light" ? "#FFFFFF" : "#000000"; // derived

    // ===================================================================
    // SECTION 3: CINEXPLORER EXTENSIONS (app-specific)
    // ===================================================================
    // apply centralized CineXplorer extensions adapted to Material's aesthetic

    const extensions = createExtensions(
        {
            muted: palette.surfaceVariant,
            mutedForeground: palette.onSurfaceVariant,
            secondaryHover: adjustColor(
                palette.secondary,
                mode === "light" ? -5 : 5,
            ),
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
        "bar-surface": barSurface(layer01, mode === "dark" ? 72 : 83),
        popover,
        ...fieldTokens(mode, {
            background,
            layer01,
            layer02,
            layer03,
            popover,
        }),
        "on-popover": popoverForeground,

        // border hierarchy
        "border-subtle-00": borderSubtle00,
        "border-subtle-01": borderSubtle01,
        "border-subtle-02": borderSubtle02,
        "border-strong-01": borderStrong01,
        "border-strong-02": borderStrong02,
        "border-strong-03": borderStrong03,

        // shadows (derived - Material baseline doesn't specify)
        "shadow-sm": shadowSm,
        "shadow-md": shadowMd,
        "shadow-lg": shadowLg,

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
        brand, // purple for Material
        "on-brand": onPrimary, // ADR-011: maps to on-primary (brand IS primary purple)
        brandSecondary: undefined, // Material doesn't have secondary brand color
        "on-brandSecondary": undefined, // no brandSecondary token
        "button-outline": borderStrong01, // ADR-012: neutral outline (DEFAULT) uses border
        "on-button-outline": foreground, // ADR-012: neutral outline text
        "button-outline-primary": primary, // ADR-012: primary outline (EXPLICIT) uses primary color
        "on-button-outline-primary": primary, // ADR-012: primary outline text (same as border on transparent bg)
        "button-subtle": secondary, // ADR-012: subtle buttons use secondary color
        "on-button-subtle": onSecondary, // ADR-012
        "button-subtle-selected": layer02States.selected, // ADR-012: selected state for subtle buttons
        "on-button-subtle-selected": foreground, // ADR-012: text on selected subtle buttons
        primary,
        "on-primary": onPrimary, // ADR-011: Material native on-* token
        secondary,
        "on-secondary": onSecondary, // ADR-011: Material native on-* token
        muted,
        "on-muted": onMuted, // ADR-011: Material native on-* token
        tertiary,
        "on-tertiary": onTertiary, // ADR-011: Material native on-* token

        // interaction state tokens (ADR-009)
        "primary-hover": primaryStates.hover,
        "primary-active": primaryStates.active,
        "secondary-hover": secondaryStates.hover,
        "secondary-active": secondaryStates.active,
        "tertiary-hover": tertiaryHover,
        "tertiary-active": tertiaryActive,

        destructive,
        "on-destructive": onDestructive, // ADR-011: Material native on-* token
        success,
        "on-success": onSuccess, // ADR-011: derived on-* token (Material baseline lacks)
        warning,
        "on-warning": onWarning, // ADR-011: derived on-* token (Material baseline lacks)
        info,
        "on-info": onInfo, // ADR-011: derived on-* token (Material baseline lacks)

        // UI elements
        ring,

        // CineXplorer extensions
        ...extensions,
    };
}
