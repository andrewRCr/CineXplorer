import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useMovieWrites } from "@/hooks/movie/useUserMovieState";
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
 * grow or shrink it and move the page under the visitor's finger, and not every browser makes up for that. a film that
 * such a mark puts on the watchlist, takes off it or moves along it therefore stays out, or keeps its place, until the
 * next visit or until it is marked somewhere other than `below`. every other change shows once the list has been read
 * again.
 */
export function useSteadyWatchlist(
    { data, dataUpdatedAt }: UseQueryResult<MovieListResponse>,
    below: symbol,
) {
    const writes = useMovieWrites();
    const held = new Set<number>();
    for (const write of writes) {
        const { film, isPending, submittedAt } = write;
        if (write.origin === below) {
            // the server can list a film some seconds before it answers the save that added it
            if (isPending ? write.isAdding : write.hasChangedWatchlist)
                held.add(film);
        } else if (!isPending) {
            // a list read before the save can't answer it, so the film stays as it is until the next read
            if (dataUpdatedAt < submittedAt) held.add(film);
            else held.delete(film);
        }
    }

    // until the list has been read there is nothing to keep still
    const read = data && (data.results ?? noFilms);
    const [shown, setShown] = useState(read);
    if (!read) return noFilms;
    const films = shown ? holdInPlace(shown, read, held) : read;
    const isSame =
        films.length === shown?.length &&
        films.every((film, index) => film === shown[index]);
    if (isSame) return shown;
    setShown(films);
    return films;
}
