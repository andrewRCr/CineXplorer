import { useState, useCallback, useMemo, useEffect } from "react";
import type { CatalogWindow } from "@/utilities/catalogWindow";
import type { BrowseParams } from "@/types/browseTypes";
import {
    DEFAULT_BROWSE_PARAMS,
    DEFAULT_SORT,
} from "@/constants/browseDefaults";
import { useMovieCollectionUrl } from "@/hooks/movie/useMovieCollectionUrl";
import {
    isLatinScriptLanguage,
    isTitleSort,
} from "@/utilities/sortAvailabilityUtils";
// better hook composition with multiple related concerns
interface UseMovieCollectionStateConfig {
    releaseWindow?: CatalogWindow | null;
    defaultBrowseParams?: Partial<BrowseParams>;
    // hook configuration
    enableUrlSync?: boolean;
}

interface MovieCollectionState {
    // browse params state
    browseParams: BrowseParams;
    onBrowseParamsChange: (
        params: Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
    ) => void;
}

/**
 * useMovieCollectionState
 *
 * manages browse/filter state for movie collection views.
 * keeps applied filters and sort in sync with the URL
 *
 * note: pagination is handled internally by TanStack Query (infinite scroll),
 * not managed by this hook.
 */
export const useMovieCollectionState = ({
    defaultBrowseParams,
    releaseWindow = null,
    enableUrlSync = true,
}: UseMovieCollectionStateConfig = {}): MovieCollectionState => {
    // URL management (only if enabled)
    const urlState = useMovieCollectionUrl(
        enableUrlSync && releaseWindow !== null,
    );

    // extract specific functions for stable dependencies
    const {
        browseParams: urlBrowseParams,
        isExact,
        handleBrowseParamsChange: urlHandleBrowseParamsChange,
    } = urlState;

    // memoize initial local browse params to prevent recreation
    const initialLocalBrowseParams = useMemo(
        () => ({
            ...DEFAULT_BROWSE_PARAMS,
            ...defaultBrowseParams,
        }),
        [defaultBrowseParams],
    );

    // for non-URL-synced mode, maintain local browse params
    const [localBrowseParams, setLocalBrowseParams] = useState<BrowseParams>(
        initialLocalBrowseParams,
    );

    // choose between URL-synced or local state
    const rawBrowseParams = enableUrlSync ? urlBrowseParams : localBrowseParams;
    const needsYearReset =
        (releaseWindow === "now-playing" || releaseWindow === "upcoming") &&
        Boolean(rawBrowseParams.minYear || rawBrowseParams.maxYear);
    const needsSortReset =
        (isTitleSort(rawBrowseParams.sortBy) &&
            !isLatinScriptLanguage(rawBrowseParams.language)) ||
        (releaseWindow === "upcoming" &&
            rawBrowseParams.sortBy === "vote_average.desc");
    const browseParams = useMemo(
        () =>
            needsYearReset || needsSortReset
                ? {
                      ...rawBrowseParams,
                      minYear: needsYearReset ? "" : rawBrowseParams.minYear,
                      maxYear: needsYearReset ? "" : rawBrowseParams.maxYear,
                      sortBy: needsSortReset
                          ? DEFAULT_SORT
                          : rawBrowseParams.sortBy,
                  }
                : rawBrowseParams,
        [rawBrowseParams, needsYearReset, needsSortReset],
    );
    if (!enableUrlSync && (needsYearReset || needsSortReset))
        setLocalBrowseParams(browseParams);
    // render corrected values before the first fetch, then replace all fixed URL fields together
    useEffect(() => {
        if (
            enableUrlSync &&
            (needsYearReset || needsSortReset || isExact === false)
        )
            urlHandleBrowseParamsChange(browseParams, "normalize");
    }, [
        enableUrlSync,
        needsYearReset,
        needsSortReset,
        isExact,
        browseParams,
        urlHandleBrowseParamsChange,
    ]);

    // optimize onBrowseParamsChange with stable references
    const onBrowseParamsChange = useCallback(
        (
            newParams:
                Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
        ) => {
            if (enableUrlSync) {
                urlHandleBrowseParamsChange(newParams);
            } else {
                if (typeof newParams === "function") {
                    setLocalBrowseParams(newParams);
                } else {
                    setLocalBrowseParams((prev) => ({ ...prev, ...newParams }));
                }
            }
        },
        [enableUrlSync, urlHandleBrowseParamsChange],
    );

    return { browseParams, onBrowseParamsChange };
};
