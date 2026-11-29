import { useCallback, useRef, useState } from "react";

export function useFilmPagePicker() {
    const [open, setOpen] = useState(false);
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    const button = useRef<HTMLButtonElement>(null);
    const attach = useCallback((element: HTMLButtonElement | null) => {
        // Focus restoration needs the current node before the picker repositions.
        button.current = element;
        setAnchor(element);
    }, []);
    const getAddButton = useCallback(() => button.current, []);

    return {
        getAddButton,
        trigger: { open, ref: attach, onClick: () => setOpen(true) },
        picker: { open, anchor, onOpenChange: setOpen },
    };
}
