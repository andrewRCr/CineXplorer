import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { movieSuggestionsQuery } from "@/lib/queries";
import type { MoviePickerItem } from "@/types/movie";

export function normalizeMovieSuggestionText(text: string) {
    // Python's split also treats these four control characters as whitespace.
    return (
        text
            // eslint-disable-next-line no-control-regex
            .split(/[\p{White_Space}\u001c-\u001f]+/u)
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
    );
}

const noItems: MoviePickerItem[] = [];

export function useMovieSuggestions(text: string) {
    const normalized = normalizeMovieSuggestionText(text);
    const client = useQueryClient();
    const { queryKey } = movieSuggestionsQuery(normalized);
    const cache = client.getQueryCache();
    // Watch the typed key without adding an observer that could keep a request alive.
    const subscribe = useCallback(
        (notify: () => void) => cache.subscribe(notify),
        [cache],
    );
    const cached = useSyncExternalStore(subscribe, () => {
        const state = client.getQueryState(queryKey);
        // Creating a cache entry during render leaves the read outcome unchanged.
        return state?.status === "pending" && state.errorUpdateCount === 0
            ? undefined
            : state;
    });
    const dataUpdateCount = cached?.dataUpdateCount ?? 0;
    const [search, setSearch] = useState({
        pending: normalized,
        active: "",
        settled: false,
        dataUpdateCountAtEdit: dataUpdateCount,
    });

    // Returning to a recent text still starts a new pause.
    if (search.pending !== normalized) {
        setSearch({
            ...search,
            pending: normalized,
            settled: false,
            dataUpdateCountAtEdit: dataUpdateCount,
        });
    }
    useEffect(() => {
        const timeout = window.setTimeout(() => {
            setSearch((previous) => ({
                ...previous,
                active: normalized,
                settled: true,
            }));
        }, 300);
        return () => window.clearTimeout(timeout);
    }, [normalized]);

    const eligible = normalized.length >= 2;
    // Keep the old subscription during the pause. Switching keys cancels its
    // request only if this was its last observer.
    const query = useQuery({
        ...movieSuggestionsQuery(search.active),
        enabled: eligible && search.settled,
    });

    const [lastAnswer, setLastAnswer] = useState<{
        text: string;
        items: MoviePickerItem[];
    }>();
    // A failed refetch can still carry an earlier answer for its key.
    if (
        query.data &&
        (lastAnswer?.text !== search.active || lastAnswer.items !== query.data)
    ) {
        setLastAnswer({ text: search.active, items: query.data });
    }

    // A retry without data changes the status to pending but keeps the error count.
    const hasFailed =
        cached && cached.status !== "success" && cached.errorUpdateCount > 0;
    // A peer's answer can arrive during the pause. Older data follows the debounce.
    const answerDuringPause =
        !search.settled && dataUpdateCount > search.dataUpdateCountAtEdit
            ? cached?.data
            : undefined;

    const isError = eligible && search.active === normalized && query.isError;
    const related =
        lastAnswer &&
        (normalized.startsWith(lastAnswer.text) ||
            lastAnswer.text.startsWith(normalized));
    return {
        items:
            eligible && !isError && !hasFailed
                ? (answerDuringPause ?? (related ? lastAnswer.items : noItems))
                : noItems,
        isSearching:
            eligible && (!search.settled || query.isFetching || query.isPaused),
        isError,
        isLimited:
            isError &&
            isAxiosError(query.error) &&
            query.error.response?.status === 429,
    };
}
