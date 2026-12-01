/**
 * shadow value definitions per design system
 *
 * provides shadow values for the three elevation levels (sm, md, lg) based on
 * each design system's official tokens or recommended values
 *
 * **design system strategies:**
 * - **GitHub Primer:** heavy shadow usage for elevation (official shadow tokens)
 * - **Marquee:** Carbon's conservative shadows
 * - **IBM Carbon:** minimal shadow usage, prefers layer color changes (light shadows optional)
 * - **GitLab Pajamas:** shadow-based elevation (official gl-shadow utilities)
 *
 * **source documentation:**
 * - GitHub Primer: @primer/primitives v8.x shadow tokens
 * - IBM Carbon: Carbon Design System elevation guidance
 * - GitLab Pajamas: design.gitlab.com elevation system
 */

/**
 * shadow values for a single theme/mode combination
 */
export interface ShadowValues {
    /** small shadow for subtle elevation (cards) */
    sm: string;
    /** medium shadow for moderate elevation (popovers, dropdowns) */
    md: string;
    /** large shadow for high elevation (modals, overlays) */
    lg: string;
}

/**
 * GitHub Primer shadow values (official tokens from @primer/primitives v8.x).
 *
 * Primer uses shadows heavily for elevation differentiation. all surfaces typically
 * use bgColor-default with varying shadow levels for depth.
 *
 * **light mode:**
 * - shadows use gray-ish rgba values with low opacity
 * - progressive depth: subtle → card → modal
 *
 * **dark mode:**
 * - similar shadow structure adapted for dark backgrounds
 * - slightly higher opacity for visibility
 */
export const primerShadows = {
    light: {
        sm: "0 1px 0 rgba(27, 31, 36, 0.04)",
        md: "0 3px 6px rgba(140, 149, 159, 0.15)",
        lg: "0 8px 24px rgba(140, 149, 159, 0.2)",
    },
    dark: {
        sm: "0 1px 0 rgba(0, 0, 0, 0.12)",
        md: "0 3px 6px rgba(0, 0, 0, 0.25)",
        lg: "0 8px 24px rgba(0, 0, 0, 0.4)",
    },
} as const;

/**
 * IBM Carbon shadow values (minimal, optional usage).
 *
 * Carbon prefers layer color progression (layer-01 → layer-02 → layer-03) over shadows.
 * shadows are used sparingly, mainly for tooltips and floating elements.
 *
 * **philosophy:** "let the layers do the work" - color changes indicate elevation.
 *
 * **light mode:**
 * - very subtle shadows if used
 * - most elevation communicated through background color changes
 *
 * **dark mode:**
 * - extremely subtle or no shadows
 * - layer progression provides sufficient visual hierarchy
 *
 * **note:** these values are conservative. Carbon components often use no shadow at all,
 * relying entirely on layer color differentiation.
 */
export const carbonShadows = {
    light: {
        sm: "0 1px 2px rgba(0, 0, 0, 0.06)",
        md: "0 2px 4px rgba(0, 0, 0, 0.08)",
        lg: "0 4px 8px rgba(0, 0, 0, 0.12)",
    },
    dark: {
        sm: "0 1px 2px rgba(0, 0, 0, 0.08)",
        md: "0 2px 4px rgba(0, 0, 0, 0.12)",
        lg: "0 4px 8px rgba(0, 0, 0, 0.16)",
    },
} as const;

/**
 * GitLab Pajamas shadow values (official gl-shadow utilities).
 *
 * Pajamas uses shadows for elevation similar to Primer. components like cards use
 * gl-shadow-sm, modals use gl-shadow-lg.
 *
 * **light mode:**
 * - clean, subtle shadows
 * - balanced depth without being too heavy
 *
 * **dark mode:**
 * - increased opacity for visibility against dark backgrounds
 * - similar structure to light mode with adjusted values
 *
 * **source:** design.gitlab.com elevation documentation, gitlab-ui component library
 */
export const pajamasShadows = {
    light: {
        sm: "0 1px 2px rgba(0, 0, 0, 0.12)",
        md: "0 2px 8px rgba(0, 0, 0, 0.15)",
        lg: "0 4px 16px rgba(0, 0, 0, 0.2)",
    },
    dark: {
        sm: "0 1px 2px rgba(0, 0, 0, 0.16)",
        md: "0 2px 8px rgba(0, 0, 0, 0.24)",
        lg: "0 4px 16px rgba(0, 0, 0, 0.32)",
    },
} as const;

/**
 * get shadow values for a specific design system.
 *
 * @param designSystem - design system identifier (uses ThemeName from index.ts)
 * @param mode - color mode (light or dark)
 * @returns shadow values for the specified system and mode
 * @throws Error if designSystem is not recognized (exhaustiveness check)
 *
 * **note:** Material Design 3 shadows not yet implemented - falls back to GitHub Primer.
 */
export function getShadowValues(
    designSystem:
        | "marquee"
        | "github-primer"
        | "ibm-carbon"
        | "gitlab-pajamas"
        | "material-design-3",
    mode: "light" | "dark",
): ShadowValues {
    switch (designSystem) {
        case "github-primer":
            return primerShadows[mode];
        case "marquee":
        case "ibm-carbon":
            return carbonShadows[mode];
        case "gitlab-pajamas":
            return pajamasShadows[mode];
        case "material-design-3":
            // Material Design 3 uses Primer shadows (design system preference)
            // Material's native elevation system intentionally not implemented
            return primerShadows[mode];
        default: {
            // exhaustiveness check: TypeScript will error if a case is missing
            const _exhaustiveCheck: never = designSystem;
            throw new Error(
                `Unhandled design system: ${String(_exhaustiveCheck)}`,
            );
        }
    }
}
