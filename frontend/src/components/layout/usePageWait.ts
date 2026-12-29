import { useLayoutEffect, useState } from "react";
import { useLocation } from "react-router";
import { announce } from "@/lib/announcer";

type Visibility = "hidden" | "fade" | "shown";
type Area = {
    message: string | undefined;
    show: (visibility: Visibility) => void;
    fade: ((path: string) => void) | null;
};
type PageWait = {
    path: string;
    areas: Set<Area>;
    timer?: ReturnType<typeof setTimeout>;
    showing: boolean;
};

let current: PageWait | undefined;

export function hasPageWait(path: string) {
    return current?.path === path && current.areas.size > 0;
}

/** a page that takes over from a held area keeps the scroll already set for that wait */
export function scrollToPageTop(path: string) {
    if (current?.path !== path && window.scrollY !== 0) {
        window.scrollTo({ top: 0, behavior: "instant" });
    }
}

function joinWait(path: string, area: Area) {
    if (current?.path !== path) {
        scrollToPageTop(path);
        clearTimeout(current?.timer);
        current = { path, areas: new Set(), showing: false };
    }

    const wait = current;
    wait.areas.add(area);
    if (area.message !== undefined) {
        if (!wait.showing && wait.timer === undefined) {
            wait.timer = setTimeout(() => {
                wait.timer = undefined;
                const timed = Array.from(wait.areas).filter(
                    ({ message }) => message !== undefined,
                );
                const message = timed.at(-1)?.message;
                if (message === undefined) return;
                wait.showing = true;
                for (const joined of timed) joined.show("fade");
                announce(message);
            }, 1000);
        }
        area.show(wait.showing ? "shown" : "hidden");
    }
    return () => {
        wait.areas.delete(area);
        if (wait.areas.size) return;
        // layout cleanups run before the next area's layout effects in the same commit
        queueMicrotask(() => {
            if (current !== wait || wait.areas.size) return;
            clearTimeout(wait.timer);
            current = undefined;
            area.fade?.(path);
        });
    };
}

/** shares the clock with the rest of this page's wait; an immediate provider display skips the clock */
export function usePageWait(
    message: string | undefined,
    fade: ((path: string) => void) | null = null,
) {
    const { pathname } = useLocation();
    const [visibility, show] = useState<Visibility>("hidden");
    useLayoutEffect(
        () => joinWait(pathname, { message, show, fade }),
        [pathname, message, fade],
    );
    return visibility;
}
