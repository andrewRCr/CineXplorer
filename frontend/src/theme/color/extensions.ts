/**
 * CineXplorer theme extensions
 *
 * centralized definitions for app-specific semantic tokens that don't come from
 * official design systems. these tokens were previously mixed into palette files
 * and are now extracted to maintain clear separation:
 *
 * **official tokens** → Palettes (design system sources)
 * **app-specific tokens** → Extensions (this file)
 *
 * **extension categories:**
 * 1. **rating tokens:** rating stars and film card marks (the four adapted palettes' gold)
 * 2. **custom semantic colors:** app-specific status/feature tokens
 * 3. **drag-and-drop states:** watchlist reordering interactions
 * 4. **the site's mark:** the beam in its X
 *
 * these extensions are applied consistently across all themes, adapted to fit
 * each theme's color palette character. the mark's colors are the exception, the same in every theme.
 *
 * related: ADR-005 (Section: CineXplorer Extensions), ADR-076 (the mark's colors).
 */

/**
 * CineXplorer-specific token values for a single mode (light or dark)
 */
export interface ExtensionTokens {
    /** gold for rating stars and the visitor's mark on film cards */
    "imdb-gold": string;

    /** badge background for genres, neutral labels and film page scores below ten votes */
    badge: string;
    /** text color on badge backgrounds (ADR-011 canonical naming) */
    "on-badge": string;

    /** active drag state (item being dragged) */
    "drag-active": string;
    /** valid drop zone indicator */
    "drop-zone": string;

    /** the red stripe of the beam in the site's name and mark */
    "beam-red": string;
    /** the green stripe of the beam */
    "beam-green": string;
    /** the blue stripe of the beam */
    "beam-blue": string;
}

/**
 * gold for rating stars and card marks in the four adapted palettes: accessible dark gold in
 * light mode and IMDb gold in dark mode. Marquee sets its own gold per mode.
 */
export const standardRatingColors = {
    light: {
        "imdb-gold": "#785F05",
    },
    dark: {
        "imdb-gold": "#F5C518",
    },
} as const;

/** the three colors the beam in the site's name and mark leaves in, which no palette changes */
const beamColors = {
    light: {
        "beam-red": "#BB2F24",
        "beam-green": "#177242",
        "beam-blue": "#2A5EC9",
    },
    dark: {
        "beam-red": "#FF5449",
        "beam-green": "#3CCB7A",
        "beam-blue": "#5A97FF",
    },
} as const;

/**
 * generate CineXplorer extension tokens adapted to theme character.
 *
 * this function provides app-specific tokens that are applied consistently across
 * all themes but adapted to fit each theme's visual style.
 *
 * **adaptation strategy:**
 * - **rating tokens:** use the four adapted palettes' standard gold; Marquee overrides it
 * - **badge tokens:** adapt to theme's neutral color palette
 * - **drag-and-drop:** use neutral colors (muted for drop-zone, secondaryHover for drag-active)
 * - **the site's mark:** not adapted
 *
 * @param themeBase - base theme colors to adapt extensions to
 * @param mode - color mode (light or dark)
 * @returns extension tokens adapted to theme
 *
 * @example
 * ```typescript
 * // for GitHub Primer theme
 * const extensions = createExtensions({
 *   muted: primerLight.bg_muted,
 *   mutedForeground: primerLight.fg_muted,
 *   secondaryHover: primerLight.bg_button_secondary_hover,
 * }, "light");
 * ```
 */
export function createExtensions(
    themeBase: {
        /** muted/subtle background (for badges and drop zones) */
        muted: string;
        /** muted text color (for badge text) */
        mutedForeground: string;
        /** secondary hover state (for drag active) */
        secondaryHover: string;
    },
    mode: "light" | "dark",
): ExtensionTokens {
    const badgeFg = themeBase.mutedForeground;

    return {
        // rating stars and card marks share the adapted palettes' gold
        "imdb-gold": standardRatingColors[mode]["imdb-gold"],

        // badge tokens: adapt to theme's neutral palette
        badge: themeBase.muted,
        "on-badge": badgeFg, // ADR-011: canonical naming

        // drag-and-drop: use neutral backgrounds for both states
        "drag-active": themeBase.secondaryHover,
        "drop-zone": themeBase.muted, // neutral background for valid drop targets

        ...beamColors[mode],
    };
}
