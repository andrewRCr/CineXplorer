import { defineRecipe } from "@chakra-ui/react";
import { touchFieldText } from "@/theme/touch-field-text";

/** Chakra's textarea recipe, with text of at least 16px on touch screens */
export const textareaRecipe = defineRecipe({
    base: {
        ...touchFieldText,
        // the lines keep their room where the text stays larger than the browser's
        "@media (hover: none)": {
            ...touchFieldText["@media (hover: none)"],
            lineHeight: "max(1.25rem, 20px)",
        },
    },
    variants: {
        variant: {
            // light mode fills a field with the layer above the panels, dialogs and nav bar most fields sit on
            outline: { bg: "field-02" },
        },
    },
});
