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
         * footer layout token
         * references foundation token - same on all breakpoints
         */
        "layout-footer": {
            value: "{sizes.footer-height}",
        },

        /**
         * sub-nav layout token (QuickBrowseBar height)
         * references foundation token - same on all breakpoints
         * used for top offset on pages with browse controls
         *
         * when advanced drawer is open, add subnav-advanced-drawer-height:
         * calc(var(--chakra-sizes-layout-subnav) + var(--chakra-sizes-subnav-advanced-drawer-height))
         */
        "layout-subnav": {
            value: "{sizes.subnav-quick-bar-height}",
        },
    },
};
