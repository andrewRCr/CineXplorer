import { defineStyle } from "@chakra-ui/react";

/** a touch target's least size, in pixels so that it holds at every text size */
export const touchSize = defineStyle({ minW: "48px", minH: "48px" });

/**
 * a control at least 48px wide and 48px tall where a finger is likely to press it: below `lg`, and at any width where
 * the main pointer can't hover. elsewhere the control keeps its recipe's size.
 */
export const touchTarget = defineStyle({
    lgDown: touchSize,
    "@media (hover: none)": touchSize,
});

type Side = "top" | "right" | "bottom" | "left";

/**
 * a control that looks the same but takes a press over a larger area where `touchTarget` applies: an invisible layer
 * on it reaches 24px from its center each way, and always covers the control itself. `reach` cuts a side back, as a
 * length from the center: half the distance to a nearer neighbor's center, or "0px" to stop at the control's own edge
 *
 *     <IconButton css={pressArea({ right: "20px" })} />
 */
export function pressArea(reach: Partial<Record<Side, string>> = {}) {
    const inset = (side: Side) =>
        `min(0px, calc(50% - ${reach[side] ?? "24px"}))`;
    const layer = defineStyle({
        content: '""',
        position: "absolute",
        top: inset("top"),
        right: inset("right"),
        bottom: inset("bottom"),
        left: inset("left"),
    });
    return defineStyle({
        position: "relative",
        lgDown: { _after: layer },
        "@media (hover: none)": { _after: layer },
    });
}
