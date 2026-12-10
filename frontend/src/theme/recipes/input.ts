import { defineRecipe } from "@chakra-ui/react";
import { touchFieldText } from "@/theme/touch-field-text";

/** Chakra's input recipe, with 16px text on touch screens */
export const inputRecipe = defineRecipe({
    base: touchFieldText,
});
