import { useMemo, useCallback, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { urlNormalization } from "@/utilities/urlNormalization";
import { type BrowseParams, BROWSE_PARAM_KEYS } from "@/types/browseTypes";
import {
    parseBrowseParamsFromUrl,
    generateBrowseUrl,
} from "@/utilities/browseUrlSync";

/**
 * useMovieCollectionUrl
 *
 * synchronizes browse params (filters, sort) with URL query string.
 * provides two-way binding: URL changes update state, state changes update URL.
 *
 * note: pagination is handled internally by TanStack Query (infinite scroll),
 * not via URL params.
 */
export const useMovieCollectionUrl = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const browseParams = useMemo(
        () => parseBrowseParamsFromUrl(location.search),
        [location.search],
    );
    const pendingUpdate = useRef<{
        sourceKey: string;
        params: BrowseParams;
    } | null>(null);

    useLayoutEffect(() => {
        // discard the old base so returning to a history entry cannot reuse it
        if (pendingUpdate.current?.sourceKey !== location.key) {
            pendingUpdate.current = null;
        }
    }, [location.key]);

    // update URL when browse params change
    const handleBrowseParamsChange = useCallback(
        (
            newParamsOrUpdater:
                Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
            reason?: "normalize",
        ) => {
            // multiple filter debounces can fire before the router renders
            const pending = pendingUpdate.current;
            const previousParams =
                pending?.sourceKey === location.key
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

            pendingUpdate.current = {
                sourceKey: location.key,
                params: newParams,
            };
            void navigate(
                `${location.pathname}?${finalParams.toString()}`,
                reason === "normalize"
                    ? urlNormalization(location.key)
                    : { replace: true },
            );
        },
        [
            browseParams,
            location.key,
            location.pathname,
            location.search,
            navigate,
        ],
    );

    return {
        browseParams,
        handleBrowseParamsChange,
    };
};
