import { useCallback, useEffect, useRef, useState } from "react";
import { announce } from "@/lib/announcer";

/**
 * leads a visitor to the first field with an error, once a form they sent has been refused before any request.
 * focus moves to it, so a screen reader reads out the field and its error, and a keyboard or a phone is ready to put
 * it right. a field that already has focus wouldn't be read out again, so its error is announced instead.
 *
 * @returns the ref for the form, and what to call when the form refuses to send
 */
export function useFirstErrorFocus() {
    const form = useRef<HTMLFormElement>(null);
    const [refusals, setRefusals] = useState(0);
    // the error is in the page only once the refusal has been drawn
    useEffect(() => {
        if (!refusals) return;
        const field = form.current?.querySelector<HTMLElement>(
            '[aria-invalid="true"]',
        );
        if (!field) return;
        if (field !== document.activeElement) {
            field.focus();
            return;
        }
        const error = document.getElementById(
            field.getAttribute("aria-describedby") ?? "",
        );
        if (error?.textContent) announce(error.textContent);
    }, [refusals]);
    const leadToError = useCallback(
        () => setRefusals((count) => count + 1),
        [],
    );
    return { form, leadToError };
}
