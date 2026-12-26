import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    type FocusEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent,
    type RefObject,
} from "react";
import { isWholeRowItemVisible } from "./usePosterScroll";

function isReachable(arrow: HTMLButtonElement) {
    return arrow.isConnected && !arrow.hasAttribute("inert");
}

function verticalPosition(link: HTMLAnchorElement) {
    const bounds = link.getBoundingClientRect();
    const style = getComputedStyle(link);
    const top = bounds.top - (parseFloat(style.scrollMarginTop) || 0);
    const bottom =
        bounds.bottom +
        (parseFloat(style.scrollMarginBottom) || 0) -
        window.innerHeight;
    return {
        top,
        bottom,
        visible: top + bounds.height > 0 && bottom - bounds.height < 0,
    };
}

function revealInWindow(link: HTMLAnchorElement) {
    const { top, bottom } = verticalPosition(link);
    const distance = Math.min(Math.floor(top), Math.max(0, Math.ceil(bottom)));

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
    const heldEnter = useRef<{
        button: HTMLButtonElement;
        recipient?: HTMLAnchorElement;
    } | null>(null);
    const keyboardLink = useRef<{
        link: HTMLAnchorElement;
        width: number;
        height: number;
        pageOffset: number;
        visible: boolean;
    } | null>(null);
    const rememberKeyboardFocus = useCallback((target: Element | null) => {
        keyboardLink.current =
            target instanceof HTMLAnchorElement
                ? {
                      link: target,
                      width: window.innerWidth,
                      height: window.innerHeight,
                      pageOffset: window.scrollY,
                      visible: verticalPosition(target).visible,
                  }
                : null;
    }, []);

    useEffect(() => {
        let frame = 0;
        const release = () => {
            heldEnter.current = null;
        };
        const onKeyUp = (event: KeyboardEvent) => {
            if (event.key === "Enter") release();
        };
        const onScroll = () => {
            const view = keyboardLink.current;
            // retain the pre-resize snapshot even if the browser scrolls before firing resize
            if (
                view &&
                view.link === document.activeElement &&
                view.width === window.innerWidth &&
                view.height === window.innerHeight
            )
                rememberKeyboardFocus(view.link);
        };
        const onResize = () => {
            const view = keyboardLink.current;
            if (!view || view.link !== document.activeElement) return;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                frame = requestAnimationFrame(() => {
                    const { link } = view;
                    if (
                        keyboardLink.current !== view ||
                        link !== document.activeElement
                    )
                        return;
                    const row = listRef.current;
                    const item = link.closest("li");
                    if (
                        view.visible &&
                        Math.abs(window.scrollY - view.pageOffset) <= 1 &&
                        row &&
                        item?.parentElement === row &&
                        isWholeRowItemVisible(
                            item,
                            row.getBoundingClientRect(),
                        ) &&
                        !verticalPosition(link).visible
                    )
                        revealInWindow(link);
                    rememberKeyboardFocus(link);
                });
            });
        };
        window.addEventListener("keyup", onKeyUp, true);
        window.addEventListener("blur", release);
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("keyup", onKeyUp, true);
            window.removeEventListener("blur", release);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onResize);
        };
    }, [listRef, rememberKeyboardFocus]);

    useLayoutEffect(() => {
        const row = listRef.current;
        const arrow = focusedArrow.current;
        if (!row) focusedArrow.current = null;
        if (!row || !arrow) return;

        const document = row.ownerDocument;
        const active = document.activeElement;
        if (isReachable(arrow.button)) {
            if (active !== arrow.button) focusedArrow.current = null;
            return;
        }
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
            if (heldEnter.current?.button === arrow.button)
                heldEnter.current.recipient = link;
            link.focus({ preventScroll: true });
            // leave a blocked pointer click under the fading arrow, and respect a newer page scroll
            if (
                arrow.keyboard &&
                Math.abs(window.scrollY - arrow.pageOffset) <= 1
            ) {
                revealInWindow(link);
                rememberKeyboardFocus(link);
            }
        };

        document.addEventListener("focusin", cancel);
        frame = requestAnimationFrame(handOff);
        return stop;
    });

    return {
        arrowFocus: {
            onFocus(event: FocusEvent<HTMLButtonElement>) {
                focusedArrow.current = {
                    button: event.currentTarget,
                    keyboard: event.currentTarget.matches(":focus-visible"),
                    pageOffset: window.scrollY,
                };
            },
            onBlur(event: FocusEvent<HTMLButtonElement>) {
                // a blur without a new target can come from the arrow being hidden
                if (event.relatedTarget || isReachable(event.currentTarget))
                    focusedArrow.current = null;
            },
            onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
                if (event.key === "Enter")
                    heldEnter.current = { button: event.currentTarget };
            },
        },
        rememberKeyboardFocus,
        guardHeldEnter: (event: ReactKeyboardEvent<HTMLElement>) => {
            if (event.key !== "Enter") return;
            if (!event.repeat) heldEnter.current = null;
            // a repeat from the paging key can arrive on the newly focused link
            else if (heldEnter.current?.recipient === event.target)
                event.preventDefault();
        },
        rememberActivation: (event: MouseEvent<HTMLButtonElement>) => {
            const arrow = focusedArrow.current;
            if (arrow?.button !== event.currentTarget) return;
            arrow.keyboard = event.detail === 0;
            if (!arrow.keyboard) heldEnter.current = null;
            arrow.pageOffset = window.scrollY;
        },
    };
}
