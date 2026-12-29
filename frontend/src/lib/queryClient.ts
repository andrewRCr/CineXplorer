import axios from "axios";
import { QueryClient } from "@tanstack/react-query";

/**
 * TanStack Query client configuration for CineXplorer.
 *
 * default settings optimized for movie discovery data:
 * - staleTime: 5 minutes (movie data doesn't change frequently)
 * - gcTime: 30 minutes (keep cached data available for back navigation)
 * - queries retry Axios network and 5xx errors up to twice with exponential backoff, excluding cancellations
 * - mutations have no automatic retries
 * - queries skip automatic refetch on window focus and reconnect by default.
 */
export const queryClient = new QueryClient({
    defaultOptions: {
        mutations: { retry: false },
        queries: {
            // movie data is relatively stable - 5 minute stale time
            staleTime: 5 * 60 * 1000,

            // keep unused data in cache for 30 minutes
            // supports scroll position restoration on back navigation
            gcTime: 30 * 60 * 1000,

            // retry transient failures, preserving refusals and cancellations
            retry: (failureCount, error) =>
                failureCount < 2 &&
                axios.isAxiosError(error) &&
                !axios.isCancel(error) &&
                (!error.response || error.response.status >= 500),
            retryDelay: (attemptIndex) =>
                Math.min(1000 * 2 ** attemptIndex, 30000),

            // don't refetch on window focus - browsing shouldn't trigger reloads
            refetchOnWindowFocus: false,

            // don't refetch on reconnect by default
            refetchOnReconnect: false,
        },
    },
});
