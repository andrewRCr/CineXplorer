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

        /**
         * footer layout token
         * references foundation token - same on all breakpoints
         */
        "layout-footer": {
            value: "{sizes.footer-height}",
        },

        /**
         * sub-nav layout token (QuickBrowseBar height)
         * references foundation token - same on all breakpoints
         * the least room pages with browse controls leave for it; the bar's measured height takes over from there
         */
        "layout-subnav": {
            value: "{sizes.subnav-quick-bar-height}",
        },
    },
};
