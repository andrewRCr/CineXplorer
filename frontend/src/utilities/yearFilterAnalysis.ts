/**
 * year filter analysis utility
 *
 * centralizes all year filter logic for QuickBrowseBar preset detection,
 * advanced filter indication, and display value calculation.
 *
 * used by:
 * - ConnectedDropdowns (display state, disabled state)
 * - useMovieCollectionState (hasAdvancedFilterValues, getAdvancedFilterHash)
 */

import { yearOptions } from "@/constants/browseOptions";

/**
 * complete analysis of a year filter configuration
 */
export interface YearFilterAnalysis {
    /** no year filter is set */
    isEmpty: boolean;
    /** only minYear or only maxYear is set (not both) */
    isSingleValue: boolean;
    /** both min and max are set to the same year (e.g., 2024-2024) */
    isSameYear: boolean;
    /** 9-year span ending in 0 (e.g., 1980-1989) */
    isDecadeRange: boolean;
    /** whether the current filter matches a QuickBrowseBar preset */
    isInPresets: boolean;
    /** value for the dropdown Select: year, decade with apostrophe, "custom", or "" */
    displayValue: string;
    /** label to show in UI (may differ from displayValue for custom items, e.g., "1940's" vs "custom") */
    displayLabel: string;
}

/**
 * analyze a year filter configuration to determine its type and preset status
 */
export function analyzeYearFilter(
    minYear: string,
    maxYear: string,
): YearFilterAnalysis {
    const hasMin = !!minYear;
    const hasMax = !!maxYear;
    const isEmpty = !hasMin && !hasMax;

    if (isEmpty) {
        return {
            isEmpty: true,
            isSingleValue: false,
            isSameYear: false,
            isDecadeRange: false,
            isInPresets: true, // empty is effectively "Any Year" which is a preset
            displayValue: "",
            displayLabel: "",
        };
    }

    const isSingleValue = (hasMin && !hasMax) || (!hasMin && hasMax);
    const isSameYear = hasMin && hasMax && minYear === maxYear;

    // decade range: 9-year span where minYear ends in 0 (e.g., 1980-1989)
    const isDecadeRange =
        hasMin &&
        hasMax &&
        parseInt(maxYear, 10) - parseInt(minYear, 10) === 9 &&
        minYear.endsWith("0");

    // determine display value, label, and preset status
    let displayValue: string;
    let displayLabel: string;
    let isInPresets: boolean;

    if (isSingleValue) {
        const singleValue = minYear || maxYear;
        isInPresets = yearOptions.some((opt) => opt.value === singleValue);
        displayValue = isInPresets ? singleValue : "custom";
        displayLabel = singleValue; // always show the actual year
    } else if (isSameYear) {
        displayValue = minYear;
        displayLabel = minYear;
        isInPresets = yearOptions.some((opt) => opt.value === minYear);
    } else if (isDecadeRange) {
        // minYear is always 4-digit format from URL params/form state (e.g., "1980")
        const decadeValue = `${minYear}'s`;
        isInPresets = yearOptions.some((opt) => opt.value === decadeValue);
        displayValue = isInPresets ? decadeValue : "custom";
        displayLabel = decadeValue; // always show the decade (e.g., "1980's")
    } else {
        // arbitrary range (not a decade)
        displayValue = "custom";
        displayLabel = "Custom";
        isInPresets = false;
    }

    return {
        isEmpty,
        isSingleValue,
        isSameYear,
        isDecadeRange,
        isInPresets,
        displayValue,
        displayLabel,
    };
}

/**
 * check if a year filter should show as "Custom" (disabled dropdown, italic text)
 *
 * true when: year filter is set AND not matching a QuickBrowseBar preset
 * (excludes same-year selections which are selectable via dropdown)
 */
export function isYearFilterCustom(minYear: string, maxYear: string): boolean {
    const analysis = analyzeYearFilter(minYear, maxYear);
    return !analysis.isEmpty && !analysis.isInPresets && !analysis.isSameYear;
}

/**
 * check if a year filter should trigger the "advanced filters active" indicator.
 *
 * true when:
 * - single-value filter (only min or max) that's not in presets
 * - range filter (min != max) that's not a preset decade
 *
 * same-year selections (min === max) are NEVER advanced because any year
 * can be selected directly via the QuickBrowseBar dropdown.
 */
export function isYearFilterAdvanced(
    minYear: string,
    maxYear: string,
): boolean {
    const analysis = analyzeYearFilter(minYear, maxYear);

    // empty or same-year selections are never advanced
    if (analysis.isEmpty || analysis.isSameYear) return false;

    // single-value or range: advanced if not in presets
    return !analysis.isInPresets;
}
