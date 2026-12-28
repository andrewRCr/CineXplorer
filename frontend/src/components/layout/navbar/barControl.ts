import { defineStyle } from "@chakra-ui/react";
import { pressArea } from "@/theme/touch-target";

/**
 * a control of the narrow top bar: round-ended, a full-size touch target but never so tall that its focus ring leaves
 * the bar, and drawn only while hovered, pressed or focused. where the row runs out of room it narrows, after the
 * wordmark has. from `lg` the control keeps its own look.
 */
export const barControl = defineStyle({
    lgDown: {
        flex: "0 1 auto",
        w: "auto",
        minW: "24px",
        // the ring is 2px wide and 2px clear, above and below
        h: "min(3rem, 100% - 8px)",
        borderRadius: "full",
        overflow: "hidden",
        _hover: { bg: "layer-hover-01", color: "foreground" },
        _active: { bg: "layer-active-01", color: "foreground" },
        _expanded: { bg: "layer-active-01", color: "foreground" },
    },
});

/** the same for a control that is an icon alone */
export const barIconControl = defineStyle({
    lgDown: { ...barControl.lgDown, flex: "0 1 3rem", px: "0" },
});

/** a press area for a control of the wide bar alone: the narrow bar's controls are sized by the bar */
export const wideBarPress = defineStyle({ lg: pressArea() });
