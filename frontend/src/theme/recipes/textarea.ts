import { defineRecipe } from "@chakra-ui/react";
import { touchFieldText } from "@/theme/touch-field-text";
import { fieldBorder } from "@/theme/field-fill";

/** Chakra's textarea recipe, with 16px text on touch screens */
export const textareaRecipe = defineRecipe({
    base: touchFieldText,
    variants: {
        variant: {
            // fills with the field color for panels, dialogs and the nav bar, where most fields sit
            outline: {
                bg: "field-02",
                borderColor: fieldBorder["field-02"].rest,
            },
        },
    },
});
