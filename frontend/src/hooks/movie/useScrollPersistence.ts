import { isRecord } from "@/utilities/typeGuards";
/**
 * useScrollPersistence - manages scroll position persistence for virtualized grids.
 *
 * provides scroll position saving and restoration for back-navigation UX.
 * handles the complexity of:
 * - location state detection for explicit back-navigation signals
 * - filter change detection (reset to top on param changes)
 * - restoration guard timing (prevents saving during restoration)
 * - following later pages in, for a return past the results loaded so far
 * - debounced scroll position saving
 * - scroll listener lifecycle management
 *
 * usage:
 * ```tsx
 * const { initialOffset } = useScrollPersistence({
 *   source: "discover",
 *   browseParams: { year: 2024, genres: [28] },
 *   isLoading: false,
 *   hasContent: movies.length > 0,
 *   isError: false,
 * });
 *
 * const virtualizer = useWindowVirtualizer({
 *   count: rowCount,
 *   estimateSize: () => ROW_HEIGHT,
 *   initialOffset,
 * });
 * ```
 */

import {
    useEffect,
    useLayoutEffect,
    useRef,
    useCallback,
    useMemo,
    useState,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { scrollToPageTop } from "@/components/layout/usePageWait";
import {
    getScrollStorageKey,
    getSavedScrollPosition,
    saveScrollPosition,
} from "@/components/movie/collection/shared/scrollStorage";
import { pageScrollY } from "@/hooks/pageHold";

/** debounce delay for scroll position saves (ms) */
const SCROLL_SAVE_DEBOUNCE = 200;

/** how many more pages a return follows before leaving the visitor where the results end */
const MAX_PAGES_FOLLOWED = 10;

/** input that means the visitor has taken over scrolling */
const VISITOR_INPUT_EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"];

interface UseScrollPersistenceOptions {
    /** the source/route identifier (e.g., "discover", "search", "top-rated") */
    source: string;
    /** current browse filter parameters */
    browseParams: object;
    /** search query (optional, for search routes) */
    query?: string;
    /** whether initial data is loading */
    isLoading: boolean;
    /** whether content exists (e.g., movies.length > 0) */
    hasContent: boolean;
    /** whether an error occurred */
    isError: boolean;
    /** optional memory condition for restoring a measured collection */
    canRestore?: (key: string) => boolean;
    /** called only after a position save passes the restoration guard */
    onSave?: (key: string) => void;
    /** retire a previous visit's restoration state on a fresh arrival or filter change */
    onFreshVisit?: (key: string) => void;
    /**
     * how many results have loaded. a grid that loads more as the visitor nears its end passes this and `hasMore`,
     * so a return past the loaded results keeps restoring as each page arrives.
     */
    loadedCount?: number;
    /** whether more results can load */
    hasMore?: boolean;
}

interface UseScrollPersistenceReturn {
    /** initial scroll offset for virtualizer. only non-zero for back-navigation. */
    initialOffset: number;
    scrollStorageKey: string;
}

/**
 * hook for managing scroll position persistence in virtualized grids.
 *
 * automatically handles:
 * - scroll position saving (debounced, on scroll)
 * - scroll restoration on back-navigation (via location state signal)
 * - reset to top on filter changes
 * - reset to top on errors
 * - cleanup of listeners and timeouts.
 */
export const useScrollPersistence = ({
    source,
    browseParams,
    query,
    isLoading,
    hasContent,
    isError,
    canRestore,
    onSave,
    onFreshVisit,
    loadedCount,
    hasMore = false,
}: UseScrollPersistenceOptions): UseScrollPersistenceReturn => {
    // --------------------------------------------------------------------------
    // scroll storage key
    // --------------------------------------------------------------------------

    // include query in scroll key for search routes (different queries = different scroll positions)
    const scrollStorageKey = useMemo(() => {
        const baseKey = getScrollStorageKey(source, browseParams);
        // append query to key for search routes
        return query ? `${baseKey}-q=${query}` : baseKey;
    }, [source, browseParams, query]);

    // track previous key to detect filter changes
    const prevScrollKeyRef = useRef(scrollStorageKey);

    // --------------------------------------------------------------------------
    // location state detection
    // --------------------------------------------------------------------------

    // detect if this is back-navigation (restore scroll) vs fresh load (reset to top).
    // uses explicit signal from React Router location state:
    // - "Back to Results" link sets state={{ restoreScroll: true }}
    // - after reading, we clear the state so refresh won't see it
    // - direct URL navigation has no state → reset to top.
    const location = useLocation();
    const navigate = useNavigate();
    const navigationState: unknown = location.state;
    const restoreScroll =
        isRecord(navigationState) && navigationState.restoreScroll === true;

    // capture restore signal synchronously for immediate use on mount.
    // initial value handles component mount; effect below handles subsequent
    // navigations (React Router v6 doesn't remount on navigation).
    const shouldRestoreScrollRef = useRef(restoreScroll);
    const hasRestoredScrollRef = useRef(false);
    const prevLocationKeyRef = useRef<string | undefined>(undefined);
    // set while the replace below clears the signal; that replace changes the
    // location key, but isn't a new navigation
    const clearingRestoreStateRef = useRef(false);

    // --------------------------------------------------------------------------
    // restoration guards
    // --------------------------------------------------------------------------

    // guard to prevent saving scroll position immediately after restoration
    // (virtualizer may not have full height yet, causing wrong position to be saved)
    const isRestoringScrollRef = useRef(false);
    // track restoration timeouts for cleanup (separate refs for nested timeouts)
    const restorationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
        null,
    );
    const restorationGuardTimeoutRef = useRef<ReturnType<
        typeof setTimeout
    > | null>(null);
    // the delayed re-scroll checks this, so it never scrolls a page shown after unmount
    const isMountedRef = useRef(false);

    // a return past the loaded results: the position it is still making for, how many more pages it may follow, the
    // result count it last scrolled at, and whether the initial re-scroll has finished (the guard lifts after both)
    const followingRef = useRef<{
        target: number;
        pagesLeft: number;
        lastCount: number;
    } | null>(null);
    const initialRestoreDoneRef = useRef(false);

    const releaseGuard = useCallback(() => {
        if (restorationGuardTimeoutRef.current) {
            clearTimeout(restorationGuardTimeoutRef.current);
        }
        restorationGuardTimeoutRef.current = setTimeout(() => {
            isRestoringScrollRef.current = false;
        }, 100);
    }, []);

    const stopFollowingRef = useRef<(() => void) | null>(null);
    const stopFollowing = useCallback(
        (releaseWhenDone = true) => {
            stopFollowingRef.current?.();
            stopFollowingRef.current = null;
            if (followingRef.current === null) return;
            followingRef.current = null;
            if (releaseWhenDone && initialRestoreDoneRef.current)
                releaseGuard();
        },
        [releaseGuard],
    );

    // read through a ref, so the scroll listener isn't replaced when loading ends: replacing it would cancel a save
    // still waiting out its delay
    const isLoadingRef = useRef(isLoading);
    useLayoutEffect(() => {
        isLoadingRef.current = isLoading;
        if (isLoading) scrollToPageTop(location.pathname);
    }, [isLoading, location.pathname, scrollStorageKey]);

    // a waiting return stands at the top. keep its saved place until there are results to land on.
    const returnPending = useCallback(
        () =>
            shouldRestoreScrollRef.current &&
            !hasRestoredScrollRef.current &&
            isLoadingRef.current &&
            (canRestore?.(scrollStorageKey) ?? true),
        [canRestore, scrollStorageKey],
    );

    // clean up restoration timeouts on unmount
    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            if (restorationTimeoutRef.current) {
                clearTimeout(restorationTimeoutRef.current);
            }
            if (restorationGuardTimeoutRef.current) {
                clearTimeout(restorationGuardTimeoutRef.current);
            }
            stopFollowingRef.current?.();
            stopFollowingRef.current = null;
            followingRef.current = null;
            isRestoringScrollRef.current = false;
        };
    }, []);

    // --------------------------------------------------------------------------
    // scroll position management
    // --------------------------------------------------------------------------

    // classify the visit before restoration, including navigation that keeps this component mounted
    useLayoutEffect(() => {
        const keyChanged = prevScrollKeyRef.current !== scrollStorageKey;
        const locationChanged = prevLocationKeyRef.current !== location.key;
        const clearingSignal =
            locationChanged && clearingRestoreStateRef.current;
        prevLocationKeyRef.current = location.key;
        prevScrollKeyRef.current = scrollStorageKey;
        if (clearingSignal) clearingRestoreStateRef.current = false;

        if (keyChanged || (locationChanged && !clearingSignal)) {
            shouldRestoreScrollRef.current = !keyChanged && restoreScroll;
            hasRestoredScrollRef.current = keyChanged;
            stopFollowing(false);
            isRestoringScrollRef.current = false;
            if (restorationTimeoutRef.current)
                clearTimeout(restorationTimeoutRef.current);
            if (restorationGuardTimeoutRef.current)
                clearTimeout(restorationGuardTimeoutRef.current);
            if (keyChanged || !restoreScroll) {
                onFreshVisit?.(scrollStorageKey);
                if ((keyChanged || onFreshVisit) && !isLoadingRef.current)
                    window.scrollTo(0, 0);
            }
        }
    }, [
        location.key,
        restoreScroll,
        scrollStorageKey,
        onFreshVisit,
        stopFollowing,
    ]);

    // consume the signal after the router has subscribed to navigation updates.
    // the resulting replace does not begin a fresh visit.
    useEffect(() => {
        if (restoreScroll && !clearingRestoreStateRef.current) {
            clearingRestoreStateRef.current = true;
            void navigate(location.pathname + location.search, {
                replace: true,
                state: null,
            });
        }
    }, [restoreScroll, location.pathname, location.search, navigate]);

    // restore scroll position for back-navigation (when explicitly signaled via location state)
    useLayoutEffect(() => {
        if (
            shouldRestoreScrollRef.current &&
            !hasRestoredScrollRef.current &&
            !isLoading &&
            hasContent &&
            (canRestore?.(scrollStorageKey) ?? true)
        ) {
            const savedPosition = getSavedScrollPosition(scrollStorageKey);
            if (savedPosition > 0) {
                // set guard before restoring to prevent immediate save of wrong position
                // (virtualizer may not have full content height yet on first scroll attempt)
                isRestoringScrollRef.current = true;
                initialRestoreDoneRef.current = false;

                // a grid that loads more near its end can hold the position past what has loaded: follow each page
                // that arrives until the position is reached (see the effect below)
                if (loadedCount !== undefined) {
                    followingRef.current = {
                        target: savedPosition,
                        pagesLeft: MAX_PAGES_FOLLOWED,
                        lastCount: loadedCount,
                    };
                    // the visitor has taken over: the return ends here, and where they are is saved
                    // now and as they scroll, even a scroll that ends at once
                    const visitorTookOver = () => {
                        stopFollowing(false);
                        shouldRestoreScrollRef.current = false;
                        if (restorationTimeoutRef.current) {
                            clearTimeout(restorationTimeoutRef.current);
                        }
                        if (restorationGuardTimeoutRef.current) {
                            clearTimeout(restorationGuardTimeoutRef.current);
                        }
                        isRestoringScrollRef.current = false;
                        saveScrollPosition(scrollStorageKey, pageScrollY());
                        onSave?.(scrollStorageKey);
                    };
                    for (const type of VISITOR_INPUT_EVENTS) {
                        window.addEventListener(type, visitorTookOver, {
                            passive: true,
                        });
                    }
                    stopFollowingRef.current = () => {
                        for (const type of VISITOR_INPUT_EVENTS) {
                            window.removeEventListener(type, visitorTookOver);
                        }
                    };
                }

                // three-step scroll restoration for virtualized content:
                // step 1: immediate scroll - positions viewport to trigger virtualizer to
                // render rows around the target position (even if content height is wrong)
                window.scrollTo(0, savedPosition);

                // step 2: delayed re-scroll after virtualizer has rendered content at this
                // position and measured correct heights. the rAF ensures layout is complete,
                // then the 50ms allows virtualizer to update its measurements.
                requestAnimationFrame(() => {
                    if (
                        !isMountedRef.current ||
                        !shouldRestoreScrollRef.current
                    )
                        return;
                    restorationTimeoutRef.current = setTimeout(() => {
                        window.scrollTo(0, savedPosition);
                        initialRestoreDoneRef.current = true;
                        // step 3: guard removal - wait for content to stabilize before allowing
                        // scroll position saves, unless the return is still following pages in.
                        // this re-scroll can itself reach the position, which ends the following.
                        const following = followingRef.current;
                        if (following === null) releaseGuard();
                        else if (window.scrollY >= following.target - 1) {
                            stopFollowing();
                        }
                    }, 50);
                });
            }
            hasRestoredScrollRef.current = true;
        }
    }, [
        isLoading,
        hasContent,
        scrollStorageKey,
        canRestore,
        location.key,
        loadedCount,
        onSave,
        releaseGuard,
        stopFollowing,
    ]);

    // follow a return past the loaded results: each page that arrives makes the document taller, so scroll again. at
    // the end of what has loaded, the grid loads the next page itself. stops once the position is reached, no more can
    // load, a load fails, the visitor takes over, or the page allowance runs out.
    useLayoutEffect(() => {
        const following = followingRef.current;
        if (following === null) return;
        const reached = () => window.scrollY >= following.target - 1;
        if (isError || reached()) {
            stopFollowing();
            return;
        }
        if (loadedCount !== undefined && loadedCount > following.lastCount) {
            following.lastCount = loadedCount;
            following.pagesLeft -= 1;
            window.scrollTo(0, following.target);
            if (reached() || following.pagesLeft <= 0) {
                stopFollowing();
                return;
            }
        }
        if (!hasMore) stopFollowing();
    }, [loadedCount, hasMore, isError, stopFollowing]);

    // scroll to top on error (reset position when data fetch fails)
    useLayoutEffect(() => {
        if (isError) {
            window.scrollTo(0, 0);
            hasRestoredScrollRef.current = true;
        }
    }, [isError]);

    // --------------------------------------------------------------------------
    // initial offset for virtualizer
    // --------------------------------------------------------------------------

    // get initial offset for virtualizer.
    // seed a return at its saved position only when its results are already there.
    const [initialRestoration, setInitialRestoration] = useState(() => ({
        key: scrollStorageKey,
        offset:
            !isLoading &&
            restoreScroll &&
            (canRestore?.(scrollStorageKey) ?? true)
                ? getSavedScrollPosition(scrollStorageKey)
                : 0,
    }));
    const keyChanged = initialRestoration.key !== scrollStorageKey;
    if (keyChanged) setInitialRestoration({ key: scrollStorageKey, offset: 0 });
    const initialOffset =
        isLoading || keyChanged ? 0 : initialRestoration.offset;

    // --------------------------------------------------------------------------
    // scroll position saving
    // --------------------------------------------------------------------------

    // debounced scroll save
    const scrollSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
        null,
    );

    const handleScroll = useCallback(() => {
        // skip saving if we're in the middle of restoring scroll position, or a return is waiting for its results
        if (isRestoringScrollRef.current || returnPending()) {
            return;
        }
        if (scrollSaveTimeoutRef.current) {
            clearTimeout(scrollSaveTimeoutRef.current);
        }
        scrollSaveTimeoutRef.current = setTimeout(() => {
            // double-check guard in case restoration started during debounce
            if (isRestoringScrollRef.current || returnPending()) {
                return;
            }
            saveScrollPosition(scrollStorageKey, pageScrollY());
            onSave?.(scrollStorageKey);
        }, SCROLL_SAVE_DEBOUNCE);
    }, [scrollStorageKey, onSave, returnPending]);

    // attach scroll listener for position saving
    useEffect(() => {
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", handleScroll);
            if (scrollSaveTimeoutRef.current) {
                clearTimeout(scrollSaveTimeoutRef.current);
            }
        };
    }, [handleScroll]);

    // --------------------------------------------------------------------------
    // return values
    // --------------------------------------------------------------------------

    return { initialOffset, scrollStorageKey };
};

export default useScrollPersistence;
