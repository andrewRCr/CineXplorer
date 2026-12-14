import { defineRecipe } from "@chakra-ui/react";
import { touchFieldText } from "@/theme/touch-field-text";

/** Chakra's textarea recipe, with 16px text on touch screens */
export const textareaRecipe = defineRecipe({
    base: touchFieldText,
    variants: {
        variant: {
            // light mode fills a field with the layer above the panels, dialogs and nav bar most fields sit on
            outline: { bg: "field-02" },
        },
    },
});
