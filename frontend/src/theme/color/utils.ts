/**
 * token derivation utilities
 *
 * helper functions for generating "unofficial" tokens from official design system
 * tokens. these utilities ensure consistent derivation logic across all theme adapters.
 *
 * **derivation categories:**
 * 1. **border hierarchy:** generate per-layer border tokens from base border colors
 * 2. **interaction states:** generate hover/selected/active states from layer colors
 * 3. **layer system:** derive missing layers for themes that don't provide all three
 *
 * **design philosophy:**
 * - derivations follow design system principles (e.g., Carbon's progressive layering)
 * - clearly marked as "unofficial" in adapter implementations
 * - fallback behavior: conservative, safe defaults if derivation can't be perfect
 *
 * related: ADR-005 (Section: Derived Tokens for Consistency).
 */

/**
 * lighten or darken a hex color by a percentage
 *
 * **usage:**
 * - positive percentage: lighten (add white)
 * - negative percentage: darken (add black)
 *
 * @param hex - hex color code (with or without #)
 * @param percent - percentage to lighten (+) or darken (-), range: -100 to 100
 * @returns adjusted hex color
 *
 * @example
 * ```typescript
 * adjustColor("#393939", 20)  // lighten by 20% → "#6f6f6f"
 * adjustColor("#ffffff", -10) // darken by 10% → "#e6e6e6"
 * ```
 */
export function adjustColor(hex: string, percent: number): string {
    // remove # if present
    hex = hex.replace("#", "");

    // parse RGB
    const r = Number.parseInt(hex.substring(0, 2), 16);
    const g = Number.parseInt(hex.substring(2, 4), 16);
    const b = Number.parseInt(hex.substring(4, 6), 16);

    // calculate adjustment
    const adjust = (value: number) => {
        const adjusted =
            percent > 0
                ? value + ((255 - value) * percent) / 100 // lighten
                : value + (value * percent) / 100; // darken
        return Math.round(Math.max(0, Math.min(255, adjusted)));
    };

    // apply adjustment
    const newR = adjust(r);
    const newG = adjust(g);
    const newB = adjust(b);

    // convert back to hex
    const toHex = (value: number) => value.toString(16).padStart(2, "0");
    return `#${toHex(newR)}${toHex(newG)}${toHex(newB)}`;
}

/**
 * derive complete border hierarchy from base subtle and strong border colors.
 *
 * **pattern selection:**
 *
 * - `alternating` (2-tier): light mode with alternating layer pattern (ADR-008)
 *   - returns same values for all layers (2 distinct colors total)
 *   - use when: light mode where layers alternate (white ↔ gray ↔ white) per
 *     Carbon's architectural pattern adopted project-wide
 *   - rationale: same border visible on both white and gray backgrounds,
 *     no per-layer adjustment needed
 *
 * - `progressive` (5-tier): dark mode with progressive layer lightening (ADR-008)
 *   - returns distinct values per layer (5 distinct colors total)
 *   - use when: dark mode where layers progressively lighten (darker → lighter)
 *     per Carbon's architectural pattern adopted project-wide
 *   - rationale: each layer lighter than previous, borders must lighten too
 *     to maintain visibility on progressively lighter backgrounds
 *
 * **design philosophy:**
 * follows IBM Carbon's architectural pattern where border complexity matches
 * layer elevation strategy. the alternating layer pattern (adopted project-wide
 * for light mode in ADR-008) doesn't require per-layer border adjustments, while
 * the progressive layer pattern (used for dark mode) requires borders to adjust
 * per layer for consistent visibility.
 *
 * **delta matching:**
 * progressive mode uses Carbon's official deltas (compound adjustments):
 * - subtle-00 → subtle-02: +12.6% lightening
 * - strong-01 → strong-02: +20.8% lightening
 * - strong-02 → strong-03: +23.7% lightening (compound).
 *
 * @param baseSubtle - subtle border color from design system
 * @param baseStrong - strong/emphasis border color from design system
 * @param pattern - 'alternating' (light/2-tier) or 'progressive' (dark/5-tier)
 * @returns complete 5-token border hierarchy
 *
 * @see ADR-008 (Adopt Carbon Light Alternating Layers)
 *
 * @example
 * ```typescript
 * // Primer Light (alternating layer pattern)
 * const borders = deriveBorderHierarchy('#d1d9e0', '#818b98', 'alternating');
 * // returns: all subtle tokens = #d1d9e0, all strong tokens = #818b98
 * ```
 *
 * @example
 * ```typescript
 * // Primer Dark (progressive layer pattern)
 * const borders = deriveBorderHierarchy('#30363d', '#656c76', 'progressive');
 * // returns: 5 distinct values with Carbon-matched progression
 * ```
 */
export function deriveBorderHierarchy(
    baseSubtle: string,
    baseStrong: string,
    pattern: "alternating" | "progressive",
): {
    subtle00: string;
    subtle01: string;
    subtle02: string;
    strong01: string;
    strong02: string;
    strong03: string;
} {
    if (pattern === "alternating") {
        // 2-tier system: all layers use same border values
        // works because alternating layer pattern (white ↔ gray) means
        // same border is visible on both backgrounds
        return {
            subtle00: baseSubtle,
            subtle01: baseSubtle, // same as 00
            subtle02: baseSubtle, // same as 00
            strong01: baseStrong,
            strong02: baseStrong, // same as 01
            strong03: baseStrong, // same as 01
        };
    }

    // 6-tier system: progressive lightening per layer
    // each layer is lighter than previous, borders must lighten too
    // to maintain visibility. uses Carbon's official deltas (compound).
    const strong02 = adjustColor(baseStrong, 20.8);
    return {
        subtle00: baseSubtle,
        subtle01: adjustColor(baseSubtle, 6.3), // midpoint between 00 and 02
        subtle02: adjustColor(baseSubtle, 12.6), // Carbon delta
        strong01: baseStrong,
        strong02: strong02, // Carbon delta
        strong03: adjustColor(strong02, 23.7), // compound adjustment
    };
}

/**
 * blend two colors using opacity overlay calculation.
 *
 * implements Material Design 3's state layer approach where foreground
 * color is overlaid at specified opacity on base layer color.
 *
 * formula: (1 - opacity) * baseRGB + opacity * overlayRGB.
 *
 * @param baseColor - base layer hex color (e.g., "#f4f4f4")
 * @param overlayColor - foreground hex color to overlay (e.g., "#161616")
 * @param opacity - overlay opacity (0.0 to 1.0, e.g., 0.08 for 8%)
 * @returns blended hex color
 *
 * @example
 * ```typescript
 * // Carbon light mode hover
 * blendColors("#f4f4f4", "#161616", 0.08)
 * // returns: "#e2e2e2" (layer-01 with 8% foreground overlay)
 * ```
 */
export function blendColors(
    baseColor: string,
    overlayColor: string,
    opacity: number,
): string {
    // remove # if present
    const base = baseColor.replace("#", "");
    const overlay = overlayColor.replace("#", "");

    // parse RGB values
    const baseR = Number.parseInt(base.substring(0, 2), 16);
    const baseG = Number.parseInt(base.substring(2, 4), 16);
    const baseB = Number.parseInt(base.substring(4, 6), 16);

    const overlayR = Number.parseInt(overlay.substring(0, 2), 16);
    const overlayG = Number.parseInt(overlay.substring(2, 4), 16);
    const overlayB = Number.parseInt(overlay.substring(4, 6), 16);

    // apply opacity overlay formula
    const blendedR = Math.round((1 - opacity) * baseR + opacity * overlayR);
    const blendedG = Math.round((1 - opacity) * baseG + opacity * overlayG);
    const blendedB = Math.round((1 - opacity) * baseB + opacity * overlayB);

    // convert back to hex
    const toHex = (value: number) => value.toString(16).padStart(2, "0");
    return `#${toHex(blendedR)}${toHex(blendedG)}${toHex(blendedB)}`;
}

/**
 * derive interaction state colors using improved opacity overlay approach.
 *
 * per ADR-009 and ADR-016, all themes use universal opacity overlay calculation for consistency
 * across themes and compatibility with ADR-008's alternating layer pattern.
 *
 * overlay percentages improved from Material Design 3 defaults (8%/10%/10%) to (12%/16%/16%)
 * for better contrast and visibility across theme combinations. selected = active maintains
 * MD3's semantic equivalence (focus = press).
 *
 * @param layerColor - base layer color (e.g., "#f4f4f4" for layer-01)
 * @param foregroundColor - theme foreground color (e.g., "#161616" in light mode)
 * @returns interaction states with opacity overlays applied
 *
 * @example
 * ```typescript
 * // IBM Carbon light mode
 * deriveInteractionStates("#f4f4f4", "#161616")
 * // returns:
 * // {
 * //   hover: "#dbdbdb",    // 12% foreground overlay (improved from MD3's 8%)
 * //   selected: "#cecece", // 16% foreground overlay (improved from MD3's 10%, equals active)
 * //   active: "#cecece"    // 16% foreground overlay (improved from MD3's 10%, equals selected)
 * // }
 * ```
 */
export function deriveInteractionStates(
    layerColor: string,
    foregroundColor: string,
): {
    hover: string;
    selected: string;
    active: string;
} {
    return {
        hover: blendColors(layerColor, foregroundColor, 0.12), // 12% overlay (improved from MD3's 8% for better contrast)
        selected: blendColors(layerColor, foregroundColor, 0.16), // 16% overlay (improved from MD3's 10%, aligns with active per ADR-016)
        active: blendColors(layerColor, foregroundColor, 0.16), // 16% overlay (improved from MD3's 10%, aligns with selected per ADR-016)
    };
}

/**
 * derive layer-03 color when design system doesn't provide it
 *
 * **strategy:**
 * - for themes with layer progression (like Carbon): continue the progression pattern
 * - for themes using shadows (like Primer): use layer-02 value (shadows provide differentiation)
 *
 * **progression calculation:**
 * - light mode: `layer-03` = `layer-02` - (`layer-01` - `layer-02`)
 * - dark mode: `layer-03` = `layer-02` + (`layer-02` - `layer-01`)
 *
 * @param layer01 - first layer color
 * @param layer02 - second layer color
 * @param useShadows - whether theme uses shadows for elevation (if true, returns layer-02)
 * @returns derived layer-03 color
 *
 * @example
 * ```typescript
 * // GitHub Primer (shadow-based): returns layer-02
 * const layer03 = deriveLayer03("#f6f8fa", "#ffffff", true);
 * // returns: "#ffffff" (same as layer-02, shadows differentiate)
 *
 * // IBM Carbon (layer-based): continues progression
 * const layer03 = deriveLayer03("#262626", "#393939", false);
 * // returns: "#4c4c4c" (continues progression)
 * ```
 */
export function deriveLayer03(
    layer01: string,
    layer02: string,
    useShadows: boolean,
): string {
    if (useShadows) {
        // shadow-based themes: layer-03 = layer-02 (shadows provide differentiation)
        return layer02;
    }

    // layer-based themes: continue progression
    // calculate the difference between layer-01 and layer-02
    const parseHex = (hex: string) => {
        hex = hex.replace("#", "");
        return {
            r: Number.parseInt(hex.substring(0, 2), 16),
            g: Number.parseInt(hex.substring(2, 4), 16),
            b: Number.parseInt(hex.substring(4, 6), 16),
        };
    };

    const color1 = parseHex(layer01);
    const color2 = parseHex(layer02);

    // calculate progression (double the difference)
    const r = Math.round(color2.r + (color2.r - color1.r));
    const g = Math.round(color2.g + (color2.g - color1.g));
    const b = Math.round(color2.b + (color2.b - color1.b));

    // clamp to valid range
    const clamp = (value: number) => Math.max(0, Math.min(255, value));
    const toHex = (value: number) => value.toString(16).padStart(2, "0");

    return `#${toHex(clamp(r))}${toHex(clamp(g))}${toHex(clamp(b))}`;
}

/**
 * check if a color is "light" (luminance > 0.5).
 *
 * useful for determining whether to use light or dark text on a background.
 *
 * @param hex - hex color code
 * @returns true if color is light, false if dark
 *
 * @example
 * ```typescript
 * isLightColor("#ffffff") // true
 * isLightColor("#000000") // false
 * isLightColor("#808080") // true (borderline, but > 0.5)
 * ```
 */
export function isLightColor(hex: string): boolean {
    hex = hex.replace("#", "");
    const r = Number.parseInt(hex.substring(0, 2), 16) / 255;
    const g = Number.parseInt(hex.substring(2, 4), 16) / 255;
    const b = Number.parseInt(hex.substring(4, 6), 16) / 255;

    // calculate relative luminance (ITU-R BT.709)
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luminance > 0.5;
}
