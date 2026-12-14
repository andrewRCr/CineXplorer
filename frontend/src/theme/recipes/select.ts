import { defineSlotRecipe } from "@chakra-ui/react";
import { selectAnatomy } from "@chakra-ui/react/anatomy";
import { listItemHighlight } from "@/theme/list-item-highlight";
import { fieldBorder, fieldHover } from "@/theme/field-fill";

/**
 * select slot recipe implementing dropdown/select control patterns
 *
 * slots come from Chakra's anatomy because configured slot lists merge with Chakra's by position.
 *
 * pattern:
 * - trigger uses button-like border hierarchy (border-strong-01 → border-strong-02)
 * - border-only keyboard focus (tertiary border)
 * - content uses muted background for elevation
 * - the highlight follows keyboard or pointer navigation; the chosen option shows its check mark
 *   (`Select.ItemIndicator`).
 */
export const selectRecipe = defineSlotRecipe({
    className: "select",

    slots: selectAnatomy.keys(),

    base: {
        indicator: { color: "foreground", _disabled: { color: "on-muted" } },
        /**
         * trigger: select control that opens dropdown
         * - fills with field-02, with its border at rest → the next border up (hover, open) → tertiary (focus)
         * - hover adds a tertiary tint over the fill
         * - border-only focus (matches StyledInput pattern, not outline rings like buttons)
         *
         * note: Select.Trigger uses border-only focus (like text inputs) because it's
         * semantically a form control (choose a value) not an action button.
         * this matches StyledInput, Textarea, and aligns with ADR-015.
         */
        trigger: {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderWidth: "1px",
            color: "foreground",
            borderRadius: "md",
            transition: "all 0.2s",
            cursor: "pointer",
            _disabled: {
                opacity: 0.4,
                cursor: "not-allowed",
            },
        },

        /**
         * content: dropdown container
         * - uses muted background for elevation
         * - subtle border for definition
         */
        content: {
            bg: "muted",
            borderWidth: "1px",
            borderColor: "border-subtle-02",
            color: "foreground",
            borderRadius: "md",
            boxShadow: "shadow-md",
        },

        /**
         * item: individual option in dropdown
         * - the highlight is the option's focus indicator: Select keeps focus on its list
         */
        item: {
            cursor: "pointer",
            transition: "all 0.15s",
            borderRadius: "sm",
            _highlighted: listItemHighlight,
        },
    },

    variants: {
        variant: {
            /**
             * the default variant. variant styles merge over base styles key by key, and Chakra's outline variant
             * sets the trigger's border and background, so the trigger's color states live here.
             */
            outline: {
                trigger: {
                    bg: "field-02",
                    borderColor: fieldBorder["field-02"].rest,
                    _hover: {
                        borderColor: fieldBorder["field-02"].hover,
                        bg: fieldHover("field-02"),
                        _disabled: {
                            borderColor: fieldBorder["field-02"].rest,
                            bg: "field-02",
                        },
                    },
                    _expanded: { borderColor: fieldBorder["field-02"].hover },
                    _focusVisible: {
                        borderColor: "tertiary",
                        outline: "none",
                    },
                },
            },
        },
    },
});
