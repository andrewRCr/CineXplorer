import { useCallback, useRef, useState } from "react";

export function useFilmPagePicker() {
    const field = useRef<HTMLInputElement>(null);
    const getAddField = useCallback(() => field.current, []);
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

    return { getAddField, revealFilm, picker: { ref: field, onAdd } };
}
