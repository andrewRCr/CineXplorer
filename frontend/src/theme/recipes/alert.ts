import { defineSlotRecipe } from "@chakra-ui/react";
import { alertAnatomy } from "@chakra-ui/react/anatomy";

/**
 * alert slot recipe implementing semantic status feedback patterns
 *
 * multi-part component with slots:
 * - root: container with opacity background and semantic border
 * - icon: status icon with semantic color
 * - title: emphasized text with semantic color
 * - description: body text with foreground color for readability
 *
 * status variants:
 * - success: positive outcomes, confirmations (green)
 * - warning: caution states, validation warnings (amber/yellow)
 * - destructive: errors, critical alerts (red)
 * - info: informational messages, neutral status (blue)
 *
 * pattern: 10% opacity backgrounds with semantic borders
 * status/subtle compound styles keep the themed tint and foreground root text
 * after Chakra's merged subtle variant.
 * - title uses semantic color for emphasis
 * - description uses foreground for maximum readability on subtle backgrounds
 * - icon uses semantic color for visual emphasis
 */
export const alertRecipe = defineSlotRecipe({
    className: "alert",

    slots: alertAnatomy.keys(),

    base: {
        root: {
            // foundation styles for all alert containers
            display: "flex",
            alignItems: "flex-start",
            gap: "3",
            p: "4",
            borderRadius: "md",
            borderWidth: "1px",
        },
        indicator: {
            // icon/indicator sizing and alignment
            flexShrink: 0,
            mt: "0.5", // align with first line of text
        },
        title: {
            // title emphasis
            fontWeight: "semibold",
            fontSize: "md",
            lineHeight: "short",
        },
        description: {
            // description readability
            fontSize: "sm",
            lineHeight: "normal",
            mt: "1",
        },
    },

    variants: {
        // declare the inherited variant so compound styles are type-checked
        variant: { subtle: {} },
        status: {
            /**
             * success variant: positive outcomes, confirmations
             * - 10% green background with green border
             * - icon and title: success color (emphasis)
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
                description: {
                    color: "foreground",
                },
            },

            /**
             * warning variant: caution states, validation warnings
             * - 10% amber/yellow background with warning border
             * - icon and title: warning color (emphasis)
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
                description: {
                    color: "foreground",
                },
            },

            /**
             * error variant: errors, critical alerts
             * - 10% red background with destructive border
             * - icon and title: destructive color (emphasis)
             * - description: foreground (readability on subtle background)
             *
             * note: uses "destructive" semantic token (matches our color system)
             * while exposing "error" variant name (matches Chakra's Alert.status prop)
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
                description: {
                    color: "foreground",
                },
            },

            /**
             * info variant: informational messages, neutral status
             * - 10% blue background with info border
             * - icon and title: info color (emphasis)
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
                description: {
                    color: "foreground",
                },
            },
        },
    },

    compoundVariants: [
        {
            status: "success",
            variant: "subtle",
            css: { root: { bg: "success/10", color: "foreground" } },
        },
        {
            status: "warning",
            variant: "subtle",
            css: { root: { bg: "warning/10", color: "foreground" } },
        },
        {
            status: "error",
            variant: "subtle",
            css: { root: { bg: "destructive/10", color: "foreground" } },
        },
        {
            status: "info",
            variant: "subtle",
            css: { root: { bg: "info/10", color: "foreground" } },
        },
    ],

    defaultVariants: {
        status: "info",
    },
});
