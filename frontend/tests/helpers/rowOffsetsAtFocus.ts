import { onTestFinished } from "vitest";

/** how far a row had scrolled each time one of its links took focus */
export function rowOffsetsAtFocus() {
    const offsets: number[] = [];
    const record = ({ target }: FocusEvent) => {
        const list = target instanceof Element && target.closest("ul");
        if (list) offsets.push(list.scrollLeft);
    };
    document.addEventListener("focusin", record);
    onTestFinished(() => document.removeEventListener("focusin", record));
    return offsets;
}
