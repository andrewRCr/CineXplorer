import type { MouseEvent } from "react";
import { isSameTabPress } from "./isSameTabPress";

/** what a pressed link knew of its film. a path is null when the film has no such picture, and absent when the link can't say */
export interface FilmOpeningNote {
    tmdb_id: number;
    title: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
}

// the last film pressed, for the page it opens
let lastOpening: FilmOpeningNote | undefined;

/** notes the film a press opens in this tab */
export function recordFilmOpening({
    tmdb_id,
    title,
    poster_path,
    backdrop_path,
}: FilmOpeningNote) {
    lastOpening = { tmdb_id, title };
    if (poster_path !== undefined) lastOpening.poster_path = poster_path;
    if (backdrop_path !== undefined) lastOpening.backdrop_path = backdrop_path;
}

export function readFilmOpening(id: number) {
    return lastOpening?.tmdb_id === id ? lastOpening : undefined;
}

export function clearFilmOpening(id: number) {
    if (lastOpening?.tmdb_id === id) lastOpening = undefined;
}

/** a link's click handler that notes its film when the press opens it here */
export function filmOpeningClick(film: FilmOpeningNote) {
    return (event: MouseEvent<HTMLAnchorElement>) => {
        if (isSameTabPress(event)) recordFilmOpening(film);
    };
}
