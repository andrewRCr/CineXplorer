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
    const focusedArrow = useRef<{
        direction: "previous" | "next";
        button: HTMLButtonElement;
        target: HTMLElement;
    } | null>(null);

    // the target ref can change when the whole row is replaced, even when its edge flags stay the same
    useLayoutEffect(() => {
        const arrow = focusedArrow.current;
        if (!arrow) return;
        if (arrow.target !== target.current) {
            focusedArrow.current = null;
            return;
        }
        const atEdge = arrow.direction === "previous" ? atStart : atEnd;
        if (desktop && !atEdge) return;
        focusedArrow.current = null;
        const active = document.activeElement;
        if (active === arrow.button || !active || active === document.body)
            arrow.target.focus({ preventScroll: true });
    });

    const rememberFocus = (
        direction: "previous" | "next",
        event: FocusEvent<HTMLButtonElement>,
    ) => {
        focusedArrow.current = target.current && {
            direction,
            button: event.currentTarget,
            target: target.current,
        };
    };

    // only keep tracking an arrow that the browser blurred because it went out of reach
    const onBlur = (event: FocusEvent<HTMLButtonElement>) => {
        const arrow = event.currentTarget;
        if (event.relatedTarget || (arrow.isConnected && !arrow.inert))
            focusedArrow.current = null;
    };

    return {
        previous: {
            onFocus: (event: FocusEvent<HTMLButtonElement>) =>
                rememberFocus("previous", event),
            onBlur,
        },
        next: {
            onFocus: (event: FocusEvent<HTMLButtonElement>) =>
                rememberFocus("next", event),
            onBlur,
        },
    };
}
