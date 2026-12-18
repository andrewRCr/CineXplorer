import type { PointerEvent as ReactPointerEvent } from "react";

// where the pointer was last seen, recorded after the page's own handlers have seen the event: each move, and before
// the first move the place the pointer was first seen arriving
let last: { x: number; y: number } | null = null;

if (typeof window !== "undefined") {
    const note = (event: PointerEvent) => {
        if (event.pointerType !== "touch")
            last = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointermove", note, { passive: true });
    window.addEventListener(
        "pointerover",
        (event) => {
            if (last === null) note(event);
        },
        { passive: true },
    );
}

/**
 * whether a pointer event is the pointer moving. a scroll, a page loading, or a title over a poster closing puts
 * something new under a resting pointer: the browser reports the pointer arriving there, and some browsers a move at
 * the same place. an arrival is never a move, and a move counts only away from where the pointer was last seen.
 */
export function pointerMoved(event: ReactPointerEvent) {
    return (
        event.type === "pointermove" &&
        event.pointerType !== "touch" &&
        last !== null &&
        (event.clientX !== last.x || event.clientY !== last.y)
    );
}

/** keeps a card control's name shut until the pointer moves on it; the library skips a prevented event */
export function holdUnlessMoved(event: ReactPointerEvent) {
    if (!pointerMoved(event)) event.preventDefault();
}
