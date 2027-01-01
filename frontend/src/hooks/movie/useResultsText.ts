import { useMemo } from "react";

/**
 * format total results count for display
 * - numbers <= 10,000 shown with locale formatting (e.g., "1,234")
 * - numbers > 10,000 shown as "10,000+" (TMDB API caps at 10,000)
 */
export function formatTotalResults(total: number | undefined): string {
    if (total === undefined || isNaN(total)) return "0";
    if (total < 0) return "0";
    if (total > 10000) return "10,000+";
    return total.toLocaleString();
}

/**
 * generate results text for infinite scroll mode
 *
 * shows: "X results" - simple total count
 * handles the 10,000+ cap for large result sets
 */
export function useInfiniteResultsText(
    totalResults: number | undefined,
    isLoading: boolean,
): string {
    return useMemo(() => {
        if (isLoading && totalResults === undefined)
            return "Loading results...";
        if (totalResults === undefined || totalResults === 0) return "";

        const totalText = formatTotalResults(totalResults);
        return `${totalText} results`;
    }, [totalResults, isLoading]);
}

/**
 * generate results text for sequential pagination mode
 *
 * shows: "Showing X-Y of Z results" for discrete page ranges. pages vary in size,
 * so the range starts after the results on the pages before this one.
 */
export function useSequentialResultsText(
    resultsBefore: number,
    currentPageCount: number,
    totalResults: number | undefined,
    isLoading: boolean,
): string {
    return useMemo(() => {
        if (isLoading && currentPageCount === 0) return "Loading results...";
        if (currentPageCount === 0) return "";

        const startIndex = resultsBefore + 1;
        const endIndex = resultsBefore + currentPageCount;
        const totalText = formatTotalResults(totalResults);

        return `Showing ${startIndex.toLocaleString()}-${endIndex.toLocaleString()} of ${totalText} results`;
    }, [resultsBefore, currentPageCount, totalResults, isLoading]);
}
