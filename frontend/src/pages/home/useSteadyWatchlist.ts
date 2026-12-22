import { useState } from "react";
import { useMutationState, type UseQueryResult } from "@tanstack/react-query";
import { movieWritesKey } from "@/hooks/movie/movieWriteOptions";
import type { MovieListItem, MovieListResponse } from "@/types/movie";

const noFilms: MovieListItem[] = [];

const holds = (list: MovieListResponse | undefined, film: number) =>
    list?.results?.some(({ tmdb_id }) => tmdb_id === film) ?? false;

/**
 * Home's watchlist as it stands during one visit. it sits above the page's other films, so a mark on one of those would
 * grow or shrink it and move the page under the visitor's finger, and not every browser makes up for that. such a mark
 * waits for the next visit. a film the visitor has used in the section itself comes and goes as it is marked, Undo
 * included: say so with `noteUse`.
 */
export function useSteadyWatchlist(result: UseQueryResult<MovieListResponse>) {
    const { data, isPending, isError, fetchStatus, refetch } = result;
    const lastWrite = useMutationState({
        filters: { mutationKey: movieWritesKey },
        select: ({ mutationId, options }) => ({
            id: mutationId,
            film: Number(options.mutationKey?.[movieWritesKey.length]),
        }),
    }).at(-1);
    const [writeBeforeVisit] = useState(lastWrite?.id);
    const [used, setUsed] = useState<ReadonlySet<number>>(() => new Set());
    const [read, setRead] = useState(data);
    const [shown, setShown] = useState(data);

    const isMarkedElsewhere =
        shown !== undefined &&
        lastWrite !== undefined &&
        lastWrite.id !== writeBeforeVisit &&
        !used.has(lastWrite.film);

    // each read is taken or left once, as it arrives
    if (data !== read) {
        setRead(data);
        const isUsedFilmMoving = [...used].some(
            (film) => holds(shown, film) !== holds(data, film),
        );
        if (!isMarkedElsewhere || isUsedFilmMoving) setShown(data);
    }

    const noteUse = (film: number) =>
        setUsed((films) =>
            films.has(film) ? films : new Set([...films, film]),
        );

    return {
        films: shown?.results ?? noFilms,
        result: {
            isPending,
            isError: isError && !isMarkedElsewhere,
            fetchStatus,
            refetch,
        },
        noteUse,
    };
}
