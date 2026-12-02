import { defineSlotRecipe } from "@chakra-ui/react";
import { switchAnatomy } from "@chakra-ui/react/anatomy";

/**
 * switch slot recipe implementing toggle patterns
 *
 * multi-part component with slots:
 * - root: container element
 * - control: track/background element
 * - thumb: sliding indicator
 * - label: text label
 *
 * variants:
 * - solid: standard switch with color fills (our main pattern)
 * - raised: elevated appearance variant
 *
 * pattern: no visible borders, relies on background color contrast
 * - track (control): secondary → primary on checked
 * - thumb: background (consistent across states)
 * - focus state: 2px ring outline with 2px offset
 * - note: uses `secondary` for off state (not `muted`) for better visibility when disabled
 */
export const switchRecipe = defineSlotRecipe({
    className: "switch",

    slots: switchAnatomy.keys(),

    base: {
        root: {
            // container styling (includes control + label)
            display: "inline-flex",
            alignItems: "center",
            gap: "2",
            cursor: "pointer",
            _disabled: {
                cursor: "not-allowed",
                opacity: 0.6, // increased from 0.38 for better readability (matching radio appearance)
            },
        },
        control: {
            // track/background element
            // Chakra provides base track styling, we customize colors
            transition: "background 0.2s",
        },
        thumb: {
            // sliding indicator
            // Chakra provides base thumb styling, we customize colors
            transition: "transform 0.2s",
        },
        label: {
            // text label
            userSelect: "none",
        },
    },

    variants: {
        variant: {
            /**
             * solid variant (default): standard color fills
             * - track off: secondary background (better disabled visibility than muted)
             * - track on: primary background
             * - thumb: background (light surface)
             */
            solid: {
                control: {
                    bg: "secondary",
                    _checked: {
                        bg: "primary",
                    },
                    _focusVisible: {
                        outlineWidth: "2px",
                        outlineStyle: "solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                thumb: {
                    bg: "background",
                },
            },

            /**
             * raised variant: elevated appearance
             * - similar colors but with shadow/elevation
             */
            raised: {
                control: {
                    bg: "secondary",
                    boxShadow: "inset 0 2px 4px rgba(0,0,0,0.1)",
                    _checked: {
                        bg: "primary",
                    },
                    _focusVisible: {
                        outlineWidth: "2px",
                        outlineStyle: "solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                thumb: {
                    bg: "background",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                },
            },
        },
    },

    defaultVariants: {
        variant: "solid",
    },
});
