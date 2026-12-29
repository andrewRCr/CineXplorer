import { defineRecipe } from "@chakra-ui/react";
import { touchFieldText } from "@/theme/touch-field-text";

/** Chakra's input recipe, with text of at least 16px on touch screens */
export const inputRecipe = defineRecipe({
    base: touchFieldText,
    variants: {
        variant: {
            // light mode fills a field with the layer above the panels, dialogs and nav bar most fields sit on
            outline: { bg: "field-02" },
        },
    },
});
