import {
    createContext,
    useCallback,
    useContext,
    useLayoutEffect,
    useRef,
} from "react";
import { NavigationType } from "react-router";
import { readBackState } from "@/components/navigation/backSteps";
import { pageMotion, prefersReducedMotion } from "@/theme/page-motion";
import { isRecord } from "@/utilities/typeGuards";
import type { FadeAfterArea } from "./usePageWait";

export const FadeAfterWait = createContext<FadeAfterArea | null>(null);
export const PageOpening = createContext<(() => () => void) | null>(null);
/** the ref for what a page shows while the rest of it waits, which fades in as the page opens */
export const ShownWhileWaiting = createContext<
    ReturnType<typeof usePageFadeParts>["ref"] | undefined
>(undefined);

/** whether a visit goes back to a page: by the browser, or by a link that brings the visitor to a place on it */
export function isPageReturn(navigation: NavigationType, state: unknown) {
    return (
        navigation === NavigationType.Pop ||
        (isRecord(state) && state.restoreScroll === true) ||
        readBackState(state).landing !== undefined
    );
}

export function fadePagePart(target: HTMLElement) {
    if (!target.isConnected || prefersReducedMotion()) return undefined;
    return target.animate?.([{ opacity: 0 }, {}], pageMotion.pageFade);
}

/** fades the existing elements of a page together without introducing a wrapper */
export function usePageFadeParts() {
    const parts = useRef(new Set<HTMLElement>());
    const ref = useCallback((part: HTMLElement | null) => {
        if (!part) return;
        parts.current.add(part);
        return () => {
            parts.current.delete(part);
        };
    }, []);
    const fade = useCallback(() => {
        const animations = Array.from(parts.current, fadePagePart);
        return () => animations.forEach((animation) => animation?.cancel());
    }, []);
    return { ref, fade };
}

export function useFadeTarget() {
    const element = useRef<HTMLDivElement>(null);
    const animation = useRef<Animation | undefined>(undefined);
    const stop = useCallback(() => {
        animation.current?.cancel();
        animation.current = undefined;
    }, []);
    const fade = useCallback(() => {
        const target = element.current;
        if (!target) return;
        stop();
        animation.current = fadePagePart(target);
    }, [stop]);
    return { element, fade, stop };
}

/** what fades in whatever takes the place of a held area here, once the page's wait ends */
export function useFadeAfterWait() {
    return useContext(FadeAfterWait);
}

/** registers a page that opens itself in its own layout effects */
export function useOpensPage() {
    const register = useContext(PageOpening);
    useLayoutEffect(() => register?.(), [register]);
}
