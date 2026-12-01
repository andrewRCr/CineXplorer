import { useCallback, useRef, useState } from "react";

export function useFilmPagePicker() {
    const [open, setOpen] = useState(false);
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    const button = useRef<HTMLButtonElement>(null);
    const restoreFocus = useRef(false);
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

    return {
        getAddButton,
        trigger: { open, ref: attach, onClick: () => setOpen(true) },
        picker: { open, anchor, onOpenChange: setOpen },
    };
}
