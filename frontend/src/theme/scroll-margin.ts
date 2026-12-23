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

/**
 * for the page's content: whatever in it takes focus or is scrolled to comes to rest clear of the open bars, and of a
 * narrow window's back to top while that shows, with room for its focus ring. it names every element inside, since a
 * scroll margin isn't inherited.
 */
export const clearOfTheBars: SystemStyleObject = {
    [`& :not(${leftOut})`]: {
        scrollMarginTop:
            "calc(var(--chakra-sizes-layout-navbar) + var(--filter-bar-height, 0px) + var(--chakra-spacing-2))",
        scrollMarginBottom: {
            base: "calc(var(--chakra-sizes-layout-bottom-bar-clearance) + var(--back-to-top-room, 0px) + var(--chakra-spacing-2))",
            lg: "var(--chakra-spacing-2)",
        },
    },
};

/** room for a keyboard focus ring, 2px wide and 2px clear of its control, at the edge of what it is scrolled into */
export const ringRoom = "var(--chakra-spacing-1)";
