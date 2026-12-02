/**
 * advanced panel override tracking utilities
 *
 * manages sessionStorage state for tracking when users manually close the
 * advanced filters panel. prevents auto-expand from re-opening the panel
 * for the same filter combination within a session.
 *
 * use case: user navigates to URL with advanced filters → panel auto-expands →
 * user closes it manually → navigating away and back shouldn't re-expand
 * (until filters change).
 */

import type { BrowseParams } from "@/types/browseTypes";
import { CORE_GENRE_IDS_SET } from "@/constants/browseDefaults";
import { isYearFilterAdvanced } from "@/utilities/yearFilterAnalysis";

// sessionStorage key for user panel override
const PANEL_OVERRIDE_KEY = "advancedPanelUserClosed";

/**
 * generate a hash of the advanced filter values for override tracking
 *
 * includes all filters that trigger auto-expand (see hasAdvancedFilterValues).
 * the hash is used to detect when filters have changed since the user closed the panel.
 */
export const getAdvancedFilterHash = (params: BrowseParams): string => {
    const parts: string[] = [];

    // rating filters
    if (params.minRating) parts.push(`mr:${params.minRating}`);
    if (params.maxRating) parts.push(`xr:${params.maxRating}`);

    // year filters that are "advanced" (not QuickBrowseBar presets)
    if (isYearFilterAdvanced(params.minYear, params.maxYear)) {
        parts.push(`yr:${params.minYear || ""}-${params.maxYear || ""}`);
    }

    // language filter
    if (params.language) parts.push(`lg:${params.language}`);

    // genres: multiple genres OR non-core genre (advanced filters)
    if (params.genres.length > 1) {
        parts.push(`gn:${[...params.genres].sort((a, b) => a - b).join(",")}`);
    } else if (
        params.genres.length === 1 &&
        !CORE_GENRE_IDS_SET.has(String(params.genres[0]))
    ) {
        parts.push(`gn:${params.genres[0]}`);
    }

    // certifications
    if (params.certifications?.length) {
        parts.push(`ct:${[...params.certifications].sort().join(",")}`);
    }

    return parts.join("|");
};

/**
 * check if user has overridden auto-expand for current filter combination
 */
export const hasUserOverride = (params: BrowseParams): boolean => {
    try {
        const hash = getAdvancedFilterHash(params);
        if (!hash) return false; // no advanced filters = no override possible
        const stored = sessionStorage.getItem(PANEL_OVERRIDE_KEY);
        return stored === hash;
    } catch {
        return false; // SSR or sessionStorage unavailable
    }
};

/**
 * set user override for current filter combination
 */
export const setUserOverride = (params: BrowseParams): void => {
    try {
        const hash = getAdvancedFilterHash(params);
        if (hash) {
            sessionStorage.setItem(PANEL_OVERRIDE_KEY, hash);
        }
    } catch {
        // SSR or sessionStorage unavailable - silently fail
    }
};

/**
 * clear user override (when filters change)
 */
export const clearUserOverride = (): void => {
    try {
        sessionStorage.removeItem(PANEL_OVERRIDE_KEY);
    } catch {
        // SSR or sessionStorage unavailable - silently fail
    }
};
