import {
    useCallback,
    useLayoutEffect,
    useRef,
    type PointerEvent as ReactPointerEvent,
    type RefObject,
} from "react";

interface DragOrderOptions {
    axis: "x" | "y";
    mode: "card" | "handle";
    enabled?: boolean;
    itemIds: readonly number[];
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
    restore: () => void;
}

type DropMove = (place: number, onRefused: () => void) => void;

function clearSettle(settle: RefObject<Settle | null>) {
    const pending = settle.current;
    settle.current = null;
    pending?.restore();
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
    const optionsRef = useRef({ axis, mode, enabled, itemIds });

    useLayoutEffect(() => {
        const previous = optionsRef.current;
        optionsRef.current = { axis, mode, enabled, itemIds };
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
        if (!pending) return;
        const compatible =
            enabled && previous.axis === axis && previous.mode === mode;
        if (compatible && sameOrder(pending.before, itemIds)) return;
        clearSettle(settle);
        if (
            compatible &&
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
            clearSettle(settle);
            unguardClick.current?.();
            settleAnimation.current?.cancel();
        },
        [],
    );

    const press = useCallback(function press(
        event: ReactPointerEvent<HTMLElement>,
        from: number,
        onPlace: DropMove,
    ) {
        const { axis, mode, enabled, itemIds } = optionsRef.current;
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
        clearSettle(settle);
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
        // Transforms can extend scrollable overflow during the preview.
        const maxScroll = horizontal
            ? list.scrollWidth - list.clientWidth
            : list.scrollHeight - list.clientHeight;
        const minDelta = -from * stride;
        const maxDelta = (itemIds.length - 1 - from) * stride;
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
        let previewAt = from;
        let items: (HTMLElement | null)[] = [];
        let restorePreview: (() => void) | undefined;

        function displacement(at: PointerEvent) {
            return clamp(
                at[coordinate] - initialPoint + list[offset] - initialScroll,
                minDelta,
                maxDelta,
            );
        }

        function destination(delta: number) {
            return clamp(
                from + Math.round(delta / stride),
                0,
                itemIds.length - 1,
            );
        }

        function startPreview() {
            items = Array.from(list.children, (child) =>
                child instanceof HTMLElement ? child : null,
            );
            const original = items.map((child) => {
                if (!child) return undefined;
                const { transform, transition } = child.style;
                if (child !== item && !reducedMotion)
                    child.style.transition = `transform ${TRANSITION_MS}ms`;
                return () => {
                    child.style.transform = transform;
                    child.style.transition = transition;
                };
            });
            const { pointerEvents } = item.style;
            item.style.pointerEvents = "none";
            item.setAttribute("data-dragging", "");
            return () => {
                original.forEach((restore) => restore?.());
                item.style.pointerEvents = pointerEvents;
                item.removeAttribute("data-dragging");
            };
        }

        function update() {
            const delta = displacement(point);
            const to = destination(delta);
            item.style.transform = translate(axis, delta);
            if (to === previewAt) return;
            // Only the items crossed since the previous preview change their shift.
            for (
                let index = Math.min(previewAt, to);
                index <= Math.max(previewAt, to);
                index++
            ) {
                const child = items[index];
                if (!child || index === from) continue;
                const shift =
                    from < index && index <= to
                        ? -stride
                        : to <= index && index < from
                          ? stride
                          : 0;
                child.style.transform = shift ? translate(axis, shift) : "";
            }
            previewAt = to;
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
                    const step =
                        clamp((position - edge) / zone, -1, 1) * EDGE_STEP;
                    list[offset] = clamp(before + step, 0, maxScroll);
                    if (list[offset] !== before) update();
                }
            }
            frame = window.requestAnimationFrame(scrollFrame);
        }

        function restore() {
            list.style.scrollSnapType = scrollSnapType;
            list.style.scrollBehavior = scrollBehavior;
            restorePreview?.();
        }

        function stop(keepPreview = false) {
            gesture.current = null;
            controller.abort();
            if (!active) return;
            window.cancelAnimationFrame(frame);
            if (list.hasPointerCapture(pointerId))
                list.releasePointerCapture(pointerId);
            if (!keepPreview) restore();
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
                restorePreview = startPreview();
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
            if (!moved) {
                stop();
                return;
            }

            point = end;
            update();
            const after = [...itemIds];
            const pickedItem = after.splice(from, 1);
            after.splice(to, 0, ...pickedItem);
            const pending = {
                before: itemIds,
                after,
                item,
                transform: translate(axis, delta - (to - from) * stride),
                restore,
            };
            // Keep the preview painted until the reordered items commit.
            settle.current = pending;
            stop(true);
            onPlace(to + 1, () => {
                if (settle.current === pending) clearSettle(settle);
            });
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
    }, []);

    const itemProps = useCallback(
        (index: number, onPlace: DropMove) => ({
            onPointerDown: (event: ReactPointerEvent<HTMLElement>) =>
                press(event, index, onPlace),
        }),
        [press],
    );
    return { handleProps, itemProps };
}
