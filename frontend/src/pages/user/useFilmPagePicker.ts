import { useCallback, useRef, useState } from "react";

export function useFilmPagePicker() {
    const [open, setOpen] = useState(false);
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    const button = useRef<HTMLButtonElement>(null);
    const restoreFocus = useRef(false);
    const additions = useRef<Promise<number | undefined>[]>([]);
    const [revealFilm, setRevealFilm] = useState<{ id: number } | null>(null);
    const attach = useCallback((element: HTMLButtonElement | null) => {
        // Focus restoration needs the current node before the picker repositions.
        if (!element && button.current === document.activeElement) {
            // React detaches the ref before removing the focused button.
            restoreFocus.current = true;
            queueMicrotask(() => {
                restoreFocus.current = false;
            });
        }
        button.current = element;
        setAnchor(element);
        if (element && restoreFocus.current) {
            restoreFocus.current = false;
            if (document.activeElement === document.body)
                element.focus({ preventScroll: true });
        }
    }, []);
    const getAddButton = useCallback(() => button.current, []);

    const changeOpen = (nextOpen: boolean) => {
        setOpen(nextOpen);
        if (nextOpen) {
            additions.current = [];
            setRevealFilm(null);
            return;
        }
        const current = additions.current;
        if (!current.length) return;
        // Resolve the last successful add in click order, even if it finishes after close.
        void Promise.all(current).then((ids) => {
            const id = ids.filter((id) => id !== undefined).at(-1);
            if (additions.current === current && id !== undefined)
                setRevealFilm({ id });
        });
    };

    return {
        getAddButton,
        revealFilm,
        trigger: { open, ref: attach, onClick: () => changeOpen(!open) },
        picker: {
            open,
            anchor,
            onOpenChange: changeOpen,
            onAdd: (added: Promise<number | undefined>) => {
                additions.current.push(added);
            },
        },
    };
}
