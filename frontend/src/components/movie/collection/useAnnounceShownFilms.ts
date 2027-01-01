import { useEffect, useRef } from "react";
import { announce } from "@/lib/announcer";
import type { CatalogWindow } from "@/utilities/catalogWindow";
import { countWords, type ShownFilms } from "./shownFilms";

export function useAnnounceShownFilms(
    page: CatalogWindow | null,
    shown?: ShownFilms,
) {
    const previous = useRef<{
        page: CatalogWindow | null;
        shown?: ShownFilms;
        waiting?: boolean;
    }>(undefined);

    useEffect(() => {
        const last = previous.current;
        // the layout still holds the old report as a new page opens
        if (!page || last?.page !== page || !shown) {
            previous.current = { page };
            return;
        }

        const changed =
            last.shown !== undefined && last.shown.list !== shown.list;
        const retried =
            last.shown?.list === shown.list &&
            last.shown.retries < shown.retries;
        const waiting = changed || retried || last.waiting;
        const words = waiting ? countWords(shown) : "";
        previous.current = {
            page,
            shown,
            waiting: Boolean(waiting && !words),
        };
        if (words) announce(words);
    }, [page, shown]);
}
