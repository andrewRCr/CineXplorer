import { defineSlotRecipe } from "@chakra-ui/react";
import { drawerAnatomy } from "@chakra-ui/react/anatomy";

/**
 * drawer recipe override
 *
 * draws the backdrop in the theme's `backdrop` role rather than Chakra's fixed `blackAlpha.500`.
 * a closing sheet leaves with its backdrop. Chakra's takes twice as long and creeps at its end, and Safari colors the
 * area behind its bottom bar from the sheet until it has left the page.
 * slots come from Chakra's anatomy because configured slot lists merge with Chakra's by position.
 */
export const drawerRecipe = defineSlotRecipe({
    slots: drawerAnatomy.keys(),
    base: {
        backdrop: { bg: "backdrop" },
        content: {
            _closed: {
                animationDuration: "moderate",
                animationTimingFunction: "ease-in",
            },
        },
    },
});
