import type { SyntheticEvent } from "react";

/**
 * hides the focus ring a browser draws when code moves focus from a text field to a control, until the next key press or
 * until focus leaves the control. for a control that spreads `hideableFocusRing`.
 */
export function hideFocusRing(control: HTMLElement) {
    control.dataset.hideFocusRing = "";
}

export function restoreFocusRing({
    currentTarget,
}: SyntheticEvent<HTMLElement>) {
    delete currentTarget.dataset.hideFocusRing;
}

export const hideableFocusRing = {
    css: {
        // both states, to outweigh a ring from the control's own style props
        "&[data-hide-focus-ring]:focus-visible": {
            outlineStyle: "none",
            boxShadow: "none",
        },
    },
    onBlur: restoreFocusRing,
    onKeyDown: restoreFocusRing,
} as const;
