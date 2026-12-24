/**
 * hook for tracking scroll position and direction
 *
 * used for UI behaviors like collapsible navigation bars and "back to top" buttons
 * features:
 * - tracks current scroll position (scrollY)
 * - detects scroll direction with hysteresis to prevent flicker
 * - reports when scroll has passed a configurable threshold
 * - performance optimized with requestAnimationFrame throttling
 */

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { isPageHeldStill, onPageReleased } from "./pageHold";

/** scroll direction: 'down' when scrolling toward bottom, 'up' toward top, 'idle' at rest */
export type ScrollDirection = "up" | "down" | "idle";

/** options for configuring scroll state behavior */
export interface UseScrollStateOptions {
    /**
     * scroll distance (px) before isPastThreshold becomes true
     * @default 200
     */
    threshold?: number;

    /**
     * minimum scroll distance (px) required to change direction.
     * prevents direction flicker from small scroll movements.
     * @default 10
     */
    hysteresis?: number;
}

/** return value from useScrollState hook */
export interface ScrollState {
    /** current vertical scroll position in pixels */
    scrollY: number;

    /** current scroll direction */
    direction: ScrollDirection;

    /** true when scrollY >= threshold */
    isPastThreshold: boolean;
}

/** default configuration values */
const DEFAULT_THRESHOLD = 200;
const DEFAULT_HYSTERESIS = 10;

/**
 * tracks window scroll position and direction
 *
 * @param options - configuration options
 * @returns current scroll state with position, direction, and threshold status
 *
 * @example
 * ```tsx
 * const { scrollY, direction, isPastThreshold } = useScrollState({
 *   threshold: 200,
 *   hysteresis: 10
 * });
 *
 * // Hide nav when scrolling down past threshold
 * const isNavHidden = isPastThreshold && direction === 'down';
 * ```
 */
export function useScrollState(options?: UseScrollStateOptions): ScrollState {
    const { threshold = DEFAULT_THRESHOLD, hysteresis = DEFAULT_HYSTERESIS } =
        options ?? {};

    // current scroll position
    const [scrollY, setScrollY] = useState(() =>
        typeof window === "undefined" ? 0 : window.scrollY,
    );

    // current direction
    const [direction, setDirection] = useState<ScrollDirection>("idle");

    // track the position where direction last changed (for hysteresis calculation)
    const directionChangePositionRef = useRef(scrollY);

    // track if RAF is pending to avoid queueing multiple updates
    const rafPendingRef = useRef(false);

    // track mounted state to prevent stale callbacks after unmount
    const mountedRef = useRef(true);

    // handle scroll event with RAF throttling
    const handleScroll = useCallback(() => {
        if (rafPendingRef.current) return;

        rafPendingRef.current = true;

        requestAnimationFrame(() => {
            rafPendingRef.current = false;
            if (!mountedRef.current) return;
            if (isPageHeldStill()) return;

            const currentScrollY = window.scrollY;
            const previousScrollY = directionChangePositionRef.current;
            const delta = currentScrollY - previousScrollY;

            // update scroll position
            setScrollY(currentScrollY);

            // determine direction with hysteresis
            if (currentScrollY === 0) {
                // at top of page - reset to idle
                setDirection("idle");
                directionChangePositionRef.current = 0;
            } else if (Math.abs(delta) >= hysteresis) {
                // movement exceeds hysteresis threshold
                const newDirection: ScrollDirection = delta > 0 ? "down" : "up";
                setDirection(newDirection);
                directionChangePositionRef.current = currentScrollY;
            }
            // if delta < hysteresis, keep current direction (flicker prevention)
        });
    }, [hysteresis]);

    // set up and clean up scroll listener
    useEffect(() => {
        mountedRef.current = true;
        // initialize with current scroll position
        directionChangePositionRef.current = window.scrollY;

        // use passive: true for better scroll performance (indicates we won't call preventDefault)
        const listenerOptions: AddEventListenerOptions = { passive: true };
        window.addEventListener("scroll", handleScroll, listenerOptions);
        const stopWaiting = onPageReleased(handleScroll);

        return () => {
            mountedRef.current = false;
            stopWaiting();
            window.removeEventListener("scroll", handleScroll, listenerOptions);
        };
    }, [handleScroll]);

    // memoize return object for stable reference
    const state = useMemo<ScrollState>(
        () => ({
            scrollY,
            direction,
            isPastThreshold: scrollY >= threshold,
        }),
        [scrollY, direction, threshold],
    );

    return state;
}
