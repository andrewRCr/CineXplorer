import {
    useLayoutEffect,
    useMemo,
    useRef,
    type FocusEvent,
    type RefObject,
} from "react";
import type { Virtualizer } from "@tanstack/react-virtual";
import type { MovieListItem } from "@/types/movie";
import {
    describeMovieListControl,
    matchingMovieListControl,
    neighborAfterRemoval,
    type MovieListControl,
} from "./movieListFocus";

interface CardFocus {
    id: number;
    cell: HTMLElement;
    element: HTMLElement;
    control: MovieListControl;
}

/** Restore a grid control when new results remove its card or move it to another row. */
export function useGridCardFocus(
    enabled: boolean,
    movies: MovieListItem[],
    columns: number,
    container: RefObject<HTMLDivElement | null>,
    virtualizer: Virtualizer<Window, Element>,
    emptyFocusEl?: () => HTMLElement | null,
) {
    const ids = useMemo(
        () => (enabled ? movies.map((movie) => movie.tmdb_id) : []),
        [enabled, movies],
    );
    const previousIds = useRef(ids);
    const focused = useRef<CardFocus | null>(null);
    const pending = useRef<{
        id: number;
        from: CardFocus;
        scrolledRow?: number;
    } | null>(null);

    useLayoutEffect(() => {
        const previous = previousIds.current;
        previousIds.current = ids;
        if (!enabled) return;

        const active = document.activeElement;
        const current = focused.current;
        if (current && !current.cell.isConnected) {
            focused.current = null;
            if (
                previous !== ids &&
                (active === document.body || active === current.element)
            ) {
                // A surviving card can remount under a different virtual row.
                const id = ids.includes(current.id)
                    ? current.id
                    : neighborAfterRemoval(previous, ids, current.id);
                if (id !== undefined) pending.current = { id, from: current };
                else if (ids.length === 0) emptyFocusEl?.()?.focus();
            }
        }

        const target = pending.current;
        if (!target) return;
        const index = ids.indexOf(target.id);
        if (
            index === -1 ||
            (active !== document.body && active !== target.from.element)
        ) {
            pending.current = null;
            return;
        }
        const cell = container.current?.querySelector(
            `[data-movie-list-id="${target.id}"]`,
        );
        if (cell) {
            pending.current = null;
            matchingMovieListControl(cell, target.from.control)?.focus();
            return;
        }

        // Wait for the virtualizer to mount the destination before focusing it.
        const row = Math.floor(index / columns);
        if (target.scrolledRow !== row) {
            target.scrolledRow = row;
            virtualizer.scrollToIndex(row);
        }
    });

    function cellFocusProps(id: number) {
        if (!enabled) return;
        return {
            "data-movie-list-id": id,
            onFocus({
                currentTarget: cell,
                target: element,
            }: FocusEvent<HTMLElement>) {
                pending.current = null;
                focused.current = {
                    id,
                    cell,
                    element,
                    control: describeMovieListControl(cell, element),
                };
            },
            onBlur({
                currentTarget: cell,
                relatedTarget,
            }: FocusEvent<HTMLElement>) {
                if (cell.contains(relatedTarget)) return;
                const leaving = focused.current;
                queueMicrotask(() => {
                    if (focused.current === leaving && cell.isConnected)
                        focused.current = null;
                });
            },
        };
    }

    return cellFocusProps;
}
