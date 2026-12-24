import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from "react";
import { isPageHeldStill, onPageReleased } from "./pageHold";

/** how far from its top the page has to be before a scroll down folds anything, unless the caller says (px) */
export const FOLD_THRESHOLD = 200;

/** how far back from its furthest point the page has to move before its direction has turned (px) */
const TURN_DISTANCE = 15;

const isAtPageEnd = (y: number) =>
    y >= document.documentElement.scrollHeight - window.innerHeight - 1;

interface FoldOnScrollOptions {
    /** whether scrolling folds at all; while it doesn't, nothing is folded */
    enabled: boolean;
    /** how far from its top the page has to be before a scroll down folds it (px) */
    threshold?: number;
    /** whether something keeps it open, read in the frame that would fold */
    isHeld: () => boolean;
    /** called in each frame that moves down past the threshold, held or not */
    onScrollDown?: () => void;
    /** called as it folds, before `folded` changes */
    onFold?: () => void;
}

/**
 * folds a bar as the page scrolls down past `threshold`, and opens it as the page turns back up or nears its top. a
 * turn counts once the page is 15px back from the furthest point it reached.
 *
 * `open` opens it at once, and it then folds only after 15px more: call it for a press, and as something that held it
 * open closes, so the control that takes focus back still shows.
 */
export function useFoldOnScroll({
    enabled,
    threshold = FOLD_THRESHOLD,
    isHeld,
    onScrollDown,
    onFold,
}: FoldOnScrollOptions) {
    const [folded, setFolded] = useState(false);
    const isFolded = useRef(false);
    const lastY = useRef(0);
    // the furthest point reached in the current direction
    const furthestY = useRef(0);
    const isGoingDown = useRef(false);

    const fold = useCallback((next: boolean) => {
        isFolded.current = next;
        setFolded(next);
    }, []);

    const decide = useEffectEvent(() => {
        if (isPageHeldStill()) return;
        const y = window.scrollY;
        const movedDown = y > lastY.current;
        const movedUp = y < lastY.current;
        lastY.current = y;

        if (y <= 0) {
            furthestY.current = 0;
            isGoingDown.current = false;
        } else if (
            (isGoingDown.current
                ? y > furthestY.current
                : y < furthestY.current) ||
            // a page that gets shorter pulls the window up to its new end, which a visitor's own scroll up leaves
            (movedUp && isAtPageEnd(y))
        ) {
            furthestY.current = y;
        } else if (Math.abs(y - furthestY.current) >= TURN_DISTANCE) {
            isGoingDown.current = !isGoingDown.current;
            furthestY.current = y;
        }

        if (!isGoingDown.current || y < threshold) {
            fold(false);
        } else if (movedDown) {
            onScrollDown?.();
            if (isHeld()) {
                fold(false);
            } else if (!isFolded.current) {
                onFold?.();
                fold(true);
            }
        }
    });

    const measureFromHere = useCallback(() => {
        if (!isPageHeldStill()) lastY.current = window.scrollY;
        furthestY.current = lastY.current;
        isGoingDown.current = false;
    }, []);

    // a page that a dialog lets go somewhere else got there by no scroll of the visitor's, so the count starts there
    const carryOn = useEffectEvent(() => {
        const y = window.scrollY;
        if (y === lastY.current) return;
        lastY.current = y;
        furthestY.current = y;
        if (y < threshold) fold(false);
    });

    useEffect(() => {
        if (!enabled) return;
        measureFromHere();
        const stopWaiting = onPageReleased(() => carryOn());
        let frame = 0;
        const onScroll = () => {
            frame ||= requestAnimationFrame(() => {
                frame = 0;
                decide();
            });
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", onScroll);
            stopWaiting();
            cancelAnimationFrame(frame);
            fold(false);
        };
    }, [enabled, fold, measureFromHere]);

    const open = useCallback(() => {
        measureFromHere();
        fold(false);
    }, [fold, measureFromHere]);

    return { folded: enabled && folded, open };
}
