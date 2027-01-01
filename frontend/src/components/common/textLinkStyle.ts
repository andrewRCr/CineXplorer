import { defineStyle } from "@chakra-ui/react";

/** how words that act as a link look within text, shared by `TextLink` and the buttons drawn like one */
export const textLinkStyle = defineStyle({
    color: "tertiary",
    textDecoration: "underline",
    textUnderlineOffset: "2px",
    textDecorationThickness: "1px", // browser default, explicit for consistency
    _hover: { color: "tertiary-hover" },
    _focus: {
        outline: "2px solid",
        outlineColor: "ring",
        outlineOffset: "2px",
    },
});
