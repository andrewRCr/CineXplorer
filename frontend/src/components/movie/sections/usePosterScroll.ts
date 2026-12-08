import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { posterRowLayout } from "./posterRowLayout";

function scrollRow(element: HTMLUListElement, left: number) {
    element.scrollTo({
        left,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
    });
}

/** Keep native scrolling aligned to whole cards as the viewport and films change. */
export function usePosterScroll(
    columnLayout: typeof posterRowLayout = posterRowLayout,
) {
    const list = useRef<HTMLUListElement | null>(null);
    const revealFrame = useRef(0);
    const layout = useRef<ReturnType<typeof posterRowLayout> | null>(null);
    const calculateLayout = useRef(columnLayout);
    const [count, setCount] = useState(1);
    const [edges, setEdges] = useState({ atStart: true, atEnd: true });
    const measure = useCallback(() => {
        const element = list.current;
        if (!element) return;
        const width =
            element.getBoundingClientRect().width || element.clientWidth;
        if (width > 0) {
            const next = calculateLayout.current(width);
            const previous = layout.current;
            element.style.setProperty(
                "--poster-card-width",
                `${next.cardWidth}px`,
            );
            layout.current = next;
            setCount(next.count);
            if (previous && previous.stride !== next.stride) {
                const first = Math.round(element.scrollLeft / previous.stride);
                element.scrollLeft =
                    Math.min(
                        first,
                        Math.max(0, element.childElementCount - next.count),
                    ) * next.stride;
            }
        }
        const atStart = element.scrollLeft <= 1;
        const atEnd =
            element.scrollLeft + element.clientWidth >= element.scrollWidth - 1;
        setEdges((previous) =>
            previous.atStart === atStart && previous.atEnd === atEnd
                ? previous
                : { atStart, atEnd },
        );
    }, []);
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
            measure();
            const observer = new ResizeObserver(measure);
            observer.observe(element);
            const children = new MutationObserver(measure);
            children.observe(element, { childList: true });
            element.addEventListener("scroll", measure, { passive: true });
            return () => {
                window.cancelAnimationFrame(revealFrame.current);
                observer.disconnect();
                children.disconnect();
                element.removeEventListener("scroll", measure);
                list.current = null;
            };
        },
        [measure],
    );
    const scroll = (direction: number) => {
        const element = list.current;
        const current = layout.current;
        if (!element || !current) return;
        const first = Math.round(element.scrollLeft / current.stride);
        const last = Math.max(0, element.childElementCount - current.count);
        const target = Math.min(
            last,
            Math.max(0, first + direction * current.count),
        );
        scrollRow(element, target * current.stride);
    };
    const reveal = useCallback((index: number, canReveal: () => boolean) => {
        window.cancelAnimationFrame(revealFrame.current);
        // Reordering replaces snap targets. Give the browser a frame to resnap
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
                        element.scrollLeft + element.clientWidth
                )
                    return;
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
