import {
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent as ReactPointerEvent,
} from "react";

interface DragOrderOptions {
    axis: "x" | "y";
    mode: "card" | "handle";
    enabled?: boolean;
    itemIds: readonly number[];
}

interface Preview {
    from: number;
    to: number;
    delta: number;
    stride: number;
    reducedMotion: boolean;
}

interface Gesture {
    axis: DragOrderOptions["axis"];
    mode: DragOrderOptions["mode"];
    order: readonly number[];
    stop: () => void;
}

interface Settle {
    before: readonly number[];
    after: readonly number[];
    item: HTMLElement;
    transform: string;
}

const THRESHOLD = 6;
const EDGE_STEP = 16;
const TRANSITION_MS = 150;
const HANDLE = "[data-drag-handle]";
const CONTROLS =
    'button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="menuitem"]';

const handleProps = {
    "data-drag-handle": "",
    "aria-hidden": true,
    tabIndex: -1,
    minW: "8",
    minH: "8",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    touchAction: "none",
    userSelect: "none",
    cursor: "grab",
} as const;

const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value));
const sameOrder = (a: readonly number[], b: readonly number[]) =>
    a.length === b.length && a.every((id, index) => id === b[index]);

function translate(axis: DragOrderOptions["axis"], pixels: number) {
    return `translate${axis === "x" ? "X" : "Y"}(${pixels}px)`;
}

function previewStyle(
    axis: DragOrderOptions["axis"],
    preview: Preview,
    index: number,
): CSSProperties | undefined {
    const { from, to, delta, stride, reducedMotion } = preview;
    if (index === from)
        return { transform: translate(axis, delta), pointerEvents: "none" };
    const shiftsLeft = from < index && index <= to;
    const shiftsRight = to <= index && index < from;
    return {
        transform:
            shiftsLeft || shiftsRight
                ? translate(axis, shiftsLeft ? -stride : stride)
                : undefined,
        transition: reducedMotion ? undefined : `transform ${TRANSITION_MS}ms`,
    };
}

function acceptsStart(
    target: Element,
    type: string,
    mode: DragOrderOptions["mode"],
) {
    return mode === "handle"
        ? (type === "mouse" || type === "touch") &&
              target.closest(HANDLE) !== null
        : type === "mouse" && target.closest(CONTROLS) === null;
}

function isInside(pointer: PointerEvent, rect: DOMRect) {
    return (
        pointer.clientX >= rect.left &&
        pointer.clientX <= rect.right &&
        pointer.clientY >= rect.top &&
        pointer.clientY <= rect.bottom
    );
}

/** Consume the compatibility click from this gesture, including after Escape releases capture. */
function guardDragClick(list: HTMLElement, pointerId: number) {
    const controller = new AbortController();
    const { signal } = controller;
    let released = false;
    const end = (event: PointerEvent) => {
        if (event.pointerId === pointerId) released = true;
    };
    window.addEventListener("pointerup", end, { capture: true, signal });
    window.addEventListener("pointercancel", end, { capture: true, signal });
    window.addEventListener(
        "pointerdown",
        (event) => {
            if (released || event.pointerId === pointerId) controller.abort();
        },
        { capture: true, signal },
    );
    window.addEventListener(
        "click",
        (event) => {
            if (
                event.detail === 0 ||
                !(event.target instanceof Node) ||
                !list.contains(event.target)
            )
                return;
            if (event instanceof PointerEvent && event.pointerId !== pointerId)
                return;
            event.preventDefault();
            event.stopImmediatePropagation();
            controller.abort();
        },
        { capture: true, signal },
    );
    return () => controller.abort();
}

/** Reorder equal-size direct list items and report a one-based place for the pressed item. */
export function useDragOrder({
    axis,
    mode,
    enabled = true,
    itemIds,
}: DragOrderOptions) {
    const gesture = useRef<Gesture | null>(null);
    const unguardClick = useRef<(() => void) | null>(null);
    const settle = useRef<Settle | null>(null);
    const settleAnimation = useRef<Animation | null>(null);
    const [preview, setPreview] = useState<Preview | null>(null);

    useLayoutEffect(() => {
        const current = gesture.current;
        if (
            current &&
            (!enabled ||
                current.axis !== axis ||
                current.mode !== mode ||
                !sameOrder(current.order, itemIds))
        ) {
            current.stop();
        }

        const pending = settle.current;
        if (!pending || sameOrder(pending.before, itemIds)) return;
        settle.current = null;
        if (
            sameOrder(pending.after, itemIds) &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            settleAnimation.current =
                pending.item.animate?.(
                    [{ transform: pending.transform }, { transform: "none" }],
                    { duration: TRANSITION_MS, easing: "ease-out" },
                ) ?? null;
        }
    }, [axis, enabled, itemIds, mode]);

    useLayoutEffect(
        () => () => {
            gesture.current?.stop();
            unguardClick.current?.();
            settleAnimation.current?.cancel();
        },
        [],
    );

    function press(
        event: ReactPointerEvent<HTMLElement>,
        from: number,
        onPlace: (place: number) => void,
    ) {
        if (gesture.current || !enabled || event.button !== 0) return;
        const item = event.currentTarget;
        const { target, pointerId } = event;
        const parent = item.parentElement;
        if (
            !parent ||
            !(target instanceof Element) ||
            !item.contains(target) ||
            !acceptsStart(target, event.pointerType, mode)
        )
            return;

        const list = parent;
        const first = list.children.item(0);
        const second = list.children.item(1);
        if (!first || !second || list.children.item(from) !== item) return;
        settle.current = null;
        settleAnimation.current?.cancel();
        const horizontal = axis === "x";
        const leading = horizontal ? "left" : "top";
        const trailing = horizontal ? "right" : "bottom";
        const offset = horizontal ? "scrollLeft" : "scrollTop";
        const coordinate = horizontal ? "clientX" : "clientY";
        const stride =
            second.getBoundingClientRect()[leading] -
            first.getBoundingClientRect()[leading];
        if (stride <= 0) return;

        const initialScroll = list[offset];
        const initialPoint = event[coordinate];
        const { scrollSnapType, scrollBehavior } = list.style;
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        const controller = new AbortController();
        const options = { capture: true, signal: controller.signal };
        let point = event.nativeEvent;
        let active = false;
        let frame = 0;

        function displacement(at: PointerEvent) {
            return at[coordinate] - initialPoint + list[offset] - initialScroll;
        }

        function destination(delta: number) {
            return clamp(
                from + Math.round(delta / stride),
                0,
                itemIds.length - 1,
            );
        }

        function update() {
            const delta = displacement(point);
            setPreview({
                from,
                to: destination(delta),
                delta,
                stride,
                reducedMotion,
            });
        }

        function scrollFrame() {
            const rect = list.getBoundingClientRect();
            const zone = Math.min(
                stride / 2,
                (rect[trailing] - rect[leading]) / 2,
            );
            if (zone > 0) {
                const position = point[coordinate];
                const edge = clamp(
                    position,
                    rect[leading] + zone,
                    rect[trailing] - zone,
                );
                if (position !== edge) {
                    const before = list[offset];
                    list[offset] +=
                        clamp((position - edge) / zone, -1, 1) * EDGE_STEP;
                    if (list[offset] !== before) update();
                }
            }
            frame = window.requestAnimationFrame(scrollFrame);
        }

        function stop() {
            gesture.current = null;
            controller.abort();
            if (!active) return;
            window.cancelAnimationFrame(frame);
            if (list.hasPointerCapture(pointerId))
                list.releasePointerCapture(pointerId);
            list.style.scrollSnapType = scrollSnapType;
            list.style.scrollBehavior = scrollBehavior;
            setPreview(null);
        }

        function move(next: PointerEvent) {
            if (next.pointerId !== pointerId) return;
            point = next;
            if (!active) {
                if (Math.abs(next[coordinate] - initialPoint) < THRESHOLD)
                    return;
                active = true;
                list.setPointerCapture(pointerId);
                list.style.scrollSnapType = "none";
                list.style.scrollBehavior = "auto";
                unguardClick.current?.();
                unguardClick.current = guardDragClick(list, pointerId);
                frame = window.requestAnimationFrame(scrollFrame);
            }
            next.preventDefault();
            update();
        }

        function drop(end: PointerEvent) {
            if (end.pointerId !== pointerId) return;
            const delta = displacement(end);
            const to = destination(delta);
            const moved =
                active &&
                to !== from &&
                isInside(end, list.getBoundingClientRect());
            if (moved && !reducedMotion) {
                const after = [...itemIds];
                const pickedItem = after.splice(from, 1);
                after.splice(to, 0, ...pickedItem);
                settle.current = {
                    before: itemIds,
                    after,
                    item,
                    transform: translate(axis, delta - (to - from) * stride),
                };
            }
            stop();
            if (moved) onPlace(to + 1);
        }

        function cancel(event: PointerEvent) {
            if (event.pointerId === pointerId) stop();
        }

        gesture.current = { axis, mode, order: itemIds, stop };
        window.addEventListener("pointermove", move, options);
        window.addEventListener("pointerup", drop, options);
        window.addEventListener("pointercancel", cancel, options);
        list.addEventListener(
            "selectstart",
            (selection) => selection.preventDefault(),
            options,
        );
        list.addEventListener(
            "lostpointercapture",
            (event) => {
                if (event.target === list) cancel(event);
            },
            options,
        );
        window.addEventListener(
            "keydown",
            (key) => {
                if (key.key !== "Escape" || key.isComposing) return;
                if (active) {
                    // Window capture runs before a dialog's document-level Escape listener.
                    key.preventDefault();
                    key.stopImmediatePropagation();
                }
                stop();
            },
            options,
        );
    }

    return {
        handleProps,
        itemProps: (index: number, onPlace: (place: number) => void) => ({
            onPointerDown: (event: ReactPointerEvent<HTMLElement>) =>
                press(event, index, onPlace),
            "data-dragging": preview?.from === index ? "" : undefined,
            style: preview ? previewStyle(axis, preview, index) : undefined,
        }),
    };
}
