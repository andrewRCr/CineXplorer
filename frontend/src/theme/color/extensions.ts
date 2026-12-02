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
 * 1. **rating tokens:** star icons (the four adapted palettes' gold)
 * 2. **custom semantic colors:** app-specific status/feature tokens
 * 3. **drag-and-drop states:** watchlist reordering interactions
 *
 * these extensions are applied consistently across all themes, adapted to fit
 * each theme's color palette character.
 *
 * related: ADR-005 (Section: CineXplorer Extensions).
 */

/**
 * CineXplorer-specific token values for a single mode (light or dark)
 */
export interface ExtensionTokens {
    /** user-rating star color; TMDB scores use neutral dot chips */
    "imdb-gold": string;

    /** badge background (genre tags, neutral labels, TMDB scores below 10 votes) */
    badge: string;
    /** text color on badge backgrounds (ADR-011 canonical naming) */
    "on-badge": string;

    /** active drag state (item being dragged) */
    "drag-active": string;
    /** valid drop zone indicator */
    "drop-zone": string;
}

/**
 * gold for star icons in the four adapted palettes: accessible dark gold in
 * light mode and IMDb gold in dark mode. Marquee sets its own gold per mode.
 * TMDB ratings use dot chips, independently of these user-rating star colors.
 */
export const standardRatingColors = {
    light: {
        "imdb-gold": "#785F05",
    },
    dark: {
        "imdb-gold": "#F5C518",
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
        // imdb-gold tokens: use the adapted palettes' standard star-icon gold
        "imdb-gold": standardRatingColors[mode]["imdb-gold"],

        // badge tokens: adapt to theme's neutral palette
        badge: themeBase.muted,
        "on-badge": badgeFg, // ADR-011: canonical naming

        // drag-and-drop: use neutral backgrounds for both states
        "drag-active": themeBase.secondaryHover,
        "drop-zone": themeBase.muted, // neutral background for valid drop targets
    };
}
