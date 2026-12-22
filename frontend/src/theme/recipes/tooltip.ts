import { defineSlotRecipe } from "@chakra-ui/react";
import { tooltipAnatomy } from "@chakra-ui/react/anatomy";

/**
 * tooltip slot recipe implementing semantic token styling
 *
 * uses the popover/on-popover tokens.
 * arrow included by default for visual clarity.
 * a clear bridge joins the tooltip to its trigger, so the pointer can cross the gap between them at any speed.
 *
 * slots:
 * - content: main tooltip body with background, text color, shadow
 * - arrow: arrow container
 * - arrowTip: arrow tip (inherits background from content)
 * - positioner: positioning wrapper (no custom styles needed)
 * - trigger: trigger element wrapper (no custom styles needed)
 */
export const tooltipRecipe = defineSlotRecipe({
    className: "tooltip",
    slots: tooltipAnatomy.keys(),

    base: {
        content: {
            bg: "popover",
            color: "on-popover",
            px: "3",
            py: "1.5",
            borderRadius: "md",
            fontSize: "sm",
            fontWeight: "medium",
            boxShadow: "shadow-md",
            zIndex: "dropdown",
            position: "relative",
            "--arrow-size": "sizes.2",
            // the bridge: the library's 8px gutter and half the arrow, with a pixel for placement rounding
            "--bridge-size": "calc(8px + var(--arrow-size) / 2 + 1px)",
            _after: { content: '""', position: "absolute" },
            "&:is([data-side=top], [data-side=bottom])::after": {
                insetInline: "0",
                height: "var(--bridge-size)",
            },
            "&:is([data-side=left], [data-side=right])::after": {
                insetBlock: "0",
                width: "var(--bridge-size)",
            },
            "&[data-side=top]::after": { top: "100%" },
            "&[data-side=bottom]::after": { bottom: "100%" },
            "&[data-side=left]::after": { left: "100%" },
            "&[data-side=right]::after": { right: "100%" },
            // smooth entrance animation (keyframes provided by Chakra UI v3 defaultConfig)
            _open: {
                animationName: "fade-in, scale-in",
                animationDuration: "100ms",
            },
            _closed: {
                animationName: "fade-out, scale-out",
                animationDuration: "100ms",
            },
        },
        arrow: {
            // arrow inherits background from content via CSS variable
            "--arrow-background": "colors.popover",
            "--arrow-size": "inherit",
        },
        arrowTip: {
            borderTopWidth: "1px",
            borderLeftWidth: "1px",
            borderColor: "transparent",
        },
        positioner: {},
        trigger: {},
    },
});
