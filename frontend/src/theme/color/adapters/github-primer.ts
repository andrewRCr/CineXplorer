/**
 * GitHub Primer theme adapter
 *
 * maps official GitHub Primer design system tokens to CineXplorer's unified
 * theme vocabulary. this adapter applies research-driven corrections to
 * misaligned official tokens and generates derived tokens for consistency.
 *
 * **design system source:**
 * - package: @primer/primitives v8.x
 * - documentation: https://primer.style/product/primitives/color/
 *
 * **elevation strategy:**
 * - primary method: shadows (bgColor-default with varying shadow levels)
 * - layer progression: minimal (bg_default → bg_muted, shadow-based elevation)
 * - layer-03: derived from layer-02 (shadows provide differentiation)
 *
 * **token organization:**
 * - section 1: official mappings (with research-driven corrections)
 * - section 2: derived tokens (unofficial, for cross-theme consistency)
 * - section 3: CineXplorer extensions (app-specific semantic colors)
 *
 * related: ADR-005 (Unified Theme Adapter Layer).
 */

import { secondaryButtonColors } from "../button-fills";
import type { UnifiedTheme } from "../types";
import {
    githubStatusColorSteps,
    githubPaletteLight,
    githubPaletteDark,
} from "../palettes/github-primer";
import { primerShadows } from "../shadows";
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
 * GitHub Primer palette type (light or dark mode)
 */
export type GitHubPalette =
    typeof githubPaletteLight | typeof githubPaletteDark;

/**
 * create GitHub Primer adapter mapping to unified theme vocabulary
 *
 * @param mode - color mode (light or dark)
 * @returns UnifiedTheme with all tokens mapped
 *
 * @example
 * ```typescript
 * const lightTheme = createGithubAdapter('light');
 * const darkTheme = createGithubAdapter('dark');
 * ```
 */
export function createGithubAdapter(mode: "light" | "dark"): UnifiedTheme {
    // select palette based on mode
    const palette = mode === "light" ? githubPaletteLight : githubPaletteDark;

    // ===================================================================
    // SECTION 1: OFFICIAL MAPPINGS
    // ===================================================================
    // these mappings use official Primer tokens with visual hierarchy adjustments:
    // - light mode: card uses bg_muted for distinction from page background (bg_default)
    // - both modes: surface-elevated uses bg_default + shadow (bg_emphasis adds blue tint)
    // - both modes: border_emphasis provides accessible contrast for UI components

    // core structure
    const background = palette.bg_default;
    const foreground = palette.fg_default;
    const layer01 = palette.bg_muted; // official: cards use bg_muted

    // DERIVED: alternating pattern (ADR-008) - Carbon-inspired for consistency
    // dark mode: progressive lightening (7% adjustment from layer-01)
    //   - rationale: adopts Carbon's dark mode layer progression formula (ADR-006)
    //   - Carbon Dark uses ~6-7% brightness increase per layer (#161616 → #262626 → #393939)
    //   - 7% value standardized across all non-Carbon themes for consistency
    // light mode: alternating (bg_default ↔ bg_muted pattern)
    //   - rationale: ADR-008 adopts Carbon's alternating pattern for light mode
    const layer02 =
        mode === "light"
            ? palette.bg_default // alternates back to background (white)
            : adjustColor(palette.bg_muted, 7); // progressive for dark mode

    // popover (typically layer-02 context)
    const popover = palette.bg_default;
    const popoverForeground = palette.fg_default;

    // border (official Primer tokens)
    const borderSubtle00 = palette.border_default; // base subtle border
    const borderStrong01 = palette.border_emphasis; // accessible/emphasis border

    // semantic colors (official Primer) - ADR-010 compliant mappings
    // GitHub Primer uses a 2-tier color architecture:
    // - actions (buttons): GREEN (#1f883d)
    // - interactive text (links): BLUE (#0969da)
    //
    // NOTE: all `on-*` tokens follow ADR-011 canonical naming (on-primary, on-secondary, etc.)

    // BRAND: undefined (GitHub uses black/white logo, no brand color)
    const brand = undefined;

    // PRIMARY: green background token for action buttons (ADR-010)
    // token type: BACKGROUND (for filled buttons)
    // rationale: GitHub uses green for positive actions ("merge", "create", primary CTAs)
    const primary =
        mode === "light"
            ? palette.bg_success_hover // tweaked for WCAG: slightly darker green (official #1f883d had 4.24:1 on layer-01)
            : palette.bg_success_hover; // tweaked for WCAG: lighter background in dark mode (official #238636 had 4.09:1 contrast)
    const onPrimary = palette.fg_onEmphasis;

    // SECONDARY: gray background + mandatory 1px border (ADR-010)
    // token type: BACKGROUND + BORDER
    // uses derived medium gray for distinction from muted
    const secondary =
        mode === "light"
            ? "#5f656f" // tweaked for WCAG: darker neutral gray (official #8c929d had 3.13:1 contrast)
            : palette.bg_button_secondary;
    const onSecondary =
        mode === "light"
            ? palette.fg_onEmphasis // light mode: white text on dark gray
            : palette.fg_default; // dark mode: light text on dark gray

    // MUTED: deemphasized, non-interactive
    const muted = palette.bg_muted;
    const onMuted = palette.fg_muted;

    // TERTIARY: blue foreground token for links/interactive text (ADR-010)
    // token type: FOREGROUND (for text, links, icons)
    // rationale: GitHub uses blue for hyperlinks, focus states, interactive text
    // distinction: tertiary is FOREGROUND (links), primary is BACKGROUND (buttons)
    const tertiary = palette.fg_accent; // BLUE (#0969da light, #58a6ff dark)
    const onTertiary = palette.fg_onEmphasis; // rarely used

    // status colors: destructive + success
    // previous light/dark minimum text contrast: 3.90:1 / 2.70:1
    const destructive =
        mode === "light"
            ? githubStatusColorSteps.light.red6
            : githubStatusColorSteps.dark.red2;
    const onDestructive = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 3.75:1 / 3.03:1
    const success =
        mode === "light"
            ? githubStatusColorSteps.light.green6
            : githubStatusColorSteps.dark.green2;
    const onSuccess = palette.fg_onEmphasis;

    // shadows (official Primer shadow tokens)
    const shadows = primerShadows[mode];

    // ===================================================================
    // SECTION 2: DERIVED TOKENS (unofficial - for consistency)
    // ===================================================================
    // these tokens don't exist in official Primer but are derived to provide
    // consistent vocabulary across all themes. clearly marked as derived.

    // DERIVED: layer-03 alternates again (ADR-008)
    // dark mode: progressive lightening continues from layer-02
    // light mode: alternates back to gray (same as layer-01)
    const layer03 =
        mode === "light"
            ? palette.bg_muted // alternates back to gray (matches layer-01)
            : adjustColor(layer02, 7); // progressive for dark mode

    // border hierarchy: Primer provides two border colors (default + emphasis)
    // derivation: generate per-layer borders following Carbon's architectural pattern
    // - light mode (alternating layers): 2 distinct values (default + emphasis)
    // - dark mode (progressive layers): 5 distinct values (progressive lightening)
    const borderHierarchy = deriveBorderHierarchy(
        palette.border_default, // subtle base
        palette.border_emphasis, // strong base for accessible UI component borders
        mode === "light" ? "alternating" : "progressive", // pattern selection per ADR-008
    );
    const borderSubtle01 = borderHierarchy.subtle01; // same as subtle00 (light) or +6.3% (dark)
    const borderSubtle02 = borderHierarchy.subtle02; // same as subtle00 (light) or +12.6% (dark)
    const borderStrong02 = borderHierarchy.strong02; // same as strong01 (light) or +20.8% (dark)
    const borderStrong03 = borderHierarchy.strong03; // same as strong01 (light) or +23.7% compound (dark)

    // interaction states: derive hover/selected/active per layer
    // Primer doesn't provide these systematically - we derive from layer colors
    const layer01States = deriveInteractionStates(layer01, foreground);
    const layer02States = deriveInteractionStates(layer02, foreground);

    // override layer-hover-01 for dark mode to meet WCAG with muted text
    if (mode === "dark") {
        layer01States.hover = "#282c32"; // tweaked for WCAG: slightly darker for better contrast (derived #30353c had 4.02:1 with on-muted)
    }

    // color-based interaction states (ADR-009): for buttons and semantic colors
    const primaryStates = deriveInteractionStates(primary, onPrimary);
    const secondaryStates = deriveInteractionStates(secondary, onSecondary);

    // tertiary interaction states: for links/interactive text (foreground token)
    const tertiaryHover = palette.fg_accent_hover; // Primer provides official hover
    const tertiaryActive = adjustColor(tertiary, mode === "light" ? -10 : 10); // slightly darker/lighter

    // focus ring: use accent color for consistency
    const ring = palette.fg_accent;

    // additional status colors (derived - Primer lacks official tokens)
    // previous light/dark minimum text contrast: 2.68:1 / 3.90:1
    const warning =
        mode === "light"
            ? githubStatusColorSteps.light.yellow6
            : githubStatusColorSteps.dark.yellow2;
    const onWarning = palette.fg_onEmphasis;
    // previous light/dark minimum text contrast: 4.25:1 / 3.89:1
    const info =
        mode === "light"
            ? githubStatusColorSteps.light.blue6
            : githubStatusColorSteps.dark.blue2;
    const onInfo = palette.fg_onEmphasis;

    // ===================================================================
    // SECTION 3: CINEXPLORER EXTENSIONS (app-specific)
    // ===================================================================
    // apply centralized CineXplorer extensions adapted to Primer's aesthetic

    const extensions = createExtensions(
        {
            muted: palette.bg_muted,
            mutedForeground: palette.fg_muted,
            secondaryHover:
                mode === "light"
                    ? "#6f757d" // tweaked for WCAG: darker gray for drag-active (official #7a808b had 3.97:1 contrast)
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
        "bar-surface": barSurface(layer01, mode === "dark" ? 81 : 87),
        popover,
        ...fieldTokens(mode, {
            background,
            layer01,
            layer02,
            layer03,
        }),
        "on-popover": popoverForeground,

        // border hierarchy
        "border-subtle-00": borderSubtle00,
        "border-subtle-01": borderSubtle01,
        "border-subtle-02": borderSubtle02,
        "border-strong-01": borderStrong01,
        "border-strong-02": borderStrong02,
        "border-strong-03": borderStrong03,

        // shadows (official Primer)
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
        brand, // undefined for GitHub
        "button-outline": borderStrong01, // ADR-012: neutral outline (DEFAULT) uses border
        "on-button-outline": foreground, // ADR-012: neutral outline text
        ...(mode === "light"
            ? secondaryButtonColors(primary, {
                  text: githubStatusColorSteps.light.green6,
              })
            : secondaryButtonColors(primary, { pressed: 0.1 })),
        "button-subtle": secondary, // ADR-012: subtle buttons use secondary color
        "on-button-subtle": onSecondary, // ADR-012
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
                ? blendColors(primary, onPrimary, 0.04)
                : primaryStates.hover,
        "primary-active": blendColors(
            primary,
            onPrimary,
            mode === "light" ? 0.05 : 0.128,
        ),
        "secondary-hover": secondaryStates.hover,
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
