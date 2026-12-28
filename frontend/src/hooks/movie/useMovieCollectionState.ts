import { useState, useCallback, useMemo, useEffect, useRef } from "react";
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
import {
    hasActiveFilters as checkHasActiveFilters,
    hasActiveBrowseParams as checkHasActiveBrowseParams,
    countActiveParams,
    hasAdvancedFilterValues,
} from "@/utilities/browseParamUtils";
import {
    getAdvancedFilterHash,
    hasUserOverride,
    setUserOverride,
    clearUserOverride,
} from "@/utilities/advancedPanelOverride";

// better hook composition with multiple related concerns
interface UseMovieCollectionStateConfig {
    releaseWindow?: CatalogWindow | null;
    defaultBrowseParams?: Partial<BrowseParams>;
    // hook configuration
    enableUrlSync?: boolean;
    enableAdvancedFilters?: boolean;
    discardFilterDrafts?: () => void;
}

interface MovieCollectionState {
    // browse params state
    browseParams: BrowseParams;
    onBrowseParamsChange: (
        params: Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
    ) => void;

    // UI state
    isAdvancedPanelOpen: boolean;
    setIsAdvancedPanelOpen: (open: boolean) => void;
    toggleAdvancedPanel: () => void;

    // derived state
    hasActiveFilters: boolean; // excludes sort (for "Clear Filters" button visibility)
    hasActiveBrowseParams: boolean; // includes sort (for full param detection)
    hasActiveAdvancedFilters: boolean; // whether advanced filters are currently applied
    activeParamCount: number;

    // actions
    resetBrowseParams: () => void; // clears filters but preserves sort
}

/**
 * useMovieCollectionState
 *
 * manages browse/filter state for movie collection views.
 * handles URL synchronization, advanced panel state, and derived filter states.
 *
 * note: pagination is handled internally by TanStack Query (infinite scroll),
 * not managed by this hook.
 */
export const useMovieCollectionState = ({
    defaultBrowseParams,
    releaseWindow = null,
    enableUrlSync = true,
    enableAdvancedFilters = true,
    discardFilterDrafts,
}: UseMovieCollectionStateConfig = {}): MovieCollectionState => {
    // URL management (only if enabled)
    const urlState = useMovieCollectionUrl(
        enableUrlSync ? discardFilterDrafts : undefined,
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

    // track previous filter hash to detect filter changes (not initial mount)
    const prevFilterHashRef = useRef<string | null>(null);

    const [panel, setPanel] = useState(() => ({
        params: browseParams,
        enabled: enableAdvancedFilters,
        lastHash:
            enableAdvancedFilters && hasAdvancedFilterValues(browseParams)
                ? getAdvancedFilterHash(browseParams)
                : null,
        open:
            enableAdvancedFilters &&
            hasAdvancedFilterValues(browseParams) &&
            !hasUserOverride(browseParams),
    }));
    let panelOpen = panel.open;
    if (
        panel.params !== browseParams ||
        panel.enabled !== enableAdvancedFilters
    ) {
        const hash =
            enableAdvancedFilters && hasAdvancedFilterValues(browseParams)
                ? getAdvancedFilterHash(browseParams)
                : null;
        if (
            hash !== null &&
            ((panel.lastHash !== null && hash !== panel.lastHash) ||
                !hasUserOverride(browseParams))
        ) {
            panelOpen = true;
        }
        setPanel({
            params: browseParams,
            enabled: enableAdvancedFilters,
            lastHash: hash ?? panel.lastHash,
            open: panelOpen,
        });
    }

    // persist override changes after the render has committed
    useEffect(() => {
        if (enableAdvancedFilters && hasAdvancedFilterValues(browseParams)) {
            const hash = getAdvancedFilterHash(browseParams);
            if (
                prevFilterHashRef.current !== null &&
                prevFilterHashRef.current !== hash
            )
                clearUserOverride();
            prevFilterHashRef.current = hash;
        }
    }, [browseParams, enableAdvancedFilters]);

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

    // advanced panel toggle with better UX
    const isAdvancedPanelOpen = enableAdvancedFilters ? panelOpen : false;
    const setIsAdvancedPanelOpen = useCallback(
        (open: boolean) => {
            if (enableAdvancedFilters) {
                setPanel((current) => ({ ...current, open }));
            }
        },
        [enableAdvancedFilters],
    );

    const toggleAdvancedPanel = useCallback(() => {
        const newState = !isAdvancedPanelOpen;
        setIsAdvancedPanelOpen(newState);

        // if user is closing panel while advanced filters are active, set override.
        // this prevents auto-expand from re-opening on remount.
        if (!newState && hasAdvancedFilterValues(browseParams)) {
            setUserOverride(browseParams);
        }
    }, [isAdvancedPanelOpen, setIsAdvancedPanelOpen, browseParams]);

    // derived state using centralized utilities
    // hasActiveFilters excludes sort (for "Clear Filters" button visibility)
    const hasActiveFilters = useMemo(() => {
        return checkHasActiveFilters(browseParams);
    }, [browseParams]);

    // hasActiveBrowseParams includes sort (for full param detection)
    const hasActiveBrowseParams = useMemo(() => {
        return checkHasActiveBrowseParams(browseParams);
    }, [browseParams]);

    // use centralized function to avoid duplicate logic
    const hasActiveAdvancedFilters = useMemo(() => {
        return hasAdvancedFilterValues(browseParams);
    }, [browseParams]);

    const activeParamCount = useMemo(() => {
        return countActiveParams(browseParams);
    }, [browseParams]);

    // actions: clear filters but preserve sort (sort is user preference, not a filter)
    const resetBrowseParams = useCallback(() => {
        onBrowseParamsChange({
            ...DEFAULT_BROWSE_PARAMS,
            sortBy: browseParams.sortBy, // preserve current sort preference
        });
        setIsAdvancedPanelOpen(false);
    }, [onBrowseParamsChange, browseParams.sortBy, setIsAdvancedPanelOpen]);

    return {
        // state
        browseParams,
        onBrowseParamsChange,
        isAdvancedPanelOpen,
        setIsAdvancedPanelOpen,
        toggleAdvancedPanel,

        // derived state
        hasActiveFilters,
        hasActiveBrowseParams,
        hasActiveAdvancedFilters,
        activeParamCount,

        // actions
        resetBrowseParams,
    };
};
