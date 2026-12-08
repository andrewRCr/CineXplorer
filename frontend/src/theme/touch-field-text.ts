import { defineStyle } from "@chakra-ui/react";

/**
 * text fields read 16px where the pointer can't hover: a phone's browser zooms into a focused field whose text is
 * under 16px, and stays zoomed. elsewhere each field keeps its size's own text
 */
export const touchFieldText = defineStyle({
    "@media (hover: none)": { fontSize: "md" },
});
