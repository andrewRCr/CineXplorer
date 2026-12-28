import type { MouseEvent } from "react";

/** whether a press on a link opens it in this tab, and nothing has handled the press already */
export function isSameTabPress(event: MouseEvent<HTMLAnchorElement>) {
    return (
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !event.currentTarget.hasAttribute("target")
    );
}
