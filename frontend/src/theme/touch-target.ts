import { defineStyle } from "@chakra-ui/react";

/**
 * a control at least 48px wide and 48px tall where a finger is likely to press it: below `lg`, and at any width where
 * the main pointer can't hover. elsewhere the control keeps its recipe's size.
 */
export const touchTarget = defineStyle({
    lgDown: { minW: "12", minH: "12" },
    "@media (hover: none)": { minW: "12", minH: "12" },
});
