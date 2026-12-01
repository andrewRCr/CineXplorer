/**
 * layout foundation tokens
 *
 * base layout size values used throughout the application.
 * these are the source of truth for all layout dimensions.
 *
 * usage: referenced by semantic tokens using Chakra's token reference syntax
 * example: `{sizes.navbar-height}` in semantic token definitions.
 */

export const layoutFoundations = {
    sizes: {
        /**
         * footer height - Approximate height for footer component
         * note: footer height is fluid based on content, this is an estimate
         */
        "footer-height": { value: "64px" },

        /**
         * sub-nav QuickBrowseBar height - The primary filter bar on collection pages
         * present when browse controls are shown; collapses on scroll down, expands on scroll up.
         * calculation: py(2) ~8px + controls ~32px + py(2) ~8px + border 1px = ~49px, rounded to 52px.
         */
        "subnav-quick-bar-height": { value: "52px" },

        /**
         * sub-nav AdvancedFiltersPanel height - Drawer toggled open from QuickBrowseBar
         * this is an estimate; actual height varies slightly based on content.
         * used for top padding calculation when advanced panel drawer is open.
         */
        "subnav-advanced-drawer-height": { value: "200px" },
    },
};
