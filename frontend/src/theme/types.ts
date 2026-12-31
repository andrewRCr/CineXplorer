/**
 * theme system type definitions
 *
 * defines type-safe interfaces for CineXplorer's theme system.
 * uses semantic token naming inspired by shadcn/ui, implemented for Chakra UI v3.
 */

import type { UnifiedTheme } from "./color/types";

/**
 * complete theme definition with unified adapter tokens.
 *
 * each theme provides:
 * - unique identifier and display name
 * - light mode unified adapter tokens
 * - dark mode unified adapter tokens
 *
 * themes are immutable once defined. to change colors, create a new theme.
 */
export interface Theme {
    /** unique theme identifier (kebab-case, e.g., "github-primer", "ibm-carbon") */
    readonly name: string;

    /** human-readable theme name for display (e.g., "GitHub", "IBM Carbon") */
    readonly label: string;

    /** compact display name contained in the full label */
    readonly shortLabel: string;

    /**
     * light mode unified adapter tokens.
     *
     * provides 72 tokens including layer system, border hierarchy, shadows,
     * and interaction states following the UnifiedTheme interface contract.
     */
    readonly lightUnified: UnifiedTheme;

    /**
     * dark mode unified adapter tokens.
     *
     * provides 72 tokens including layer system, border hierarchy, shadows,
     * and interaction states following the UnifiedTheme interface contract.
     */
    readonly darkUnified: UnifiedTheme;
}

/**
 * theme registry mapping theme names to theme definitions.
 * all registered themes available for selection.
 *
 * example:
 * ```typescript
 * const themes: ThemeRegistry = {
 *   "github": githubTheme,
 *   "cinexplorer-custom": cinexplorerTheme,
 * };
 * ```
 */
export type ThemeRegistry = Readonly<Record<string, Theme>>;
