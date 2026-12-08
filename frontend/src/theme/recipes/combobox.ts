import { defineSlotRecipe } from "@chakra-ui/react";
import { comboboxAnatomy } from "@chakra-ui/react/anatomy";
import { listItemHighlight } from "@/theme/list-item-highlight";
import { touchFieldText } from "@/theme/touch-field-text";

export const comboboxRecipe = defineSlotRecipe({
    slots: comboboxAnatomy.keys(),
    base: {
        content: {
            bg: "popover",
            color: "foreground",
            borderColor: "border-subtle-02",
        },
        item: {
            _highlighted: listItemHighlight,
        },
        input: touchFieldText,
    },
});
