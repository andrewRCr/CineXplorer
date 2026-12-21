import {
    useLayoutEffect,
    useRef,
    type FocusEvent,
    type RefObject,
} from "react";

export function useRowArrowFocus({
    desktop,
    atStart,
    atEnd,
    target,
}: {
    desktop: boolean;
    atStart: boolean;
    atEnd: boolean;
    target: RefObject<HTMLElement | null>;
}) {
    const previous = useRef<HTMLButtonElement>(null);
    const next = useRef<HTMLButtonElement>(null);
    const focusedArrow = useRef<"previous" | "next" | null>(null);

    // an arrow holding focus hands it to the target when it goes out of reach
    useLayoutEffect(() => {
        const arrow = focusedArrow.current;
        if (!arrow || (desktop && !(arrow === "previous" ? atStart : atEnd)))
            return;
        const active = document.activeElement;
        const element = arrow === "previous" ? previous.current : next.current;
        if (active === element || !active || active === document.body) {
            focusedArrow.current = null;
            target.current?.focus({ preventScroll: true });
        }
    }, [desktop, atStart, atEnd, target]);

    // only keep tracking an arrow that the browser blurred because it went out of reach
    const onBlur = (event: FocusEvent<HTMLButtonElement>) => {
        const arrow = event.currentTarget;
        if (event.relatedTarget || (arrow.isConnected && !arrow.inert))
            focusedArrow.current = null;
    };

    return {
        previous: {
            ref: previous,
            onFocus: () => {
                focusedArrow.current = "previous";
            },
            onBlur,
        },
        next: {
            ref: next,
            onFocus: () => {
                focusedArrow.current = "next";
            },
            onBlur,
        },
    };
}
