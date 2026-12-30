import type { SystemStyleObject } from "@chakra-ui/react";

/**
 * marks a part of the shell that is drawn inside the page, so the page's scroll margins leave it and its controls
 * alone: focus entering a bar must not move the page
 */
export const shellPart = { "data-shell": "" };

// a list, menu or tooltip the page draws inside itself scrolls within its own box, where the bars' room would be wrong
const layers =
    '[data-part="positioner"], [data-scope="tooltip"][data-part="content"]';
const leftOut = `[data-shell], [data-shell] *, ${layers}, :is(${layers}) *`;

const gap = "var(--chakra-spacing-2)";
/** what the bars at the window's top take of it, and a gap */
export const topRoom = `calc(var(--chakra-sizes-layout-navbar) + var(--filter-bar-height, 0px) + ${gap})`;
const bottomRoom = `calc(var(--chakra-sizes-layout-bottom-bar-clearance) + ${gap})`;
// a window with no height to spare keeps 3rem between the bars for a control. with less, the browser can leave one
// behind them.
const backToTopRoom = `min(var(--back-to-top-room, 0px), max(0px, 100dvh - ${topRoom} - ${bottomRoom} - 3rem))`;

/**
 * for the page's content: whatever in it takes focus or is scrolled to comes to rest clear of the open bars, and of a
 * narrow window's back to top while that shows and the window has the height for it, with room for its focus ring. it
 * names every element inside, since a scroll margin isn't inherited.
 */
export const clearOfTheBars: SystemStyleObject = {
    [`& :not(${leftOut})`]: {
        scrollMarginTop: topRoom,
        scrollMarginBottom: {
            base: `calc(${bottomRoom} + ${backToTopRoom})`,
            lg: gap,
        },
    },
};

/** room for a keyboard focus ring, 2px wide and 2px clear of its control, at the edge of what it is scrolled into */
export const ringRoom = "var(--chakra-spacing-1)";
