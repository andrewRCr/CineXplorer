import { defineStyle, type SystemStyleObject } from "@chakra-ui/react";

/** a touch target's least size, in pixels so that it holds at every text size */
export const touchSize = defineStyle({ minW: "48px", minH: "48px" });

/** styles for where a finger is likely to press: below `lg`, and at any width where the main pointer can't hover */
export function onTouch(style: SystemStyleObject) {
    return defineStyle({ lgDown: style, "@media (hover: none)": style });
}

/**
 * a control at least 48px wide and 48px tall where a finger is likely to press it. elsewhere the control keeps its
 * recipe's size.
 */
export const touchTarget = onTouch(touchSize);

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
    return defineStyle({ position: "relative", ...onTouch({ _after: layer }) });
}

/** `pressArea` for a control this tall with text right above it: where the area applies, the control moves clear of it */
export function pressAreaUnder(height: string) {
    return [pressArea(), onTouch({ mt: pressRoom(height) })];
}

/**
 * how far a press area passes the top and the foot of a control this tall: the room to leave between the control and
 * text or another control, so that the area covers neither
 *
 *     mt={`max({spacing.2}, ${pressRoom("{sizes.9}")})`}
 */
export function pressRoom(height: string) {
    return `max(0px, 24px - ${height} / 2)`;
}
