/**
 * z-index semantic tokens
 *
 * defines stacking context for application layers.
 * uses semantic naming to convey meaning rather than arbitrary numbers.
 *
 * scale philosophy:
 * - base (1): default content layer
 * - debug (5): theme and layout debug tools
 * - footer (6): footer above content
 * - navbar (10): primary navigation, always on top of content
 * - dropdown (9999): overlays, modals, tooltips (must appear above everything).
 */

export const zIndexSemanticTokens = {
    zIndex: {
        /**
         * base z-index for standard content
         * used for: cards, content sections, default elements
         */
        base: { value: 1 },

        /**
         * theme debug tool z-index
         * used for: ThemeDebug page sticky header
         */
        "theme-debug": { value: 5 },

        /**
         * layout debug tool z-index
         * used for: LayoutDebug page sticky header
         */
        "layout-debug": { value: 5 },

        /**
         * footer z-index
         * used for: application footer
         * appears above content but below navbar
         */
        footer: { value: 6 },

        /**
         * navbar z-index
         * used for: primary navigation bar
         * always visible above content
         */
        navbar: { value: 10 },

        /**
         * dropdown z-index
         * used for: dropdowns, modals, tooltips, overlays
         * must appear above all other application content
         */
        dropdown: { value: 9999 },
    },
};
