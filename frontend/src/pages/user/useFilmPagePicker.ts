import { useCallback, useRef, useState } from "react";
import type {
    OrderedListPickerHandle,
    PickerHandoff,
} from "@/components/movie/library/OrderedListPicker";

import type { useLibraryGridRead } from "@/hooks/movie/useLibraryGridRead";
import type { useOrderedMovieList } from "@/hooks/movie/useListMove";

export function useFilmPagePicker(
    list: ReturnType<typeof useOrderedMovieList>,
    grid: ReturnType<typeof useLibraryGridRead>,
) {
    const orderedFilms = list.data?.results;
    const gridPages = grid.data?.pages;
    const control = useRef<OrderedListPickerHandle>(null);
    const getAddField = useCallback(
        () => control.current?.getFocusTarget() ?? null,
        [],
    );
    const getAddHandoff = useCallback(() => control.current?.getHandoff(), []);
    const openAddField = useCallback(
        (handoff: PickerHandoff) => {
            const picker = control.current;
            if (!picker) return false;
            // Either section can be the first to show a film from the empty field.
            const chosen = ({ tmdb_id }: { tmdb_id: number }) =>
                handoff.chosenFilms.has(tmdb_id);
            const chosenFilmArrived =
                !!orderedFilms?.some(chosen) ||
                !!gridPages?.some(({ results }) => results?.some(chosen));
            picker.openAndFocus(handoff, chosenFilmArrived);
            return true;
        },
        [orderedFilms, gridPages],
    );
    const chosen = useRef(0);
    const lastSuccess = useRef(0);
    const [revealFilm, setRevealFilm] = useState<{ id: number } | null>(null);

    const onAdd = (added: Promise<number | undefined>) => {
        const selection = ++chosen.current;
        void added.then((id) => {
            if (id === undefined || selection < lastSuccess.current) return;
            lastSuccess.current = selection;
            setRevealFilm({ id });
        });
    };

    return {
        getAddField,
        getAddHandoff,
        openAddField,
        revealFilm,
        picker: { ref: control, onAdd },
    };
}
