/**
 * unified theme adapter - public API
 *
 * central export point for the theme adapter system. provides factory function
 * to create UnifiedTheme instances from design system themes.
 *
 * **architecture:**
 * ```
 * design system palettes → adapters → UnifiedTheme → components
 *                           (this layer)
 * ```
 *
 * **usage in theme system:**
 * ```typescript
 * import { createUnifiedTheme } from "./color";
 *
 * // create adapted theme
 * const unifiedTheme = createUnifiedTheme("github", "light");
 *
 * // use in Chakra system creation
 * const system = createThemeSystem(unifiedTheme);
 * ```
 */

// type exports
export type { UnifiedTheme } from "./types";
import type { UnifiedTheme } from "./types";

// adapter function exports
export { createMarqueeAdapter } from "./adapters/marquee";
export { createGithubAdapter } from "./adapters/github-primer";
export { createCarbonAdapter } from "./adapters/ibm-carbon";
export { createPajamasAdapter } from "./adapters/gitlab-pajamas";
export { createMaterialAdapter } from "./adapters/material-design-3";

// import for use within this module
import { createMarqueeAdapter } from "./adapters/marquee";
import { createGithubAdapter } from "./adapters/github-primer";
import { createCarbonAdapter } from "./adapters/ibm-carbon";
import { createPajamasAdapter } from "./adapters/gitlab-pajamas";
import { createMaterialAdapter } from "./adapters/material-design-3";

// utility exports (for adapter implementations)
export {
    adjustColor,
    deriveBorderHierarchy,
    deriveInteractionStates,
    deriveLayer03,
    isLightColor,
} from "./utils";

// shadow value exports
export { getShadowValues } from "./shadows";

// extension exports
export { createExtensions } from "./extensions";

/**
 * supported design system theme names
 */
export type ThemeName =
    | "marquee"
    | "github-primer"
    | "ibm-carbon"
    | "gitlab-pajamas"
    | "material-design-3";

/**
 * factory function to create a UnifiedTheme from design system identifier
 *
 * @param themeName - design system identifier (marquee, github-primer, ibm-carbon, gitlab-pajamas, material-design-3)
 * @param mode - color mode (light or dark)
 * @returns UnifiedTheme with the palette mapped to semantic color roles
 *
 * @throws {Error} if theme name is invalid or adapter not yet implemented
 *
 * @example
 * ```typescript
 * // create GitHub Primer light mode theme
 * const githubLight = createUnifiedTheme("github-primer", "light");
 *
 * // create IBM Carbon dark mode theme
 * const carbonDark = createUnifiedTheme("ibm-carbon", "dark");
 * ```
 */
export function createUnifiedTheme(
    themeName: ThemeName,
    mode: "light" | "dark",
): UnifiedTheme {
    switch (themeName) {
        case "marquee":
            return createMarqueeAdapter(mode);
        case "github-primer":
            return createGithubAdapter(mode);
        case "ibm-carbon":
            return createCarbonAdapter(mode);
        case "gitlab-pajamas":
            return createPajamasAdapter(mode);
        case "material-design-3":
            return createMaterialAdapter(mode);
        default:
            throw new Error(`Unknown theme: ${themeName as string}`);
    }
}
