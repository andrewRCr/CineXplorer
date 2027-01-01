/**
 * layout semantic tokens
 *
 * responsive layout tokens that adapt based on viewport size.
 * uses Chakra UI v3 token reference syntax to reference foundation values.
 *
 * token reference syntax: {sizes.token-name}
 * mode-aware syntax: { base: value, _dark: value }
 * breakpoint syntax: { base: mobileValue, lg: desktopValue }.
 */

export const layoutSemanticTokens = {
    sizes: {
        /**
         * layout tokens for major structural components
         * these use the 'layout.' namespace for clarity
         */

        /**
         * navbar layout token
         * one row, including its bottom border, at every breakpoint
         */
        "layout-navbar": { value: "65px" },

        /** the visible name beside the back arrow */
        "layout-back-link-label": { value: "320px" },

        /**
         * bottom bar layout token
         * the narrow window's floating bar: a full-size touch target and 6px on each side of it, folded or open
         */
        "layout-bottom-bar": { value: "calc(3rem + 12px)" },

        /**
         * bottom bar clearance token
         * from the window's foot to the open bar's top edge: its 12px lift, its height and the screen's safe area
         */
        "layout-bottom-bar-clearance": {
            value: "calc(3rem + 24px + env(safe-area-inset-bottom, 0px))",
        },

        /**
         * footer layout token
         * references foundation token - same on all breakpoints
         */
        "layout-footer": {
            value: "{sizes.footer-height}",
        },

        /**
         * sub-nav layout token for the filter bar's minimum height
         * references foundation token - same on all breakpoints
         * the least room pages with browse controls leave for it; the bar's measured height takes over from there
         */
        "layout-subnav": {
            value: "{sizes.subnav-filter-bar-height}",
        },
    },
};
