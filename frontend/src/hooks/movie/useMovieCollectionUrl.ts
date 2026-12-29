import {
    useMemo,
    useCallback,
    useContext,
    useEffectEvent,
    useLayoutEffect,
    useRef,
} from "react";
import {
    NavigationType,
    UNSAFE_NavigationContext,
    useLocation,
    useNavigate,
    useNavigationType,
} from "react-router";
import { urlNormalization } from "@/utilities/urlNormalization";
import { type BrowseParams, BROWSE_PARAM_KEYS } from "@/types/browseTypes";
import {
    parseBrowseParamsFromUrl,
    generateBrowseUrl,
    readBrowseParams,
} from "@/utilities/browseUrlSync";

function readHistoryKey(navigator: object): string | undefined {
    // declarative routers expose live history alongside the rendered location
    const location = "location" in navigator ? navigator.location : null;
    if (
        location &&
        typeof location === "object" &&
        "key" in location &&
        typeof location.key === "string"
    ) {
        return location.key;
    }
    return undefined;
}

/**
 * useMovieCollectionUrl
 *
 * synchronizes browse params (filters, sort) with URL query string.
 * provides two-way binding: URL changes update state, state changes update URL.
 *
 * note: pagination is handled internally by TanStack Query (infinite scroll),
 * not via URL params.
 */
export const useMovieCollectionUrl = (
    discardFilterDrafts?: () => void,
    readStrictly = false,
) => {
    const location = useLocation();
    const navigate = useNavigate();
    const navigationType = useNavigationType();
    const { navigator } = useContext(UNSAFE_NavigationContext);

    const reading = useMemo<{ browseParams: BrowseParams; isExact?: boolean }>(
        () =>
            readStrictly
                ? readBrowseParams(location.search)
                : { browseParams: parseBrowseParamsFromUrl(location.search) },
        [location.search, readStrictly],
    );
    const { browseParams } = reading;
    // the last change asked for, until the router has drawn it
    const pendingUpdate = useRef<{
        replacementKey: string | undefined;
        params: BrowseParams;
    } | null>(null);
    const replacementKeys = useRef(new Set<string>());
    const committedKey = useRef(location.key);
    const canDiscardFilterDrafts = discardFilterDrafts !== undefined;
    const discardAfterNavigation = useEffectEvent(() =>
        discardFilterDrafts?.(),
    );

    useLayoutEffect(() => {
        if (committedKey.current === location.key) return;
        committedKey.current = location.key;

        const filterReplacement =
            navigationType === NavigationType.Replace &&
            replacementKeys.current.has(location.key);
        if (!filterReplacement) discardAfterNavigation();

        // the router can draw one replacement while later ones wait, and a change made then still builds on the last of
        // them. anything else drawn is a new base, so returning to a history entry can't reuse an old one.
        if (!filterReplacement || readHistoryKey(navigator) === location.key) {
            pendingUpdate.current = null;
            replacementKeys.current.clear();
        }
    }, [location.key, navigationType, navigator]);

    useLayoutEffect(() => {
        if (!canDiscardFilterDrafts) return;

        const discardOnReturn = () => {
            // Back can return to this entry before the intervening route renders
            if (readHistoryKey(navigator) !== committedKey.current) return;
            pendingUpdate.current = null;
            replacementKeys.current.clear();
            discardAfterNavigation();
        };
        window.addEventListener("popstate", discardOnReturn);
        return () => window.removeEventListener("popstate", discardOnReturn);
    }, [canDiscardFilterDrafts, navigator]);

    // update URL when browse params change
    const handleBrowseParamsChange = useCallback(
        (
            newParamsOrUpdater:
                Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
            reason?: "normalize",
        ) => {
            // several changes can come before the router renders the first
            const pending = pendingUpdate.current;
            const historyKey = readHistoryKey(navigator);
            const isPendingReplacement =
                pending !== null && pending.replacementKey === historyKey;

            if (reason === "normalize" && isPendingReplacement) return;

            // a link or Back can change history before its location renders
            if (
                historyKey !== undefined &&
                historyKey !== location.key &&
                !isPendingReplacement
            ) {
                return;
            }

            const previousParams = isPendingReplacement
                ? pending.params
                : browseParams;
            const newParams =
                typeof newParamsOrUpdater === "function"
                    ? newParamsOrUpdater(previousParams)
                    : { ...previousParams, ...newParamsOrUpdater };

            const currentParams = new URLSearchParams(location.search);
            for (const key of BROWSE_PARAM_KEYS) currentParams.delete(key);
            const finalParams = new URLSearchParams();
            currentParams.forEach((value, key) => {
                if (readStrictly) finalParams.append(key, value);
                else finalParams.set(key, value);
            });
            new URLSearchParams(generateBrowseUrl(newParams)).forEach(
                (value, key) => finalParams.set(key, value),
            );

            void navigate(
                `${location.pathname}?${finalParams.toString()}`,
                reason === "normalize"
                    ? urlNormalization(location.key)
                    : { replace: true },
            );
            const replacementKey = readHistoryKey(navigator);
            if (replacementKey !== undefined) {
                replacementKeys.current.add(replacementKey);
            }
            pendingUpdate.current = {
                replacementKey,
                params: newParams,
            };
        },
        [
            browseParams,
            location.key,
            location.pathname,
            location.search,
            navigate,
            navigator,
            readStrictly,
        ],
    );

    return {
        ...reading,
        handleBrowseParamsChange,
    };
};
