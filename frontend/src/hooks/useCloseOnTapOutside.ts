import { useEffect, useEffectEvent, type RefObject } from "react";

/** how far a finger drifts and still taps */
const TAP_DRIFT_PX = 10;
/** how long after a finger lifts its click can come. a disabled button sends none */
const CLICK_WAIT_MS = 500;

/**
 * closes what is open by a finger's tap outside it, and keeps that tap from whatever is under the finger: by itself it
 * closes and the tap goes on to press the link or button there as well. a finger that scrolls or swipes is left alone,
 * and so are a mouse and a press that `canPress` allows
 */
export function useCloseOnTapOutside({
    open,
    onClose,
    content,
    canPress,
}: {
    open: boolean;
    onClose: () => void;
    content: RefObject<HTMLElement | null>;
    canPress?: (target: Element) => boolean;
}) {
    const close = useEffectEvent(onClose);
    const allowsPress = useEffectEvent(
        (target: Node) => target instanceof Element && canPress?.(target),
    );

    useEffect(() => {
        if (!open) return;
        let isOpen = true;
        // where the tap in hand began. it lasts until its click, even if what is open closes or leaves before then
        let tap: { x: number; y: number } | null = null;
        let clickWait: ReturnType<typeof setTimeout> | undefined;
        const listening = new AbortController();
        const endTap = () => {
            clearTimeout(clickWait);
            clickWait = undefined;
            tap = null;
            if (!isOpen) listening.abort();
        };
        const onPointerDown = (event: PointerEvent) => {
            endTap();
            const { target, pointerType, clientX, clientY } = event;
            if (
                !isOpen ||
                pointerType === "mouse" ||
                !(target instanceof Node) ||
                content.current?.contains(target) ||
                allowsPress(target)
            )
                return;
            tap = { x: clientX, y: clientY };
            // left uncancelled, so the finger can still scroll the page or a row
            event.stopPropagation();
        };
        const onPointerUp = ({ clientX, clientY }: PointerEvent) => {
            if (!tap) return;
            const drift = Math.hypot(clientX - tap.x, clientY - tap.y);
            clearTimeout(clickWait);
            clickWait = setTimeout(endTap, CLICK_WAIT_MS);
            if (isOpen && drift <= TAP_DRIFT_PX) close();
        };
        // once the finger has lifted, a key's own click is no part of the tap
        const onKeyDown = () => {
            if (clickWait !== undefined) endTap();
        };
        // the mouse events a browser sends after a tap. a cancelled mousedown moves no focus
        const onPress = (event: MouseEvent) => {
            if (!tap) return;
            event.preventDefault();
            event.stopPropagation();
            if (event.type !== "click") return;
            if (isOpen) close();
            endTap();
        };
        // on the way down, before anything on the page hears of it
        const early = { capture: true, signal: listening.signal };
        window.addEventListener("pointerdown", onPointerDown, early);
        window.addEventListener("pointerup", onPointerUp, early);
        window.addEventListener("pointercancel", endTap, early);
        window.addEventListener("keydown", onKeyDown, early);
        window.addEventListener("mousedown", onPress, early);
        window.addEventListener("click", onPress, early);
        return () => {
            isOpen = false;
            if (!tap) listening.abort();
        };
    }, [open, content]);
}
