import { useCallback, useRef } from "react";
import type { usePosterScroll } from "./usePosterScroll";

export function usePosterListRef(
    scrollRef: ReturnType<typeof usePosterScroll>["ref"],
) {
    const listRef = useRef<HTMLUListElement>(null);
    const attachList = useCallback(
        (list: HTMLUListElement | null) => {
            listRef.current = list;
            const detachScroll = scrollRef(list);
            return () => {
                detachScroll?.();
                listRef.current = null;
            };
        },
        [scrollRef],
    );
    return { listRef, attachList };
}
