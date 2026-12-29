import type { MouseEvent } from "react";

/**
 * where a row's arrow lies over its edge. a second click meant for an arrow that has just gone lands here for a moment,
 * not on the card beneath
 */
export function rowArrowPlace(hidden: boolean) {
    return {
        position: "absolute",
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: "docked",
        rounded: "full",
        visibility: hidden ? "hidden" : "visible",
        transition: hidden ? "visibility 0s 0.5s" : undefined,
        // the press leaves focus where the arrow handed it
        onMouseDown: hidden
            ? (event: MouseEvent) => event.preventDefault()
            : undefined,
    } as const;
}

/** a row's round arrow, which fades at its edge but stays mounted, out of reach while hidden */
export function rowArrowProps(hidden: boolean) {
    return {
        variant: "solid",
        size: "xl",
        // the same press at every text size
        boxSize: "48px",
        minW: "48px",
        rounded: "full",
        inert: hidden,
        "aria-hidden": hidden || undefined,
        tabIndex: hidden ? -1 : undefined,
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? "none" : "auto",
        transition: "opacity 0.25s ease",
        _motionReduce: { transition: "none" },
    } as const;
}
