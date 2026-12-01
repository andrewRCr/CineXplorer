import { defineSlotRecipe } from "@chakra-ui/react";
import { menuAnatomy } from "@chakra-ui/react/anatomy";
import { listItemHighlight } from "@/theme/list-item-highlight";

/**
 * menu recipe override
 *
 * a menu keeps focus on its list and marks the item under the keyboard or pointer with `data-highlighted`,
 * so the highlight is the item's focus indicator. a chosen radio or checkbox item shows its check mark
 * independently of the highlight.
 *
 * slots come from Chakra's anatomy because configured slot lists merge with Chakra's by position.
 */
export const menuRecipe = defineSlotRecipe({
    slots: menuAnatomy.keys(),
    variants: {
        variant: {
            subtle: {
                item: {
                    _highlighted: listItemHighlight,
                },
            },
        },
    },
});
