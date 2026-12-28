import { useLayoutEffect, useState } from "react";
import { useLocation } from "react-router";
import { announce } from "@/lib/announcer";

type Visibility = "hidden" | "fade" | "shown";
type Area = { message: string; show: (visibility: Visibility) => void };
type PageWait = {
    path: string;
    areas: Set<Area>;
    timer: ReturnType<typeof setTimeout>;
    showing: boolean;
};

let current: PageWait | undefined;

function startWait(path: string): PageWait {
    const wait: PageWait = {
        path,
        areas: new Set(),
        showing: false,
        timer: setTimeout(() => {
            const area = Array.from(wait.areas).at(-1);
            if (!area) return;
            wait.showing = true;
            for (const joined of wait.areas) joined.show("fade");
            announce(area.message);
        }, 1000),
    };
    return wait;
}

function joinWait(path: string, area: Area) {
    if (current?.path !== path) {
        clearTimeout(current?.timer);
        current = startWait(path);
    }

    const wait = current;
    wait.areas.add(area);
    area.show(wait.showing ? "shown" : "hidden");
    return () => {
        wait.areas.delete(area);
        if (wait.areas.size) return;
        // layout cleanups run before the next area's layout effects in the same commit
        queueMicrotask(() => {
            if (current !== wait || wait.areas.size) return;
            clearTimeout(wait.timer);
            current = undefined;
        });
    };
}

/** shares the clock with the rest of this page's wait; an immediate provider display skips the clock */
export function usePageWait(message: string | undefined) {
    const { pathname } = useLocation();
    const [visibility, show] = useState<Visibility>("hidden");
    useLayoutEffect(() => {
        if (message === undefined) return;
        return joinWait(pathname, { message, show });
    }, [pathname, message]);
    return visibility;
}
