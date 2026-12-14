import { defineSlotRecipe } from "@chakra-ui/react";
import { comboboxAnatomy } from "@chakra-ui/react/anatomy";
import { listItemHighlight } from "@/theme/list-item-highlight";
import { touchFieldText } from "@/theme/touch-field-text";
import { fieldBorder } from "@/theme/field-fill";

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
    variants: {
        variant: {
            // fills with the field color for panels, dialogs and the nav bar, where most fields sit
            outline: {
                input: {
                    bg: "field-02",
                    borderColor: fieldBorder["field-02"].rest,
                },
            },
        },
    },
});
