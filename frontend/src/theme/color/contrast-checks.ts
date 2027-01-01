/** color pairs and validation shared by the CLI and theme contract tests */
import { rgb as getContrast } from "wcag-contrast";
import { resolveColorStack } from "./contrast";
import type { UnifiedTheme } from "./types";
import type { ThemeName } from "./index";
import { markOffFill, markOffHoverFill, markOnFill } from "./mark-fills";

// ============================================================================
// TYPES
// ============================================================================

export interface TokenPair {
    /** limit this pair to the named themes; omitted means every theme */
    themes?: readonly ThemeName[];
    /** limit this pair to one color mode */
    mode?: "light" | "dark";
    fg: string;
    bg: string;
    backdrop?: readonly string[]; // bottom-to-top layers below bg
    optional?: boolean; // skip if token undefined
    threshold?: "text" | "ui" | "decorative"; // default: 'text'
}

export interface ValidationResult {
    themeName: string;
    mode: "light" | "dark";
    pair: TokenPair;
    fgValue: string | undefined;
    bgValue: string | undefined;
    ratio: number | null;
    passed: boolean;
    reason?: string;
    skipped?: "theme" | "optional";
}

// ============================================================================
// CONTRAST THRESHOLDS
// ============================================================================

export const THRESHOLDS = {
    text: 4.5, // WCAG AA - Normal text minimum
    ui: 3.0, // WCAG AA - UI components (borders, focus rings)
    decorative: 1.3, // visibility minimum (not WCAG standard)
} as const;

// ============================================================================
// WHITELIST: valid token combinations
// ============================================================================

const STATUS_COLORS = ["success", "destructive", "warning", "info"] as const;
const SURFACES = ["background", "layer-01", "layer-02", "layer-03"] as const;

/**
 * category 1: semantic pairs (on-* convention)
 *
 * pattern: on-{color} text on {color} background
 * source: Color Token System strategy, UnifiedTheme interface
 */
const semanticPairs: TokenPair[] = [
    // action colors
    { fg: "on-primary", bg: "primary" },
    { fg: "on-secondary", bg: "secondary" },
    { fg: "on-tertiary", bg: "tertiary" },

    // status colors
    { fg: "on-success", bg: "success" },
    { fg: "on-warning", bg: "warning" },
    { fg: "on-destructive", bg: "destructive" },
    { fg: "on-info", bg: "info" },

    // helper colors
    { fg: "on-badge", bg: "badge" },

    { fg: "on-muted", bg: "muted" },
    { fg: "on-popover", bg: "popover" },
    {
        fg: "on-backdrop",
        bg: "backdrop",
        backdrop: ["#ffffff"],
        threshold: "ui",
    },
    // the badge a mark shows on its poster, which has the dark mode's gold in either mode
    {
        fg: "imdb-gold",
        bg: "backdrop",
        backdrop: ["#ffffff"],
        threshold: "ui",
        mode: "dark",
    },
    // the touch menu's icons in their circles: a mark that is on, and the rest
    {
        fg: "imdb-gold",
        bg: markOnFill,
        backdrop: ["popover"],
        threshold: "ui",
    },
    { fg: "on-popover", bg: markOffFill, backdrop: ["popover"] },

    // button pattern tokens
    { fg: "on-button-subtle", bg: "button-subtle" },
    { fg: "on-primary", bg: "primary-hover" },
    { fg: "on-primary", bg: "primary-active" },
    { fg: "on-button-subtle", bg: "secondary-hover" },

    // brand (skipped - brand colors are reference-only, not used in app UI)
    // brand colors preserve official design system values and are not validated for WCAG compliance
    // { fg: "on-brand", bg: "brand", optional: true },
    // { fg: "on-brandSecondary", bg: "brandSecondary", optional: true },
    // { fg: "on-brandTertiary", bg: "brandTertiary", optional: true },
];

/**
 * category 2: text on structural surfaces
 *
 * pattern: primary/secondary text on layer backgrounds
 * source: Component Styling Strategy - Building Surfaces section
 */
const textOnSurfaces: TokenPair[] = [
    // primary text on all surfaces
    { fg: "foreground", bg: "background" },
    { fg: "foreground", bg: "layer-01" },
    { fg: "foreground", bg: "layer-02" },
    { fg: "foreground", bg: "layer-03" },
    { fg: "foreground", bg: "popover" },

    // secondary/muted text on surfaces
    { fg: "on-muted", bg: "background" },
    { fg: "on-muted", bg: "layer-01" },
    { fg: "on-muted", bg: "layer-02" },
    // Chakra's muted text (fg.muted) on overlay panels
    { fg: "on-muted", bg: "popover" },

    // watchlist panel text over the darkest and lightest stills
    { fg: "foreground", bg: "background/90", backdrop: ["#000000"] },
    { fg: "foreground", bg: "background/90", backdrop: ["#ffffff"] },
    { fg: "on-muted", bg: "background/90", backdrop: ["#000000"] },
    { fg: "on-muted", bg: "background/90", backdrop: ["#ffffff"] },

    // selected text (global text-selection colors) on each surface that carries text
    { fg: "foreground", bg: "tertiary/20" },
    { fg: "foreground", bg: "tertiary/20", backdrop: ["layer-01"] },
    { fg: "foreground", bg: "tertiary/20", backdrop: ["layer-02"] },
    { fg: "foreground", bg: "tertiary/20", backdrop: ["popover"] },
    { fg: "foreground", bg: "tertiary/20", backdrop: ["muted"] },
];

/**
 * category 3: interactive text on surfaces
 *
 * pattern: links, tertiary buttons, ghost buttons, outline buttons on surfaces
 * source: Component Styling Strategy - Interactive Elements, Button patterns
 */
const interactiveOnSurfaces: TokenPair[] = [
    // default interactive text
    { fg: "tertiary", bg: "background" },
    { fg: "tertiary", bg: "layer-01" },
    { fg: "tertiary", bg: "layer-02" },

    // hover states
    { fg: "tertiary-hover", bg: "background" },
    { fg: "tertiary-hover", bg: "layer-01" },
    { fg: "tertiary-hover", bg: "layer-02" },

    // active/pressed states
    { fg: "tertiary-active", bg: "background" },
    { fg: "tertiary-active", bg: "layer-01" },
    { fg: "tertiary-active", bg: "layer-02" },

    // secondary buttons on a page or a dialog surface
    ...["background", "layer-01"].flatMap((surface): TokenPair[] => [
        { fg: "on-button-secondary", bg: surface },
        { fg: "button-outline", bg: surface, threshold: "ui" },
        { fg: "on-muted", bg: surface, threshold: "ui" },
        ...["button-secondary-hover", "button-secondary-pressed"].map(
            (bg): TokenPair => ({
                fg: "on-muted",
                bg,
                backdrop: [surface],
                threshold: "ui",
            }),
        ),
        {
            fg: "on-button-secondary",
            bg: "button-secondary-hover",
            backdrop: [surface],
        },
        {
            fg: "on-button-secondary",
            bg: "button-secondary-pressed",
            backdrop: [surface],
        },
    ]),

    // outline buttons (transparent background - text on actual surface)
    { fg: "on-button-outline", bg: "background" },
    { fg: "on-button-outline", bg: "layer-01" },
];

/**
 * category 4: borders on surfaces (layer-aware)
 *
 * pattern: form controls and structural borders
 * source: Component Styling Strategy - Layer-Aware Border Tokens, Form Inputs
 */
const bordersOnSurfaces: TokenPair[] = [
    // layer-aware borders (form controls, structural containers)
    { fg: "border-strong-01", bg: "layer-01", threshold: "ui" },
    { fg: "border-strong-02", bg: "layer-02", threshold: "ui" },
    { fg: "border-strong-03", bg: "layer-03", threshold: "ui" },

    // Chakra's default border (border) on the page, and its emphasized border on the page and overlays
    { fg: "border-strong-01", bg: "background", threshold: "ui" },
    { fg: "border-strong-02", bg: "background", threshold: "ui" },
    { fg: "border-strong-02", bg: "popover", threshold: "ui" },

    // subtle borders (decorative only - visibility check, not WCAG)
    { fg: "border-subtle-00", bg: "background", threshold: "decorative" },
    { fg: "border-subtle-02", bg: "layer-02", threshold: "decorative" },
];

/**
 * category 4b: field fills
 *
 * pattern: a field's text, placeholder and border on its own fill. field-03 fills only Explore's From and To, which
 * have no placeholder and take the stronger border, checked with those filters
 * source: Component Styling Strategy - Form Inputs (field fills); ADR-065
 */
const fieldsOnSurfaces: TokenPair[] = [
    { fg: "foreground", bg: "field-01" },
    { fg: "foreground", bg: "field-02" },
    { fg: "foreground", bg: "field-03" },
    { fg: "on-muted", bg: "field-01" },
    { fg: "on-muted", bg: "field-02" },
    { fg: "border-strong-01", bg: "field-01", threshold: "ui" },
    { fg: "border-strong-01", bg: "field-02", threshold: "ui" },
];

/**
 * category 5: interaction states on surfaces
 *
 * pattern: hover, selected, active states on interactive surfaces
 * source: Component Styling Strategy - Interaction State Philosophy
 */
const interactionStates: TokenPair[] = [
    // hover states
    { fg: "foreground", bg: "layer-hover-01" },
    { fg: "foreground", bg: "layer-hover-02" },
    { fg: "on-muted", bg: "layer-hover-01" },

    // selected states
    { fg: "foreground", bg: "layer-selected-01" },
    { fg: "foreground", bg: "layer-selected-02" },

    // active/pressed states
    { fg: "foreground", bg: "layer-active-01" },
    { fg: "foreground", bg: "layer-active-02" },
];

/**
 * category 5b: marks and filters, on and off
 *
 * pattern: a mark's icon on its circle over the film panel and the film pop-up, and a filter's text on its fill over
 * the page, each when on, when off and when off and under the pointer. one that is on doesn't change under the pointer.
 * the gold edge of a filter that is on is held on the page with the rating stars, whose gold it shares
 */
const marksAndFilters: TokenPair[] = [
    ...["layer-01", "layer-02"].flatMap((surface): TokenPair[] => [
        {
            fg: "imdb-gold",
            bg: markOnFill,
            backdrop: [surface],
            threshold: "ui",
        },
        ...[markOffFill, markOffHoverFill].map((bg): TokenPair => ({
            fg: "foreground",
            bg,
            backdrop: [surface],
            threshold: "ui",
        })),
    ]),
    ...[markOnFill, markOffFill, markOffHoverFill].map((bg) => ({
        fg: "foreground",
        bg,
    })),
];

/**
 * category 5c: Explore's filters
 *
 * pattern: a control in the bar, on layer-01, and what the sheet and the pop-ups hold, on layer-02: words, edges and
 * the keyboard's mark, at rest, on, open and under the pointer. the pairs they share with the rest of the site are
 * declared with their surfaces
 */
const exploreFilters: TokenPair[] = [
    // a control's words when its filter is on, and under the pointer in the wide row and in the narrow bar
    ...[markOnFill, "tertiary/8", "primary/8"].map((bg) => ({
        fg: "foreground",
        bg,
        backdrop: ["layer-01"],
    })),
    // how many filters are on, in the gold badge
    { fg: "layer-01", bg: "imdb-gold" },
    // the edge of a control and of the sort menu against the bar and their own fill, and of an open control
    { fg: "button-outline", bg: "layer-01", threshold: "ui" },
    { fg: "button-outline", bg: "field-02", threshold: "ui" },
    { fg: "border-strong-02", bg: "layer-01", threshold: "ui" },
    // a choice's words
    ...[markOnFill, markOffFill, markOffHoverFill].map((bg) => ({
        fg: "foreground",
        bg,
        backdrop: ["layer-02"],
    })),
    // a row's words under the pointer
    { fg: "foreground", bg: "tertiary/8", backdrop: ["layer-02"] },
    // Clear all under the pointer
    ...["layer-01", "layer-02"].map((surface) => ({
        fg: "destructive",
        bg: "tertiary/8",
        backdrop: [surface],
    })),
    // the edge of From and To, and the keyboard's mark on them, on the sort menu and in a list over the sheet
    { fg: "border-strong-02", bg: "field-03", threshold: "ui" },
    ...["field-02", "field-03", "layer-03"].map((bg): TokenPair => ({
        fg: "tertiary",
        bg,
        threshold: "ui",
    })),
];

/**
 * category 6: focus indicators
 *
 * pattern: focus rings and focused borders
 * source: Component Styling Strategy - Focus Indicators (ADR-015)
 */
const focusIndicators: TokenPair[] = [
    {
        fg: "ring",
        bg: "destructive/10",
        backdrop: ["background"],
        threshold: "ui",
    },
    { fg: "tertiary", bg: "popover", threshold: "ui" },
    // focus rings on surfaces (outline with offset, not direct contact)
    { fg: "ring", bg: "background", threshold: "ui" },
    { fg: "ring", bg: "layer-01", threshold: "ui" },
    { fg: "ring", bg: "layer-02", threshold: "ui" },
    { fg: "ring", bg: "popover", threshold: "ui" },

    // highlighted menu items and select options (solid tertiary fill against the list)
    { fg: "tertiary", bg: "muted", threshold: "ui" },

    // focus border on inputs (tertiary border color change)
    { fg: "tertiary", bg: "background", threshold: "ui" },
    { fg: "tertiary", bg: "layer-01", threshold: "ui" },
    { fg: "tertiary", bg: "layer-02", threshold: "ui" },
];

/**
 * category 6b: the bars that float over the page
 *
 * pattern: icons, text and focus rings on the see-through surface over the darkest and lightest page, and the current
 * page's icon on its tint, there and on the solid form. The solid form's other pairs are layer-01's.
 * source: Component Styling Strategy - Building Surfaces section
 */
const barSurfaces: TokenPair[] = [
    ...["#000000", "#ffffff"].flatMap((under): TokenPair[] => [
        { fg: "foreground", bg: "bar-surface", backdrop: [under] },
        ...["on-muted", "tertiary", "ring"].map((fg): TokenPair => ({
            fg,
            bg: "bar-surface",
            backdrop: [under],
            threshold: "ui",
        })),
        {
            fg: "tertiary",
            bg: "tertiary/14",
            backdrop: [under, "bar-surface"],
            threshold: "ui",
        },
    ]),
    {
        fg: "tertiary",
        bg: "tertiary/14",
        backdrop: ["layer-01"],
        threshold: "ui",
    },
];

/**
 * category 7: alert/status titles and descriptions
 *
 * pattern: alert title and description text on translucent status backgrounds
 * source: Alert recipe implementation, Component Styling Strategy
 *
 * NOTE: these use 10% opacity backgrounds that need special handling.
 * the validation script resolves opacity tokens before checking contrast.
 */
const alertDescriptions: TokenPair[] = STATUS_COLORS.flatMap((status) =>
    SURFACES.flatMap((surface) => [
        { fg: "foreground", bg: `${status}/10`, backdrop: [surface] },
        { fg: status, bg: `${status}/10`, backdrop: [surface] },
    ]),
);

/**
 * category 8: movie-specific UI elements
 *
 * pattern: rating stars and drag-drop interactions
 * source: ThemeDebug CineXplorerExtensionsSection, Component Styling Strategy
 */
const movieSpecific: TokenPair[] = [
    // IMDb-gold rating stars on surfaces
    { fg: "imdb-gold", bg: "background" },
    { fg: "imdb-gold", bg: "layer-01" },
    { fg: "imdb-gold", bg: "layer-02" },

    // drag-and-drop states
    { fg: "on-secondary", bg: "drag-active" },
    { fg: "foreground", bg: "drop-zone" },
];

/**
 * category 9: the beam in the site's name and mark
 *
 * pattern: its three stripes on the solid bars. over a page behind the see-through bars they may fall lower, since the
 * parts that identify the link take the text color, so they stay out of the pairs that set those bars' opacity.
 * source: ADR-076
 */
const beamOnBars: TokenPair[] = ["beam-red", "beam-green", "beam-blue"].map(
    (fg) => ({ fg, bg: "layer-01", threshold: "ui" }),
);

/** status text on supported surfaces, including layer-03 toast titles */
const statusTextOnSurfaces: TokenPair[] = STATUS_COLORS.flatMap((status) =>
    SURFACES.map((surface) => ({ fg: status, bg: surface })),
);

/** a toast button's label on its fill, at rest and under the pointer */
const toastActions: TokenPair[] = ["tertiary", "tertiary-hover"].map((fg) => ({
    fg,
    bg: "muted",
}));

/** status-colored controls and technical details with their actual backing layers */
const statusInteractions: TokenPair[] = [
    { fg: "destructive", bg: "destructive/12", backdrop: ["layer-01"] },
    {
        fg: "destructive",
        bg: "destructive/8",
        backdrop: ["background", "destructive/10"],
    },
    {
        fg: "on-destructive",
        bg: "destructive/92",
        backdrop: ["background", "destructive/10"],
    },
    { fg: "foreground", bg: "destructive/8" },
    { fg: "destructive", bg: "popover" },
    { fg: "destructive", bg: "layer-hover-02" },
];

/** score dots, chip/toast edges, and controls on status-tinted alerts */
const restyledElements: TokenPair[] = [
    { fg: "success", bg: "layer-hover-01", threshold: "ui" },
    { fg: "success", bg: "layer-hover-02", threshold: "ui" },
    { fg: "destructive", bg: "layer-hover-01", threshold: "ui" },
    { fg: "border-subtle-01", bg: "background", threshold: "decorative" },
    {
        fg: "border-subtle-01",
        bg: "layer-01",
        threshold: "decorative",
        themes: ["marquee"],
    },
    {
        fg: "border-subtle-01",
        bg: "layer-03",
        threshold: "decorative",
        themes: ["marquee"],
    },
    ...STATUS_COLORS.flatMap((status) =>
        SURFACES.flatMap((surface): TokenPair[] => [
            {
                fg: "on-button-outline",
                bg: `${status}/10`,
                backdrop: [surface],
            },
            {
                fg: "border-strong-02",
                bg: `${status}/10`,
                backdrop: [surface],
                threshold: "ui",
                themes: ["marquee"],
            },
            {
                fg: "tertiary",
                bg: `${status}/10`,
                backdrop: [surface],
                threshold: "ui",
                themes: ["marquee"],
            },
        ]),
    ),
];

// combine all categories
export const ALL_TOKEN_PAIRS: TokenPair[] = [
    ...semanticPairs,
    ...textOnSurfaces,
    ...statusTextOnSurfaces,
    ...toastActions,
    ...statusInteractions,
    ...interactiveOnSurfaces,
    ...bordersOnSurfaces,
    ...fieldsOnSurfaces,
    ...interactionStates,
    ...marksAndFilters,
    ...exploreFilters,
    ...focusIndicators,
    ...barSurfaces,
    ...alertDescriptions,
    ...movieSpecific,
    ...beamOnBars,
    ...restyledElements,
];

// ============================================================================
// HELPERS
// ============================================================================

/**
 * validate a single token pair
 */
function validatePair(
    pair: TokenPair,
    theme: UnifiedTheme,
    themeName: string,
    mode: "light" | "dark",
): ValidationResult {
    if (
        (pair.mode && pair.mode !== mode) ||
        (pair.themes && !pair.themes.some((name) => name === themeName))
    ) {
        return {
            themeName,
            mode,
            pair,
            fgValue: undefined,
            bgValue: undefined,
            ratio: null,
            passed: true,
            reason: "Theme scope (skipped)",
            skipped: "theme",
        };
    }
    const colors = theme;
    const backing = [...(pair.backdrop ?? ["background"]), pair.bg];
    const resolve = (rounded: boolean) => ({
        // a translucent foreground shows what lies under it
        fg: resolveColorStack([...backing, pair.fg], colors, { rounded }),
        bg: resolveColorStack(backing, colors, { rounded }),
    });
    const contrastOf = ({ fg, bg }: ReturnType<typeof resolve>) =>
        fg && bg ? getContrast(fg, bg) : 0;
    // a browser's rounding can lower the contrast or raise it, so the lesser of the two sums counts
    const [exact, drawn] = [resolve(false), resolve(true)];
    const { fg, bg } = contrastOf(drawn) < contrastOf(exact) ? drawn : exact;
    const fgValue = fg ? `rgb(${fg.join(", ")})` : undefined;
    const bgValue = bg ? `rgb(${bg.join(", ")})` : undefined;

    // handle optional tokens
    if (pair.optional && (!fg || !bg)) {
        return {
            themeName,
            mode,
            pair,
            fgValue,
            bgValue,
            ratio: null,
            passed: true,
            reason: "Optional token undefined (skipped)",
            skipped: "optional",
        };
    }

    // handle missing required tokens: a foreground over a missing backing can't resolve either, so the backing is
    // named first
    if (!fg || !bg) {
        const missing = bg
            ? pair.fg
            : (backing.find((layer) => !resolveColorStack([layer], colors)) ??
              pair.bg);
        return {
            themeName,
            mode,
            pair,
            fgValue,
            bgValue,
            ratio: null,
            passed: false,
            reason: `Missing token: ${missing}`,
        };
    }

    // calculate contrast ratio
    const ratio = getContrast(fg, bg);
    const thresholdType = pair.threshold || "text";
    const threshold = THRESHOLDS[thresholdType];
    const passed = ratio >= threshold;

    return {
        themeName,
        mode,
        pair,
        fgValue,
        bgValue,
        ratio,
        passed,
    };
}

/** validate each declared pair for a theme variant */
export function validateTheme(
    theme: UnifiedTheme,
    themeName: string,
    mode: "light" | "dark",
    pairs: readonly TokenPair[] = ALL_TOKEN_PAIRS,
): ValidationResult[] {
    return pairs.map((pair) => validatePair(pair, theme, themeName, mode));
}
