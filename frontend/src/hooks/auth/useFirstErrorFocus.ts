import { useEffect, useRef } from "react";
import { announce } from "@/lib/announcer";

/**
 * leads a visitor to the first field with an error once their form has been sent and refused. focus moves to it, so a
 * screen reader reads out the field and its error, and a keyboard or a phone is ready to put it right. a field that
 * already has focus wouldn't be read out again, so its error is announced instead.
 *
 * @param attempts - how many times the form has been sent, once the last one is over. 0 while one is under way.
 * @returns the ref for the form
 */
export function useFirstErrorFocus(attempts: number) {
    const form = useRef<HTMLFormElement>(null);
    useEffect(() => {
        if (!attempts) return;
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
    }, [attempts]);
    return form;
}
