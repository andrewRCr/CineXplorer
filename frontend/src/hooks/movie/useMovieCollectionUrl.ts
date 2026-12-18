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
export const useMovieCollectionUrl = (discardFilterDrafts?: () => void) => {
    const location = useLocation();
    const navigate = useNavigate();
    const navigationType = useNavigationType();
    const { navigator } = useContext(UNSAFE_NavigationContext);

    const browseParams = useMemo(
        () => parseBrowseParamsFromUrl(location.search),
        [location.search],
    );
    const pendingUpdate = useRef<{
        sourceKey: string;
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
        // discard the old base so returning to a history entry cannot reuse it
        if (pendingUpdate.current?.sourceKey !== location.key) {
            pendingUpdate.current = null;
        }
        if (committedKey.current === location.key) return;
        committedKey.current = location.key;

        const filterReplacement =
            navigationType === NavigationType.Replace &&
            replacementKeys.current.has(location.key);
        if (!filterReplacement) discardAfterNavigation();

        // keep the keys of any replacements the router has yet to render
        if (!filterReplacement || readHistoryKey(navigator) === location.key) {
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
            // multiple filter debounces can fire before the router renders
            const pending =
                pendingUpdate.current?.sourceKey === location.key
                    ? pendingUpdate.current
                    : null;
            const historyKey = readHistoryKey(navigator);
            const isPendingReplacement =
                pending !== null && pending.replacementKey === historyKey;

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

            // generate browse params portion of URL
            const browseQueryString = generateBrowseUrl(newParams);

            // preserve non-browse params (e.g., "query" for movie search)
            const currentParams = new URLSearchParams(location.search);

            // build final URL: non-browse params + browse params
            const finalParams = new URLSearchParams();

            // first, add non-browse params from current URL
            currentParams.forEach((value, key) => {
                if (!BROWSE_PARAM_KEYS.includes(key as keyof BrowseParams)) {
                    finalParams.set(key, value);
                }
            });

            // then, merge in browse params
            const browseParams_ = new URLSearchParams(browseQueryString);
            browseParams_.forEach((value, key) => {
                finalParams.set(key, value);
            });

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
                sourceKey: location.key,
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
        ],
    );

    return {
        browseParams,
        handleBrowseParamsChange,
    };
};
