import { useLayoutEffect, useRef, useState } from "react";

/** an element's width, measured before paint and on every resize; null until measured */
export function useMeasuredWidth<T extends HTMLElement>(enabled = true) {
    const ref = useRef<T>(null);
    const [width, setWidth] = useState<number | null>(null);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!enabled || !element) return;
        const measure = () => setWidth(element.offsetWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [enabled]);
    return { ref, width };
}
