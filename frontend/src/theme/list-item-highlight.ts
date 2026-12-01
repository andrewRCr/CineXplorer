import { defineStyle } from "@chakra-ui/react";

export const listItemHighlight = defineStyle({
    bg: "tertiary",
    color: "on-tertiary",
    _highContrast: {
        outlineWidth: "2px",
        outlineStyle: "solid",
        outlineColor: "Highlight",
        outlineOffset: "-2px",
    },
});
