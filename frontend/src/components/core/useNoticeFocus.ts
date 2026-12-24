import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { FocusTrap } from "@zag-js/focus-trap";

/** the notices at the window's foot; those at the top of the page stay out of an open dialog's reach */
const footNotices =
    '[data-scope="toast"][data-part="group"][data-placement="bottom-end"]';
const openNotice = '[data-part="root"][data-state="open"]';
const focusable =
    "a[href], button, input, select, textarea, [contenteditable], [tabindex]";

/**
 * the control in an open dialog that focus left for a notice, or null while no notice has focus. an owner of the
 * dialog's controls names another here when that one goes
 */
export const noticeOrigin: { current: HTMLElement | null } = { current: null };

// what is drawn, read as the focus trap reads it
const isDrawn = (element: HTMLElement) =>
    element.offsetWidth > 0 ||
    element.offsetHeight > 0 ||
    element.getClientRects().length > 0;

const tabStopsIn = (part: Element) =>
    Array.from(part.querySelectorAll<HTMLElement>(focusable)).filter(
        (element) =>
            element.tabIndex >= 0 &&
            !element.matches(":disabled") &&
            isDrawn(element),
    );

/** each notice, newest first, then its buttons; one on its way out is passed over */
const noticeStops = (notices: Element | null) =>
    Array.from(
        notices?.querySelectorAll<HTMLElement>(openNotice) ?? [],
    ).flatMap((notice) => [notice, ...tabStopsIn(notice)]);

/** the stop before or after an element in the page's order, whether or not the element is a stop itself */
function stopBeside(stops: HTMLElement[], element: Element, back: boolean) {
    const side = back
        ? Node.DOCUMENT_POSITION_PRECEDING
        : Node.DOCUMENT_POSITION_FOLLOWING;
    const beside = stops.filter(
        (stop) => element.compareDocumentPosition(stop) & side,
    );
    return beside.at(back ? -1 : 0);
}

/**
 * holds focus in an open dialog and lets the keyboard on into the notices at the window's foot: Tab goes from the
 * dialog's last control to the newest notice and from the last notice to the dialog's first control, and Shift+Tab
 * the same way back. Escape in a notice returns to the control focus came from, and so does the notice's leaving.
 * the dialog's own `trapFocus` lets nothing outside it in, so it has to be off. as the dialog closes, focus in it or in
 * a notice goes to `finalFocusEl`, in place of the dialog's own `restoreFocus`; without one, the caller moves it.
 */
export function useNoticeFocus(
    dialog: HTMLElement | null,
    open: boolean,
    finalFocusEl?: () => HTMLElement | null,
) {
    const getFinalFocus = useEffectEvent(() => finalFocusEl?.() ?? null);
    const returnsFocus = !!finalFocusEl;
    const heldBy = useRef<FocusTrap | null>(null);
    useLayoutEffect(() => {
        if (!open || !dialog) return;
        const notices = document.querySelector<HTMLElement>(footNotices);
        const active = document.activeElement;
        // the dialog's control that last had focus, and the part of a notice that Tab last gave it to
        let control =
            active instanceof HTMLElement && dialog.contains(active)
                ? active
                : null;
        let stop: HTMLElement | null = null;

        const leaveFor = (next: HTMLElement | null | undefined) => {
            stop = null;
            // a control that has gone or is disabled doesn't take focus
            for (const place of [next, ...tabStopsIn(dialog), dialog]) {
                place?.focus();
                if (place && document.activeElement === place) break;
            }
            noticeOrigin.current = null;
        };
        const leaveForOrigin = () => leaveFor(noticeOrigin.current ?? control);

        const enter = (next: HTMLElement) => {
            stop = next;
            if (!noticeOrigin.current && control) {
                noticeOrigin.current = control;
                // the notices send focus back to what it came straight from whenever it leaves them, so it comes from
                // nothing
                control.blur();
            }
            next.focus({ preventScroll: true });
        };

        const onKeyDown = (event: KeyboardEvent) => {
            const from = document.activeElement;
            const inNotices = !!from && !!notices?.contains(from);
            if (!from || !(inNotices || dialog.contains(from))) return;
            // ahead of the dialog's own Escape, which closes it, and the notice's, which dismisses it
            if (event.key === "Escape" && inNotices) {
                event.preventDefault();
                event.stopImmediatePropagation();
                leaveForOrigin();
                return;
            }
            if (
                event.key !== "Tab" ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey
            )
                return;
            const back = event.shiftKey;
            const inDialog = tabStopsIn(dialog);
            const inNotice = noticeStops(notices);
            const beside = stopBeside(
                inNotices ? inNotice : inDialog,
                from,
                back,
            );
            // the browser moves focus between the dialog's own controls
            if (beside && !inNotices) return;
            const across = inNotices || !inNotice.length ? inDialog : inNotice;
            const next = beside ?? across.at(back ? -1 : 0);
            event.preventDefault();
            event.stopImmediatePropagation();
            if (next && notices?.contains(next)) enter(next);
            else leaveFor(next);
        };

        // the notices move focus themselves as one is dismissed, to another notice or to nothing. focus is in a notice
        // only where Tab put it, so either move ends at the control it came from
        const onFocusIn = (event: FocusEvent) => {
            const { target } = event;
            if (!(target instanceof HTMLElement)) return;
            if (dialog.contains(target)) {
                control = target;
                stop = null;
                noticeOrigin.current = null;
            } else if (notices?.contains(target) && target !== stop) {
                event.stopImmediatePropagation();
                leaveForOrigin();
            }
        };
        const returnIfLost = () => {
            // a window that loses focus keeps its active element
            if (
                noticeOrigin.current &&
                document.activeElement === document.body
            )
                leaveForOrigin();
        };
        const onFocusOut = ({ target, relatedTarget }: FocusEvent) => {
            if (target === stop && !relatedTarget) returnIfLost();
        };
        // a notice taken away without being dismissed, or a button it no longer has, drops focus with no event
        const removed = new MutationObserver(returnIfLost);
        if (notices)
            removed.observe(notices, { childList: true, subtree: true });

        const trap = new FocusTrap(notices ? [dialog, notices] : [dialog], {
            initialFocus: () => control ?? false,
            fallbackFocus: dialog,
            escapeDeactivates: false,
            allowOutsideClick: true,
            delayInitialFocus: false,
            preventScroll: true,
            returnFocusOnDeactivate: returnsFocus,
            setReturnFocus: (opener) => getFinalFocus() ?? opener,
        });
        // on the window, these run before the trap's, the dialog's and the notices' own
        window.addEventListener("keydown", onKeyDown, true);
        window.addEventListener("focusin", onFocusIn, true);
        window.addEventListener("focusout", onFocusOut, true);
        trap.activate();
        heldBy.current = trap;
        return () => {
            // let go before what replaces the dialog takes focus in this same commit
            trap.pause();
            removed.disconnect();
            window.removeEventListener("keydown", onKeyDown, true);
            window.removeEventListener("focusin", onFocusIn, true);
            window.removeEventListener("focusout", onFocusOut, true);
            noticeOrigin.current = null;
        };
    }, [dialog, open, returnsFocus]);

    // the trap returns focus in a task of its own once it ends. ended here, with the effects the dialog closes in, that
    // comes after the dialog has let the page go
    useEffect(() => {
        if (!open || !dialog) return;
        const trap = heldBy.current;
        return () => {
            trap?.deactivate();
        };
    }, [dialog, open, returnsFocus]);
}
