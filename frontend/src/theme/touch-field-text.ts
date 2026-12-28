import { defineStyle } from "@chakra-ui/react";

/**
 * text fields follow the browser's text size where the pointer can't hover, but never go under 16px: a phone's browser
 * zooms into a focused field whose text is smaller, and stays zoomed. elsewhere each field keeps its size's own text.
 */
export const touchFieldText = defineStyle({
    "@media (hover: none)": { fontSize: "max({fontSizes.md}, 16px)" },
});
