import { defineRecipe } from "@chakra-ui/react";
import {
    markOffFill,
    markOffHoverFill,
    markOnFill,
} from "@/theme/color/mark-fills";

/**
 * button recipe implementing all codified button patterns
 *
 * 5 finalized variants optimized for cross-theme consistency and semantic clarity:
 *
 * variants:
 * - solid: primary action button (12% hover for improved visibility)
 * - secondary: form pair secondary action (primary text + grey border)
 * - outline: standalone utility action (grey text + primary hover)
 * - subtle: low-emphasis button with optional selection state
 * - ghost: minimal button for tertiary actions
 */
export const buttonRecipe = defineRecipe({
    className: "button",

    base: {
        // foundation styles shared by all variants
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: "medium",
        borderRadius: "md",
        transition: "all 0.2s",
        cursor: "pointer",
        userSelect: "none",
        _disabled: {
            opacity: 0.4,
            cursor: "not-allowed",
        },
    },

    variants: {
        variant: {
            /**
             * solid variant: primary action button
             * - primary background with on-primary text
             * - hover: primary-hover (12% foreground overlay)
             * - active: primary-active (16% foreground overlay)
             */
            solid: {
                _expanded: { bg: "primary-active", color: "on-primary" },
                bg: "primary",
                color: "on-primary",
                _hover: {
                    bg: "primary-hover",
                    _disabled: {
                        bg: "primary",
                    },
                },
                _active: {
                    bg: "primary-active",
                },
                _focusVisible: {
                    outlineWidth: "2px",
                    outlineStyle: "solid",
                    outlineColor: "ring",
                    outlineOffset: "2px",
                },
            },

            /**
             * secondary variant: secondary action when paired with primary
             * - neutral border (button-outline) with PRIMARY text color
             * - hover uses primary/8 background + stronger grey border (NOT primary border)
             * - active uses primary/12 background
             *
             * use when button is PAIRED with a primary action (e.g., Save + Cancel forms)
             * for standalone utility buttons, use 'outline' variant instead
             *
             * key difference from 'outline': primary TEXT creates visual tie to primary button
             */
            secondary: {
                borderWidth: "1px",
                borderColor: "button-outline",
                color: "primary", // primary text creates visual tie to primary button
                bg: "transparent",
                _hover: {
                    bg: "primary/8", // same hover bg as neutral-outline-alt
                    borderColor: "border-strong-01", // stronger grey border (NOT primary)
                    _disabled: {
                        bg: "transparent",
                        borderColor: "button-outline",
                    },
                },
                _active: {
                    bg: "primary/12",
                    borderColor: "border-strong-01",
                },
                _focusVisible: {
                    outlineWidth: "2px",
                    outlineStyle: "solid",
                    outlineColor: "ring",
                    outlineOffset: "2px",
                },
            },

            /**
             * outline variant: default outline button for standalone utility actions
             * - neutral border and text (button-outline, on-button-outline)
             * - hover adds primary background (primary/8) and border
             * - active increases primary background opacity (primary/12)
             *
             * use for: standalone utility actions (Back, Cancel, OAuth, filters)
             * for form pairs: use 'secondary' variant instead
             */
            outline: {
                _expanded: {
                    bg: "primary/12",
                    color: "on-button-outline",
                    borderColor: "primary",
                },
                borderWidth: "1px",
                borderColor: "button-outline",
                color: "on-button-outline",
                bg: "transparent",
                _hover: {
                    bg: "primary/8",
                    borderColor: "primary",
                    _disabled: {
                        bg: "transparent",
                        borderColor: "button-outline",
                    },
                },
                _active: {
                    bg: "primary/12",
                    borderColor: "primary",
                },
                _focusVisible: {
                    outlineWidth: "2px",
                    outlineStyle: "solid",
                    outlineColor: "ring",
                    outlineOffset: "2px",
                },
            },

            /**
             * subtle variant: low-emphasis button with optional selection state
             * - uses button-subtle background (layer-appropriate)
             * - hover: secondary-hover (12% foreground overlay)
             * - given `selected`, on or off, the compound variants set its colors
             */
            subtle: {
                _expanded: { bg: "secondary-hover", color: "on-button-subtle" },
                bg: "button-subtle",
                color: "on-button-subtle",
                _hover: {
                    bg: "secondary-hover",
                    _disabled: {
                        bg: "button-subtle",
                    },
                },
                _focusVisible: {
                    outlineWidth: "2px",
                    outlineStyle: "solid",
                    outlineColor: "ring",
                    outlineOffset: "2px",
                },
            },

            /**
             * ghost variant: minimal button for tertiary actions
             * - no background, only tertiary text
             * - hover adds subtle background (8% opacity) and darkens text
             * - active darkens text further
             */
            ghost: {
                _expanded: { bg: "transparent", color: "tertiary-active" },
                bg: "transparent",
                color: "tertiary",
                _hover: {
                    bg: "tertiary/8",
                    color: "tertiary-hover",
                    _disabled: {
                        bg: "transparent",
                        color: "tertiary",
                    },
                },
                _active: {
                    color: "tertiary-active",
                },
                _focusVisible: {
                    outlineWidth: "2px",
                    outlineStyle: "solid",
                    outlineColor: "ring",
                    outlineOffset: "2px",
                },
            },
        },

        /**
         * whether a subtle button that can be selected is on or off
         * without it, the button keeps the subtle variant's own colors
         */
        selected: {
            true: {},
            false: {},
        },
    },

    /**
     * compound variants for context-specific styling
     *
     * subtle button given `selected`:
     * - on: gold tint with a gold edge, unchanged on hover
     * - off: faint tint of the text color, deeper on hover
     * - the edge only takes a color, since every button has a transparent one as wide
     */
    compoundVariants: [
        {
            variant: "subtle",
            selected: false,
            css: {
                bg: markOffFill,
                color: "foreground",
                _hover: {
                    bg: markOffHoverFill,
                    _disabled: {
                        bg: markOffFill,
                    },
                },
            },
        },
        {
            variant: "subtle",
            selected: true,
            css: {
                bg: markOnFill,
                color: "foreground",
                borderColor: "imdb-gold",
                _hover: {
                    bg: markOnFill,
                    _disabled: {
                        bg: markOnFill,
                    },
                },
            },
        },
    ],

    defaultVariants: {
        variant: "solid",
    },
});
