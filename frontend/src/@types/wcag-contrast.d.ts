/**
 * type declarations for wcag-contrast
 *
 * the wcag-contrast library doesn't ship with TypeScript types.
 * this provides minimal type declarations for our usage.
 *
 * package: wcag-contrast@3.0.0
 * repository: https://github.com/tmcw/wcag-contrast
 */

declare module "wcag-contrast" {
    /**
     * calculate WCAG contrast ratio between two hex colors
     * @param fg - foreground hex color, with an optional # prefix
     * @param bg - background hex color, with an optional # prefix
     * @returns contrast ratio (e.g., 4.52 for 4.52:1)
     */
    export function hex(fg: string, bg: string): number;

    /**
     * calculate WCAG contrast ratio between two RGB colors
     */
    export function rgb(
        fg: [number, number, number],
        bg: [number, number, number],
    ): number;

    /**
     * calculate WCAG contrast ratio between two relative luminance values
     * @param a - first relative luminance value (0 to 1)
     * @param b - second relative luminance value (0 to 1)
     * @returns contrast ratio (e.g., 4.52 for 4.52:1)
     */
    export function luminance(a: number, b: number): number;

    /**
     * get WCAG score level for a contrast ratio
     * @returns "AAA", "AA", "AA Large", or "Fail"
     */
    export function score(ratio: number): "AAA" | "AA" | "AA Large" | "Fail";
}
