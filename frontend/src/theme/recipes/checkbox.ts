import { defineSlotRecipe } from "@chakra-ui/react";
import { checkboxAnatomy } from "@chakra-ui/react/anatomy";
import { fieldBorder, fieldHover } from "@/theme/field-fill";

/**
 * checkbox slot recipe implementing form control patterns
 *
 * multi-part component with slots:
 * - root: container/label element
 * - control: the checkbox box itself (border, background)
 * - indicator: the checkmark icon inside
 * - label: text label
 *
 * variants:
 * - solid: primary background when checked (our main pattern)
 * - outline: border-only variant
 * - subtle: subtle variant
 *
 * pattern: 2px border differentiation from text inputs (1px)
 * - default (unchecked): border-strong-01 (2px)
 * - checked state: primary background + primary border
 * - indicator (checkmark): on-primary (high contrast)
 * - focus state: 2px ring outline with 2px offset
 */
export const checkboxRecipe = defineSlotRecipe({
    className: "checkbox",

    slots: checkboxAnatomy.keys(),

    base: {
        root: {
            // container/label styling (includes control + label)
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
            // the checkbox box itself
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            borderRadius: "sm",
            transition: "all 0.2s",
            // replaces Chakra's fixed white on the unchecked control; the check mark's color is the indicator's
            color: "on-primary",
        },
        indicator: {
            // checkmark icon
            display: "inline-flex",
        },
        label: {
            // text label
            userSelect: "none",
        },
    },

    variants: {
        variant: {
            /**
             * solid variant (default): primary background when checked
             * - 2px border (stronger than text inputs)
             * - unchecked: border-strong-01
             * - checked: primary bg + primary border
             * - indicator: on-primary (high contrast)
             */
            solid: {
                control: {
                    borderWidth: "2px",
                    // an empty box fills with the field color for panels and dialogs, where most sit
                    bg: "field-02",
                    borderColor: fieldBorder["field-02"].rest,
                    _hover: {
                        borderColor: fieldBorder["field-02"].hover,
                        bg: fieldHover("field-02"),
                    },
                    _checked: {
                        bg: "primary",
                        borderColor: "primary",
                        _hover: {
                            bg: "primary-hover",
                            borderColor: "primary-hover",
                        },
                    },
                    _focusVisible: {
                        outlineWidth: "2px",
                        outlineStyle: "solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                indicator: {
                    _checked: {
                        color: "on-primary",
                    },
                },
            },

            /**
             * outline variant: border-only, no background
             * - similar to solid but no bg on checked
             */
            outline: {
                control: {
                    borderWidth: "2px",
                    borderColor: "border-strong-01",
                    _checked: {
                        borderColor: "primary",
                    },
                    _focusVisible: {
                        outlineWidth: "2px",
                        outlineStyle: "solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                indicator: {
                    _checked: {
                        color: "primary",
                    },
                },
            },

            /**
             * subtle variant: subtle background tint
             * - less prominent than solid variant
             */
            subtle: {
                control: {
                    borderWidth: "2px",
                    borderColor: "border-strong-01",
                    _checked: {
                        bg: "primary/10",
                        borderColor: "primary",
                    },
                    _focusVisible: {
                        outlineWidth: "2px",
                        outlineStyle: "solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                indicator: {
                    _checked: {
                        color: "primary",
                    },
                },
            },
        },
    },

    defaultVariants: {
        variant: "solid",
    },
});
