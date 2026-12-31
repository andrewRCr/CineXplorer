import { defineKeyframes, defineSlotRecipe } from "@chakra-ui/react";
import { toastAnatomy } from "@chakra-ui/react/anatomy";

/** a toast that is still arriving lets presses through to what it slides over */
export const toastKeyframes = defineKeyframes({
    "toast-arrival": { "from, to": { pointerEvents: "none" } },
});

/**
 * toast slot recipe implementing semantic status feedback patterns
 *
 * multi-part component with slots:
 * - root: container with layer background, border, and shadow
 * - indicator: status icon with semantic color
 * - title: emphasized text with semantic color
 * - description: body text with foreground color for readability
 * - actionTrigger: action button (e.g., "Undo") with tertiary styling
 * - closeTrigger: dismiss button with subtle styling
 *
 * status variants:
 * - success: positive outcomes, confirmations (green)
 * - warning: caution states, validation warnings (amber/yellow)
 * - error: errors, critical alerts (red)
 * - info: informational messages, neutral status (blue)
 * - loading: async operations in progress (uses info styling)
 *
 * pattern: 10% opacity backgrounds with semantic borders (matches alert recipe)
 * - title uses semantic color for emphasis
 * - description uses foreground for maximum readability on subtle backgrounds
 * - indicator uses semantic color for visual emphasis
 */
export const toastRecipe = defineSlotRecipe({
    className: "toast",

    slots: toastAnatomy.keys(),

    base: {
        root: {
            // foundation styles for all toast containers
            display: "flex",
            alignItems: "flex-start",
            gap: "3",
            p: "4",
            borderRadius: "md",
            borderWidth: "1px",
            boxShadow: "shadow-md",
            // layer-02 background for elevation (toasts float above content)
            bg: "layer-02",
            borderColor: "border-strong-02",
            maxW: "sm",
            // as long as Chakra's slide into place
            animationName: "toast-arrival",
            animationDuration: "400ms",
            // it fades where it stands, not sliding over what is below it, such as the footer. as another notice goes,
            // its own move waits longer than it takes to leave, so its buttons stay under a second press. the whole
            // group can still move and take it along, at a page's end in a short window or beside an open pop-up.
            "&[data-state=closed]": {
                "--y": "calc(var(--lift) * var(--offset)) !important",
                transitionDelay: "1s, 0s, 0s !important",
            },
            // an unseen layer catches presses while it leaves, so while the group stays put, a second one on its buttons
            // doesn't reach the page. it is made to reach well past the notice. here it covers the notice and what the
            // close button's press area adds above it and to its right.
            "& > [data-ghost=before]": {
                inset: "-10px -10px 0 0 !important",
                scale: "1 !important",
                height: "auto !important",
            },
            // Chakra gives these types a solid status fill with white text, action border and action hover;
            // they stay on the toast's surface, so they draw what an info toast does
            "&[data-type=warning], &[data-type=success], &[data-type=error]": {
                color: "foreground",
                "--toast-trigger-bg": "colors.muted",
            },
        },
        indicator: {
            // icon/indicator sizing and alignment
            flexShrink: 0,
            mt: "0.5", // align with first line of text
        },
        title: {
            // title emphasis
            fontWeight: "semibold",
            fontSize: "sm",
            lineHeight: "short",
            // the description follows on the same line
            marginEnd: "0",
        },
        description: {
            // description readability
            fontSize: "sm",
            lineHeight: "short",
            color: "foreground",
        },
        actionTrigger: {
            // action button (e.g., "Undo")
            flexShrink: 0,
            // the fill it has under the pointer, at rest too: in some dark palettes its label is too dim on the toast's
            // own surface
            bg: "muted",
            color: "tertiary",
            fontWeight: "medium",
            fontSize: "sm",
            cursor: "pointer",
            _hover: {
                color: "tertiary-hover",
            },
        },
        closeTrigger: {
            // dismiss button
            flexShrink: 0,
            color: "on-muted",
            cursor: "pointer",
            p: "1",
            borderRadius: "sm",
            _hover: {
                bg: "layer-hover-02",
                color: "foreground",
            },
        },
    },

    variants: {
        status: {
            /**
             * success variant: positive outcomes, confirmations
             * - 10% green background with green border
             * - indicator and title: success color (emphasis)
             * - description: foreground (readability on subtle background)
             */
            success: {
                root: {
                    bg: "success/10",
                    borderColor: "success",
                },
                indicator: {
                    color: "success",
                },
                title: {
                    color: "success",
                },
            },

            /**
             * warning variant: caution states, validation warnings
             * - 10% amber/yellow background with warning border
             * - indicator and title: warning color (emphasis)
             * - description: foreground (readability on subtle background)
             */
            warning: {
                root: {
                    bg: "warning/10",
                    borderColor: "warning",
                },
                indicator: {
                    color: "warning",
                },
                title: {
                    color: "warning",
                },
            },

            /**
             * error variant: errors, critical alerts
             * - 10% red background with destructive border
             * - indicator and title: destructive color (emphasis)
             * - description: foreground (readability on subtle background)
             *
             * note: uses "destructive" semantic token (matches our color system)
             * while exposing "error" variant name (matches Chakra's toast type prop)
             */
            error: {
                root: {
                    bg: "destructive/10",
                    borderColor: "destructive",
                },
                indicator: {
                    color: "destructive",
                },
                title: {
                    color: "destructive",
                },
            },

            /**
             * info variant: informational messages, neutral status
             * - 10% blue background with info border
             * - indicator and title: info color (emphasis)
             * - description: foreground (readability on subtle background)
             */
            info: {
                root: {
                    bg: "info/10",
                    borderColor: "info",
                },
                indicator: {
                    color: "info",
                },
                title: {
                    color: "info",
                },
            },

            /**
             * loading variant: async operations in progress
             * - uses info styling for consistency
             * - spinner replaces indicator in toaster composition
             */
            loading: {
                root: {
                    bg: "info/10",
                    borderColor: "info",
                },
                indicator: {
                    color: "info",
                },
                title: {
                    color: "info",
                },
            },
        },
    },

    defaultVariants: {
        status: "info",
    },
});
