import { defineSlotRecipe } from "@chakra-ui/react";
import { dialogAnatomy } from "@chakra-ui/react/anatomy";

/**
 * dialog recipe override
 *
 * draws the backdrop in the theme's `backdrop` role rather than Chakra's fixed `blackAlpha.500`, and blurs the page
 * behind it.
 * slots come from Chakra's anatomy because configured slot lists merge with Chakra's by position.
 */
export const dialogRecipe = defineSlotRecipe({
    slots: dialogAnatomy.keys(),
    base: {
        backdrop: { bg: "backdrop", backdropFilter: "blur(4px)" },
    },
});
