import { useCallback, useRef, useState } from "react";
import type { OrderedListPickerHandle } from "@/components/movie/library/OrderedListPicker";

export function useFilmPagePicker() {
    const control = useRef<OrderedListPickerHandle>(null);
    const getAddField = useCallback(
        () => control.current?.getFocusTarget() ?? null,
        [],
    );
    const openAddField = useCallback(() => {
        const picker = control.current;
        if (!picker) return false;
        picker.openAndFocus();
        return true;
    }, []);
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
        openAddField,
        revealFilm,
        picker: { ref: control, onAdd },
    };
}
