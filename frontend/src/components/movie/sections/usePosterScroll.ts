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

/** bring the card containing a landing link into view in any poster row */
export function movePosterRowToLink(link: HTMLAnchorElement) {
    const item = link.closest("li");
    if (item?.parentElement) rowMoves.get(item.parentElement)?.(item);
}

function focusedIndex(element: HTMLUListElement) {
    return Array.from(element.children).findIndex((item) =>
        item.contains(document.activeElement),
    );
}

/**
 * keep native scrolling aligned to whole cards as the viewport and films change. with `keepsFocusInView`, a card in
 * view that has focus stays in view when the row's width changes.
 */
export function usePosterScroll(
    columnLayout: (width: number) => CardLayout,
    { keepsFocusInView = false }: { keepsFocusInView?: boolean } = {},
) {
    const list = useRef<HTMLUListElement | null>(null);
    const revealFrame = useRef(0);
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
    // the first card in view when last measured
    const firstInView = useRef(0);
    const measurePosition = useCallback(() => {
        const element = list.current;
        if (!element) return;
        const offset = element.scrollLeft;
        const atStart = offset <= 1;
        const current = layout.current;
        if (current) firstInView.current = Math.round(offset / current.stride);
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
                let first = wasOnLastPage
                    ? lastStart(element, next)
                    : Math.round(offset / scrollLayout.stride);
                const focused = keepsFocusInView ? focusedIndex(element) : -1;
                // a card the visitor scrolled out of view stays out of it
                if (
                    focused >= firstInView.current &&
                    focused < firstInView.current + previous.count &&
                    (focused < first || focused >= first + next.count)
                )
                    first = focused;
                element.scrollLeft =
                    Math.min(first, lastStart(element, next)) * next.stride;
            }
            keepScrollRange(element);
        }
        measurePosition();
    }, [keepsFocusInView, measurePosition]);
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
                window.cancelAnimationFrame(revealFrame.current);
                const index = Array.from(element.children).indexOf(item);
                const left = index * current.stride;
                const first = element.scrollLeft;
                const visible =
                    left >= first &&
                    left + current.cardWidth <=
                        first + rowContentWidth(element);
                element.scrollTo({
                    left: visible
                        ? first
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
            element.addEventListener("scroll", measureScroll, {
                passive: true,
            });
            return () => {
                window.cancelAnimationFrame(revealFrame.current);
                rowMoves.delete(element);
                observer.disconnect();
                children.disconnect();
                element.removeEventListener("scroll", measureScroll);
                element.style.paddingInlineEnd = originalEndPadding.current;
                list.current = null;
            };
        },
        [measure, measureScroll],
    );
    const scroll = (direction: number) => {
        const element = list.current;
        const current = layout.current;
        if (!element || !current) return;
        const first = Math.round(element.scrollLeft / current.stride);
        const last = lastStart(element, current);
        const target = Math.min(
            last,
            Math.max(0, first + direction * current.count),
        );
        scrollRow(element, target * current.stride);
    };
    const reveal = useCallback((index: number, canReveal: () => boolean) => {
        window.cancelAnimationFrame(revealFrame.current);
        // reordering replaces snap targets. give the browser a frame to resnap
        // before starting a scroll to the film's new place.
        revealFrame.current = window.requestAnimationFrame(() => {
            revealFrame.current = window.requestAnimationFrame(() => {
                const element = list.current;
                const current = layout.current;
                if (!element || !current || !canReveal()) return;
                const left = index * current.stride;
                if (
                    left >= element.scrollLeft &&
                    left + current.cardWidth <=
                        element.scrollLeft + rowContentWidth(element)
                ) {
                    // a scroll still under way to another place would carry the film out of view
                    element.scrollTo({
                        left: element.scrollLeft,
                        behavior: "instant",
                    });
                    return;
                }
                scrollRow(element, left);
            });
        });
    }, []);
    return {
        ref,
        count,
        ...edges,
        reveal,
        previous: () => scroll(-1),
        next: () => scroll(1),
    };
}
