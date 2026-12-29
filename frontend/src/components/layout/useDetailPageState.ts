import { useCallback, useLayoutEffect, useRef } from "react";
import { useDetailLanding, type PrepareLanding } from "./useDetailLanding";

/**
 * what a detail page keeps across its loading, error, not-found and finished states: it opens each film or person at
 * the top, or at the link "Back" returns to, and focus on one state's back link, or on the error's "Try again" as it
 * goes away, passes to the next state's back link, unless something else has taken focus since.
 *
 * @returns the ref for each state's back link, and the ref and press of the error's "Try again"
 */
export function useDetailPageState(
    id: number,
    {
        isPending,
        error,
        data,
        isFetching,
        refetch,
    }: {
        isPending: boolean;
        error: Error | null;
        data: unknown;
        isFetching: boolean;
        refetch: () => Promise<unknown>;
    },
    prepareLanding?: PrepareLanding,
) {
    useDetailLanding(id, !isPending, prepareLanding);

    // the router merges refs without cleanups, so this hears null both when a link leaves and, on every render, when
    // the same link is bound again
    const backLink = useRef<HTMLAnchorElement | null>(null);
    const heldFocusFor = useRef<number | null>(null);
    const backLinkRef = useCallback(
        (link: HTMLAnchorElement | null) => {
            if (!link) {
                heldFocusFor.current =
                    document.activeElement === backLink.current ? id : null;
                return;
            }
            if (link === backLink.current) heldFocusFor.current = null;
            backLink.current = link;
        },
        [id],
    );

    // kept apart from the link's, since a link that stays through the change is bound again after the button leaves
    const retryHeldFocusFor = useRef<number | null>(null);
    const retryRef = useCallback(
        (button: HTMLButtonElement | null) => () => {
            if (button && document.activeElement === button)
                retryHeldFocusFor.current = id;
        },
        [id],
    );

    const onRetry = () => {
        if (!isFetching) void refetch();
    };

    useLayoutEffect(() => {
        const retried = retryHeldFocusFor.current !== null;
        const previousId = retryHeldFocusFor.current ?? heldFocusFor.current;
        retryHeldFocusFor.current = null;
        heldFocusFor.current = null;
        const focused = document.activeElement;
        if (
            Object.is(previousId, id) &&
            (!focused || focused === document.body)
        )
            // "Try again" stands lower, so the page can be scrolled past the link
            backLink.current?.focus({ preventScroll: !retried });
    }, [id, isPending, error, data]);

    return { backLinkRef, retryRef, onRetry };
}
