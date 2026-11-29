import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { libraryQuery, orderedListPickerSearchQuery } from "@/lib/queries";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import type { UserMoviesQueryParams } from "@/services/userMovieService";

const ownFilmFilters = {
    next_up: { watchlist: true, next_up: false, sort: "added" },
    favorites: { watched: true, favorite: false, sort: "rating" },
} satisfies Record<OrderedMovieList, UserMoviesQueryParams>;

export function useOrderedListPickerItems(
    list: OrderedMovieList,
    text: string,
) {
    const trimmed = text.trim();
    const wantsSearch = trimmed.length >= 2;
    const [debounced, setDebounced] = useState("");
    useEffect(() => {
        const timeout = window.setTimeout(() => setDebounced(text.trim()), 300);
        return () => window.clearTimeout(timeout);
    }, [text]);

    const isDebouncing = wantsSearch && trimmed !== debounced;
    const ownFilms = useQuery({
        ...libraryQuery(
            { ...ownFilmFilters[list], direction: "desc", page_size: 10 },
            { shouldReportServerError: () => false },
        ),
        enabled: !wantsSearch,
        select: (page) => page.results,
    });
    const search = useQuery({
        ...orderedListPickerSearchQuery(debounced),
        enabled: wantsSearch && !isDebouncing,
        placeholderData: keepPreviousData,
    });
    const read = wantsSearch ? search : ownFilms;

    return {
        items: read.data ?? [],
        isSearching: wantsSearch && (isDebouncing || search.isFetching),
        error: isDebouncing ? null : read.error,
        retry: read.refetch,
    };
}
