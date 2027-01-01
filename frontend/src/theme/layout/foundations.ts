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

        /** the filter bar's minimum height on collection pages */
        "subnav-filter-bar-height": { value: "52px" },
    },
};
