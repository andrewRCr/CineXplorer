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
 * - bottom-bar (7): a narrow window's floating bar, above the page and its footer
 * - back-to-top (8): above the bottom bar, and below open filter pop-ups and the top bar
 * - the filter bar (9): over the floating controls, and raised above the navbar when a range list opens
 * - navbar (10): top bar and its search suggestions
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
         * used for: the application footer, below the floating bar
         */
        footer: { value: 6 },

        /**
         * bottom bar z-index
         * used for: the floating bar of a narrow window
         * appears above the page and its footer but below the filter bar, which can reach it in a short window
         */
        "bottom-bar": { value: 7 },

        /**
         * back to top z-index
         * used for: the button that returns to the top of a page
         * appears above the floating bar, below the filter bar so that an open pop-up lies over it, and below the top
         * bar, which it can reach in a short window
         */
        "back-to-top": { value: 8 },

        /**
         * navbar z-index
         * used for: the top bar and its search suggestions, above the floating bar and the filter bar at rest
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
