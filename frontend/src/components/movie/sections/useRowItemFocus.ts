import {
    useLayoutEffect,
    useRef,
    type FocusEvent,
    type MouseEvent,
    type RefObject,
} from "react";

function isReachable(arrow: HTMLButtonElement) {
    return arrow.isConnected && !arrow.hasAttribute("inert");
}

export function isWholeRowItemVisible(item: Element, port: DOMRectReadOnly) {
    const bounds = item.getBoundingClientRect();
    return bounds.left >= port.left - 0.5 && bounds.right <= port.right + 0.5;
}

function revealInWindow(link: HTMLAnchorElement) {
    const bounds = link.getBoundingClientRect();
    const style = getComputedStyle(link);
    const top = Math.floor(
        bounds.top - (parseFloat(style.scrollMarginTop) || 0),
    );
    const bottom = Math.ceil(
        bounds.bottom +
            (parseFloat(style.scrollMarginBottom) || 0) -
            window.innerHeight,
    );
    const distance = Math.min(top, Math.max(0, bottom));

    // the window can bring the link below the sticky bar without scrolling the row
    if (distance) window.scrollBy({ top: distance, behavior: "instant" });
}

/**
 * hands focus on from a row's arrow that goes out of reach, at the row's end or as the window narrows: to the link in
 * the first item wholly in view, once the row has stopped moving, and without moving the row. it does nothing when the
 * visitor has put focus elsewhere. the handlers it returns go on each arrow.
 */
export function useRowItemFocus(
    listRef: RefObject<HTMLUListElement | null>,
    findLink: (item: Element) => HTMLAnchorElement | null,
) {
    const focusedArrow = useRef<{
        button: HTMLButtonElement;
        keyboard: boolean;
        pageOffset: number;
    } | null>(null);

    useLayoutEffect(() => {
        const row = listRef.current;
        const arrow = focusedArrow.current;
        if (!row) focusedArrow.current = null;
        if (!row || !arrow || isReachable(arrow.button)) return;

        const document = row.ownerDocument;
        const active = document.activeElement;
        if (active && active !== arrow.button && active !== document.body) {
            focusedArrow.current = null;
            return;
        }

        let left = row.scrollLeft;
        let stillFrames = 0;
        let frame = 0;
        const stop = () => {
            cancelAnimationFrame(frame);
            document.removeEventListener("focusin", cancel);
        };
        const cancel = () => {
            if (focusedArrow.current === arrow) focusedArrow.current = null;
            stop();
        };
        const handOff = () => {
            if (focusedArrow.current !== arrow || listRef.current !== row) {
                stop();
                return;
            }

            // wait for the row to finish scrolling or snapping before choosing a recipient
            stillFrames = row.scrollLeft === left ? stillFrames + 1 : 0;
            left = row.scrollLeft;
            if (stillFrames < 2) {
                frame = requestAnimationFrame(handOff);
                return;
            }

            cancel();
            const port = row.getBoundingClientRect();
            const firstWholeItem = Array.from(row.children).find((item) =>
                isWholeRowItemVisible(item, port),
            );
            const link = firstWholeItem ? findLink(firstWholeItem) : null;
            if (!link) return;
            link.focus({ preventScroll: true });
            // leave a blocked pointer click under the fading arrow, and respect a newer page scroll
            if (
                arrow.keyboard &&
                Math.abs(window.scrollY - arrow.pageOffset) <= 1
            )
                revealInWindow(link);
        };

        document.addEventListener("focusin", cancel);
        frame = requestAnimationFrame(handOff);
        return stop;
    });

    return {
        onFocus(event: FocusEvent<HTMLButtonElement>) {
            focusedArrow.current = {
                button: event.currentTarget,
                keyboard: event.currentTarget.matches(":focus-visible"),
                pageOffset: window.scrollY,
            };
        },
        rememberActivation: (event: MouseEvent<HTMLButtonElement>) => {
            const arrow = focusedArrow.current;
            if (arrow?.button !== event.currentTarget) return;
            arrow.keyboard = event.detail === 0;
            arrow.pageOffset = window.scrollY;
        },
        onBlur(event: FocusEvent<HTMLButtonElement>) {
            // a blur without a new target can come from the arrow being hidden
            if (event.relatedTarget || isReachable(event.currentTarget))
                focusedArrow.current = null;
        },
    };
}
