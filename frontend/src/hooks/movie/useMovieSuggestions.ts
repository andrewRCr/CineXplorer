import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
    const [search, setSearch] = useState({
        pending: normalized,
        active: "",
        settled: false,
    });

    // Returning to a recent text still starts a new pause.
    if (search.pending !== normalized) {
        setSearch({ ...search, pending: normalized, settled: false });
    }
    useEffect(() => {
        const timeout = window.setTimeout(() => {
            setSearch({
                pending: normalized,
                active: normalized,
                settled: true,
            });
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

    const isError = eligible && search.active === normalized && query.isError;
    const related =
        lastAnswer &&
        (normalized.startsWith(lastAnswer.text) ||
            lastAnswer.text.startsWith(normalized));
    return {
        items: eligible && !isError && related ? lastAnswer.items : noItems,
        isSearching: eligible && (!search.settled || query.isFetching),
        isError,
        isLimited:
            isError &&
            isAxiosError(query.error) &&
            query.error.response?.status === 429,
    };
}
