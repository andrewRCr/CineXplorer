import type { FieldFill } from "@/theme/field-fill";
import { lightActiveFilterHoverText } from "@/theme/color/browse-filter-contrast";

export const BROWSE_SELECT_MAX_HEIGHT = "min(var(--available-height), 70dvh)";

/**
 * a browse select trigger, filled for the surface it sits on. its own resting border outranks the select recipe's
 * states, so it sets the hover and open borders too
 */
export function browseSelectTriggerProps(fill: FieldFill = "field-02") {
    return {
        minH: "32px",
        h: "32px",
        fontSize: "14px",
        lineHeight: "1.2",
        border: "1px solid",
        borderColor: "button-outline",
        backgroundColor: fill,
        _hover: {
            bg: "tertiary/8",
            borderColor: "border-strong-02",
            // the hover selector outranks focus, so keyboard focus keeps its border and fill here
            _focusVisible: { borderColor: "tertiary", backgroundColor: fill },
        },
        _expanded: {
            borderColor: "border-strong-02",
        },
        _focusVisible: {
            borderColor: "tertiary",
        },
    };
}

export const BROWSE_SELECT_TRIGGER_CSS = {
    padding: "6px 12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    "& [data-part='indicator']": {
        width: "16px",
        height: "16px",
    },
};

export const ACTIVE_FILTER_TRIGGER_CSS = {
    ...BROWSE_SELECT_TRIGGER_CSS,
    _hover: {
        "& [data-part='value-text']": {
            color: lightActiveFilterHoverText,
            _dark: { color: "primary" },
        },
    },
};
