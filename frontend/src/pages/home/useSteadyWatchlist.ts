import { useState } from "react";
import { useMutationState, type UseQueryResult } from "@tanstack/react-query";
import {
    movieWritesKey,
    type MovieWriteVariables,
} from "@/hooks/movie/movieWriteOptions";
import type { MovieListItem, MovieListResponse } from "@/types/movie";

const noFilms: MovieListItem[] = [];

/** the list as read, but with each held film where it was, or still left out if it wasn't there */
function holdInPlace(
    shown: MovieListItem[],
    read: MovieListItem[],
    held: ReadonlySet<number>,
) {
    if (!held.size) return read;
    const films = read.filter(({ tmdb_id }) => !held.has(tmdb_id));
    const before = new Set<number>();
    for (const film of shown) {
        const { tmdb_id } = film;
        if (held.has(tmdb_id)) {
            const isBefore = films.map((other) => before.has(other.tmdb_id));
            films.splice(
                isBefore.lastIndexOf(true) + 1,
                0,
                read.find((other) => other.tmdb_id === tmdb_id) ?? film,
            );
        }
        before.add(tmdb_id);
    }
    return films;
}

/**
 * Home's watchlist as it stands during one visit. it sits above the page's other films, so a mark on one of those would
 * grow or shrink it and move the page under the visitor's finger, and not every browser makes up for that. a film whose
 * last save came from `below` therefore keeps its place, or stays out, until the next visit. every other change shows
 * once the list has been read again.
 */
export function useSteadyWatchlist(
    { data, dataUpdatedAt }: UseQueryResult<MovieListResponse>,
    below: symbol,
) {
    const writes = useMutationState({
        filters: { mutationKey: movieWritesKey },
        select: ({ options, state }) => {
            const variables = state.variables as
                MovieWriteVariables | undefined;
            return {
                film: Number(options.mutationKey?.[movieWritesKey.length]),
                hasFailed: state.status === "error",
                submittedAt: state.submittedAt,
                origin:
                    variables?.kind === "save" ? variables.origin : undefined,
            };
        },
    });
    const held = new Set<number>();
    for (const { film, hasFailed, submittedAt, origin } of writes) {
        if (hasFailed) continue;
        // a list read before the save can't answer it, so the film stays as it is until the next read
        if (origin === below || dataUpdatedAt < submittedAt) held.add(film);
        else held.delete(film);
    }

    const read = data?.results ?? noFilms;
    const [shown, setShown] = useState(read);
    const films = holdInPlace(shown, read, held);
    const isSame =
        films.length === shown.length &&
        films.every((film, index) => film === shown[index]);
    if (isSame) return shown;
    setShown(films);
    return films;
}
