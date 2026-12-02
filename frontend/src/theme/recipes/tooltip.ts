import { defineSlotRecipe } from "@chakra-ui/react";
import { tooltipAnatomy } from "@chakra-ui/react/anatomy";

/**
 * tooltip slot recipe implementing semantic token styling
 *
 * uses the popover/on-popover tokens.
 * arrow included by default for visual clarity.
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
