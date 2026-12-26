import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { CardLayout } from "@/components/movie/cardLayout";

/** room a scrolling row keeps around its cards for the poster link's focus ring, which reaches 4px outside it */
export const posterFocusSpace = "4px";

function rowContentWidth(element: HTMLUListElement) {
    // the list uses content-box sizing so the resolved width excludes the focus ring padding
    const width = getComputedStyle(element).width;
    return (
        (width.endsWith("px") ? Number.parseFloat(width) : 0) ||
        element.getBoundingClientRect().width ||
        element.clientWidth
    );
}

function scrollRow(element: HTMLUListElement, left: number) {
    element.scrollTo({
        left,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
    });
}

function lastStart(element: HTMLUListElement, layout: CardLayout) {
    return Math.max(0, element.childElementCount - layout.count);
}

function lastScrollStop(element: HTMLUListElement, layout: CardLayout | null) {
    const maxScroll = element.scrollWidth - element.clientWidth;
    return layout
        ? Math.min(maxScroll, lastStart(element, layout) * layout.stride)
        : maxScroll;
}

function keepScrollRange(element: HTMLUListElement) {
    const container = element.parentElement;
    if (!container) return;
    const { paddingLeft, paddingRight } = getComputedStyle(container);
    const width =
        container.clientWidth -
        Number.parseFloat(paddingLeft) -
        Number.parseFloat(paddingRight);
    const { paddingInlineEnd } = getComputedStyle(element);
    // extra end padding grows with the viewport, so the browser keeps its scroll range
    element.style.paddingInlineEnd = `calc(${paddingInlineEnd} + max(0px, 100% - ${width}px))`;
}

const rowMoves = new WeakMap<Element, (item: Element) => void>();

export function isWholeRowItemVisible(item: Element, port: DOMRectReadOnly) {
    const bounds = item.getBoundingClientRect();
    return bounds.left >= port.left - 0.5 && bounds.right <= port.right + 0.5;
}

/** bring the card containing a landing link into view in any poster row */
export function movePosterRowToLink(link: HTMLAnchorElement) {
    const item = link.closest("li");
    if (item?.parentElement) rowMoves.get(item.parentElement)?.(item);
}

function focusedIndex(element: HTMLUListElement) {
    return Array.from(element.children).findIndex((item) =>
        item.contains(element.ownerDocument.activeElement),
    );
}

function isCardPositionVisible(
    element: HTMLUListElement,
    left: number,
    cardWidth: number,
) {
    return (
        left >= element.scrollLeft &&
        left + cardWidth <= element.scrollLeft + rowContentWidth(element)
    );
}

/**
 * keep native scrolling aligned to whole cards as the viewport and films change. keep a visible focused card
 * in view when the row's width changes.
 */
export function usePosterScroll(columnLayout: (width: number) => CardLayout) {
    const list = useRef<HTMLUListElement | null>(null);
    const revealFrame = useRef(0);
    const keyboardTarget = useRef<Element | null>(null);
    const layout = useRef<CardLayout | null>(null);
    const calculateLayout = useRef(columnLayout);
    const [count, setCount] = useState(1);
    const [edges, setEdges] = useState({ atStart: true, atEnd: true });
    const originalEndPadding = useRef("");
    const measuredRange = useRef({
        width: 0,
        lastStop: 0,
        onLastPage: false,
    });
    const cancelReveal = useCallback(() => {
        window.cancelAnimationFrame(revealFrame.current);
        revealFrame.current = 0;
        keyboardTarget.current = null;
    }, []);
    const cancelKeyboardReveal = useCallback(() => {
        if (keyboardTarget.current) cancelReveal();
    }, [cancelReveal]);
    const measurePosition = useCallback(() => {
        const element = list.current;
        if (!element) return;
        const offset = element.scrollLeft;
        const atStart = offset <= 1;
        const current = layout.current;
        const lastStop = lastScrollStop(element, current);
        const atEnd = offset >= lastStop - 1;
        measuredRange.current = {
            width: element.clientWidth,
            lastStop,
            onLastPage: atEnd && !atStart,
        };
        setEdges((previous) =>
            previous.atStart === atStart && previous.atEnd === atEnd
                ? previous
                : { atStart, atEnd },
        );
    }, []);
    const measureScroll = useCallback(() => {
        // a resize can emit a scroll event before the new card layout is measured
        if (list.current?.clientWidth === measuredRange.current.width)
            measurePosition();
    }, [measurePosition]);
    const measure = useCallback(() => {
        const element = list.current;
        if (!element) return;
        const previous = layout.current;
        // read before removing the padding that holds the old scroll range
        const offset = element.scrollLeft;
        const measured = measuredRange.current;
        // the responsive gap can change and move snap offsets before the cards are resized
        const gap = Number.parseFloat(getComputedStyle(element).columnGap);
        const scrollLayout =
            previous && Number.isFinite(gap)
                ? { ...previous, stride: previous.cardWidth + gap }
                : previous;
        const measuredLastStop =
            previous && scrollLayout
                ? (measured.lastStop / previous.stride) * scrollLayout.stride
                : measured.lastStop;
        // only a row already at the end can keep that page when its old range is clamped
        const lastStop = measured.onLastPage
            ? Math.min(measuredLastStop, lastScrollStop(element, scrollLayout))
            : measuredLastStop;
        const wasOnLastPage = offset > 1 && offset >= lastStop - 1;
        element.style.paddingInlineEnd = originalEndPadding.current;
        const width = rowContentWidth(element);
        if (width > 0) {
            const next = calculateLayout.current(width);
            const layoutChanged =
                previous &&
                (previous.stride !== next.stride ||
                    previous.count !== next.count);
            element.style.setProperty(
                "--poster-card-width",
                `${next.cardWidth}px`,
            );
            layout.current = next;
            setCount(next.count);
            if (layoutChanged && scrollLayout) {
                const firstBeforeResize = wasOnLastPage
                    ? lastStart(element, previous)
                    : Math.round(offset / scrollLayout.stride);
                let first = wasOnLastPage
                    ? lastStart(element, next)
                    : firstBeforeResize;
                const focused = focusedIndex(element);
                const revealingFocus =
                    keyboardTarget.current ===
                    element.ownerDocument.activeElement;
                // use the live position when the visitor scrolled away before resize was measured
                if (
                    focused >= 0 &&
                    (revealingFocus ||
                        (focused >= firstBeforeResize &&
                            focused < firstBeforeResize + previous.count)) &&
                    (focused < first || focused >= first + next.count)
                )
                    first = focused;
                element.scrollLeft =
                    Math.min(first, lastStart(element, next)) * next.stride;
            }
            keepScrollRange(element);
        }
        measurePosition();
    }, [measurePosition]);
    useLayoutEffect(() => {
        if (calculateLayout.current === columnLayout) return;
        calculateLayout.current = columnLayout;
        measure();
    }, [columnLayout, measure]);
    const ref = useCallback(
        (element: HTMLUListElement | null) => {
            list.current = element;
            layout.current = null;
            if (!element) return;
            originalEndPadding.current = element.style.paddingInlineEnd;
            measure();
            rowMoves.set(element, (item) => {
                const current = layout.current;
                if (!current) return;
                cancelReveal();
                const index = Array.from(element.children).indexOf(item);
                element.scrollTo({
                    left: isCardPositionVisible(
                        element,
                        index * current.stride,
                        current.cardWidth,
                    )
                        ? element.scrollLeft
                        : Math.min(index, lastStart(element, current)) *
                          current.stride,
                    behavior: "instant",
                });
            });
            const observer = new ResizeObserver(measure);
            observer.observe(element);
            if (element.parentElement) observer.observe(element.parentElement);
            const children = new MutationObserver(measure);
            children.observe(element, { childList: true });
            const onWheel = (event: WheelEvent) => {
                if (event.deltaX || (event.shiftKey && event.deltaY))
                    cancelKeyboardReveal();
            };
            const onKeyDown = (event: KeyboardEvent) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight")
                    cancelKeyboardReveal();
            };
            const onScrollEnd = () => {
                const item = keyboardTarget.current?.closest("li");
                if (
                    !revealFrame.current &&
                    item &&
                    isWholeRowItemVisible(item, element.getBoundingClientRect())
                )
                    keyboardTarget.current = null;
            };
            element.addEventListener("scroll", measureScroll, {
                passive: true,
            });
            element.addEventListener("scrollend", onScrollEnd);
            element.addEventListener("wheel", onWheel, { passive: true });
            element.addEventListener("pointerdown", cancelKeyboardReveal, true);
            element.addEventListener("keydown", onKeyDown);
            return () => {
                cancelReveal();
                rowMoves.delete(element);
                observer.disconnect();
                children.disconnect();
                element.removeEventListener("scroll", measureScroll);
                element.removeEventListener("scrollend", onScrollEnd);
                element.removeEventListener("wheel", onWheel);
                element.removeEventListener(
                    "pointerdown",
                    cancelKeyboardReveal,
                    true,
                );
                element.removeEventListener("keydown", onKeyDown);
                element.style.paddingInlineEnd = originalEndPadding.current;
                list.current = null;
            };
        },
        [cancelKeyboardReveal, cancelReveal, measure, measureScroll],
    );
    const scroll = (direction: number) => {
        const element = list.current;
        const current = layout.current;
        if (!element || !current) return;
        cancelKeyboardReveal();
        const first = Math.round(element.scrollLeft / current.stride);
        const last = lastStart(element, current);
        const target = Math.min(
            last,
            Math.max(0, first + direction * current.count),
        );
        scrollRow(element, target * current.stride);
    };
    const scheduleReveal = useCallback(
        (resolveItem: (element: HTMLUListElement) => Element | null) => {
            window.cancelAnimationFrame(revealFrame.current);
            // reordering replaces snap targets. give the browser a frame to resnap
            // before starting a scroll to the film's new place.
            revealFrame.current = window.requestAnimationFrame(() => {
                revealFrame.current = window.requestAnimationFrame(() => {
                    revealFrame.current = 0;
                    const element = list.current;
                    const current = layout.current;
                    if (!element || !current) return;
                    const item = resolveItem(element);
                    if (!item || item.parentElement !== element) return;
                    const index = Array.from(element.children).indexOf(item);
                    const left = index * current.stride;
                    const whole = keyboardTarget.current
                        ? isWholeRowItemVisible(
                              item,
                              element.getBoundingClientRect(),
                          )
                        : isCardPositionVisible(
                              element,
                              left,
                              current.cardWidth,
                          );
                    if (whole) {
                        // a scroll still under way to another place would carry the film out of view
                        keyboardTarget.current = null;
                        element.scrollTo({
                            left: element.scrollLeft,
                            behavior: "instant",
                        });
                        return;
                    }
                    scrollRow(element, left);
                });
            });
        },
        [],
    );
    const reveal = useCallback(
        (index: number, canReveal: () => boolean) => {
            keyboardTarget.current = null;
            scheduleReveal((element) =>
                canReveal() ? element.children.item(index) : null,
            );
        },
        [scheduleReveal],
    );
    const revealFocusedItem = useCallback(
        (target: Element) => {
            keyboardTarget.current = target;
            scheduleReveal((element) =>
                element.ownerDocument.activeElement === target
                    ? target.closest("li")
                    : null,
            );
        },
        [scheduleReveal],
    );
    return {
        ref,
        count,
        ...edges,
        reveal,
        revealFocusedItem,
        previous: () => scroll(-1),
        next: () => scroll(1),
    };
}
