import type { PointerEvent as ReactPointerEvent } from "react";

// where the pointer last moved, recorded after the page's own handlers have seen the move
let last: { x: number; y: number } | null = null;

if (typeof window !== "undefined")
    window.addEventListener(
        "pointermove",
        (event) => {
            if (event.pointerType !== "touch")
                last = { x: event.clientX, y: event.clientY };
        },
        { passive: true },
    );

/**
 * whether a pointer event comes from a pointer at rest where it last moved. a scroll, or a title over a poster
 * closing, puts something new under a resting pointer, and the browser reports the pointer arriving there.
 */
export function pointerAtRest(event: ReactPointerEvent) {
    return (
        event.pointerType !== "touch" &&
        last !== null &&
        event.clientX === last.x &&
        event.clientY === last.y
    );
}

/** keeps a card control's name shut when the control comes under a resting pointer; the library skips a prevented event */
export function holdUnderRestingPointer(event: ReactPointerEvent) {
    if (pointerAtRest(event)) event.preventDefault();
}
