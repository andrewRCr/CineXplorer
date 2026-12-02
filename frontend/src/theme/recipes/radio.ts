import { defineSlotRecipe } from "@chakra-ui/react";
import { radioGroupAnatomy } from "@chakra-ui/react/anatomy";

/**
 * radio (RadioGroup) slot recipe implementing form control patterns
 *
 * multi-part component with slots:
 * - root: container element
 * - item: individual radio item container
 * - itemControl: the radio circle itself (border, background)
 * - itemIndicator: the dot inside the circle
 * - label: group label
 * - itemText: individual item text
 *
 * variants:
 * - solid: primary background when selected (our main pattern)
 * - outline: border-only variant
 * - subtle: subtle variant
 *
 * pattern: 2px border differentiation from text inputs (1px)
 * - default (unselected): border-strong-01 (2px)
 * - selected state: primary background + primary border
 * - indicator (dot): on-primary (high contrast)
 * - focus state: 2px ring outline with 2px offset
 */
export const radioRecipe = defineSlotRecipe({
    className: "radioGroup",

    slots: radioGroupAnatomy.keys(),

    base: {
        root: {
            // group container
            display: "flex",
            flexDirection: "column",
            gap: "2",
        },
        item: {
            // individual radio item (includes control + label)
            display: "inline-flex",
            alignItems: "center",
            gap: "2",
            cursor: "pointer",
            _disabled: {
                cursor: "not-allowed",
                opacity: 0.38, // per strategy doc opacity reference (ADR-009)
            },
        },
        itemControl: {
            // the radio circle itself
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            borderRadius: "full",
            transition: "all 0.2s",
        },
        itemIndicator: {
            // dot inside the circle
            borderRadius: "full",
            // size the dot (typically 50% of control size for centered dot)
            width: "50%",
            height: "50%",
        },
        label: {
            // group label
            fontWeight: "medium",
        },
        itemText: {
            // individual item text
            userSelect: "none",
        },
    },

    variants: {
        variant: {
            /**
             * solid variant (default): primary background when selected
             * - 2px border (stronger than text inputs)
             * - unselected: border-strong-01
             * - selected: primary bg + primary border
             * - indicator: on-primary (high contrast)
             */
            solid: {
                itemControl: {
                    borderWidth: "2px",
                    borderColor: "border-strong-01",
                    _hover: {
                        borderColor: "border-strong-02",
                        bg: "tertiary/8",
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
                        outline: "2px solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                itemIndicator: {
                    _checked: {
                        bg: "on-primary",
                    },
                },
            },

            /**
             * outline variant: border-only, no background
             * - similar to solid but no bg on selected
             */
            outline: {
                itemControl: {
                    borderWidth: "2px",
                    borderColor: "border-strong-01",
                    _checked: {
                        borderColor: "primary",
                    },
                    _focusVisible: {
                        outline: "2px solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                itemIndicator: {
                    _checked: {
                        bg: "primary",
                    },
                },
            },

            /**
             * subtle variant: subtle background tint
             * - less prominent than solid variant
             */
            subtle: {
                itemControl: {
                    borderWidth: "2px",
                    borderColor: "border-strong-01",
                    _checked: {
                        bg: "primary/10",
                        borderColor: "primary",
                    },
                    _focusVisible: {
                        outline: "2px solid",
                        outlineColor: "ring",
                        outlineOffset: "2px",
                    },
                },
                itemIndicator: {
                    _checked: {
                        bg: "primary",
                    },
                },
            },
        },
    },

    defaultVariants: {
        variant: "solid",
    },
});
