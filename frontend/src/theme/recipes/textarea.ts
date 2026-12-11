import { defineRecipe } from "@chakra-ui/react";
import { touchFieldText } from "@/theme/touch-field-text";

/** Chakra's textarea recipe, with 16px text on touch screens */
export const textareaRecipe = defineRecipe({
    base: touchFieldText,
});
