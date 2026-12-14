import { fieldBorder, fieldHover, type FieldFill } from "@/theme/field-fill";

/** a browse select trigger, filled for the surface it sits on */
export function browseSelectTriggerProps(fill: FieldFill = "field-02") {
    return {
        minH: "32px",
        h: "32px",
        fontSize: "14px",
        lineHeight: "1.2",
        border: "1px solid",
        borderColor: fieldBorder[fill].rest,
        backgroundColor: fill,
        _hover: {
            bg: fieldHover(fill),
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
