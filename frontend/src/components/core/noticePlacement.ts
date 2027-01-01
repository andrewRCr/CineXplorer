import {
    useEffect,
    useLayoutEffect,
    useRef,
    useSyncExternalStore,
} from "react";

/** a stretch of the window, top to foot, in pixels */
export interface WindowSpan {
    top: number;
    bottom: number;
}

/** the part of the window an open pop-up or dialog's controls take, which routine notices keep clear of */
export interface NoticeObstacle {
    /** the controls, which notices cover last and least */
    controls: WindowSpan;
    /** the button that opened the pop-up, as measured, which notices clear with it where they can */
    opener: WindowSpan | null;
    /** the window's height when the pop-up was measured */
    window: number;
    /** whether the pop-up holds the page behind it out of reach, navigation bar and all, as a sheet's backdrop does */
    modal: boolean;
}

/** the window's fixed parts and the notices' own height, in pixels */
export interface NoticeRoom {
    /** the foot of the sticky navigation bar, which notices keep clear of unless the pop-up already holds it */
    bar: number;
    /** the top edge of a narrow window's floating bar where it sits when open, or null in a wide window */
    pill: number | null;
    /** the notices' usual distance from the window's foot */
    foot: number;
    /** the gap notices keep from what they clear */
    gap: number;
    /** the height of the notices showing, stacked */
    notices: number;
}

/** a value the page's parts set and the notices read, outside React's tree since the notices are drawn beside it */
function createStore<Value>(initial: Value) {
    let value = initial;
    const listeners = new Set<() => void>();
    return {
        read: () => value,
        write: (next: Value) => {
            value = next;
            for (const listener of listeners) listener();
        },
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}

const obstacleStore = createStore<NoticeObstacle | null>(null);
const backToTopStore = createStore(false);
/** how far the top edge of each part of the page that notices stand above is from the window's foot, in pixels */
const reachStores = {
    "back-to-top": createStore(0),
    footer: createStore(0),
};
type ReachingPart = keyof typeof reachStores;

const sameSpan = (one?: WindowSpan, other?: WindowSpan) =>
    one?.top === other?.top && one?.bottom === other?.bottom;

/** an open pop-up reports where it sits, and null as it closes */
export function setNoticeObstacle(next: NoticeObstacle | null) {
    const obstacle = obstacleStore.read();
    if (
        sameSpan(obstacle?.controls, next?.controls) &&
        sameSpan(obstacle?.opener ?? undefined, next?.opener ?? undefined) &&
        obstacle?.window === next?.window &&
        obstacle?.modal === next?.modal
    )
        return;
    obstacleStore.write(next);
}

export function useNoticeObstacle() {
    return useSyncExternalStore(obstacleStore.subscribe, obstacleStore.read);
}

/** the open sheet's place, at the window's foot, all of it controls; its backdrop holds the page, bar and all */
export function sheetPlace(sheet: HTMLElement) {
    const controls = {
        top: window.innerHeight - sheet.offsetHeight,
        bottom: window.innerHeight,
    };
    return { controls, opener: null, modal: true };
}

/** an open menu's place and the button that opened it, which notices clear with it where they can */
export function menuPlace(menu: HTMLElement, button: HTMLElement | null) {
    const { top, bottom } = menu.getBoundingClientRect();
    const opener = button?.getBoundingClientRect();
    return {
        controls: { top, bottom },
        opener: opener ? { top: opener.top, bottom: opener.bottom } : null,
        modal: false,
    };
}

/**
 * while an element is shown, tells the notices where the controls in it sit, so they keep clear of them. `place` reads
 * that again whenever the element can have changed size or moved.
 */
export function usePlaceForNotices(
    element: HTMLElement | null,
    place: (element: HTMLElement) => Omit<NoticeObstacle, "window">,
) {
    useEffect(() => {
        if (!element) return;
        const measure = () =>
            setNoticeObstacle({
                ...place(element),
                window: window.innerHeight,
            });
        measure();
        const resized = new ResizeObserver(measure);
        resized.observe(element);
        // a menu is placed again as the page scrolls and its button moves, and the button with it
        const placed = new MutationObserver(measure);
        placed.observe(element, { attributeFilter: ["style"] });
        window.addEventListener("resize", measure);
        // a dialog scales as it opens, and what it holds can scroll
        document.addEventListener("animationend", measure);
        document.addEventListener("scroll", measure, true);
        return () => {
            resized.disconnect();
            placed.disconnect();
            window.removeEventListener("resize", measure);
            document.removeEventListener("animationend", measure);
            document.removeEventListener("scroll", measure, true);
            setNoticeObstacle(null);
        };
    }, [element, place]);
}

/** back to top reports whether it shows, and that it doesn't as it goes with its page */
export function setBackToTopShown(shown: boolean) {
    if (shown !== backToTopStore.read()) backToTopStore.write(shown);
}

export function useBackToTopShown() {
    return useSyncExternalStore(backToTopStore.subscribe, backToTopStore.read);
}

/**
 * while a part of the page shows, tells the notices how far up from the window's foot it reaches: nothing while it is
 * below the window, and nothing once it goes. a scroll changes that, and so does the page's length.
 */
export function useReachForNotices<Part extends HTMLElement>(
    part: ReachingPart,
    shown = true,
) {
    const ref = useRef<Part>(null);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!shown || !element) return;
        const { read, write } = reachStores[part];
        const measure = () => {
            const { top } = element.getBoundingClientRect();
            // up to a whole pixel, so that notices never stand between two
            const reach = Math.max(0, Math.ceil(window.innerHeight - top));
            if (reach !== read()) write(reach);
        };
        measure();
        const resized = new ResizeObserver(measure);
        resized.observe(document.body);
        // a page that fits its window keeps its height as a part of it grows
        resized.observe(element);
        window.addEventListener("scroll", measure, { passive: true });
        window.addEventListener("resize", measure);
        return () => {
            resized.disconnect();
            window.removeEventListener("scroll", measure);
            window.removeEventListener("resize", measure);
            write(0);
        };
    }, [part, shown]);
    return ref;
}

/**
 * keeps those distances on the notices' own group, as `--back-to-top-reach` and `--footer-reach`. they can change with
 * every frame of a scroll, and on the page's root each change would have the browser style the whole page again.
 */
export function useNoticeReaches(group: HTMLElement | null) {
    useLayoutEffect(() => {
        if (!group) return;
        const leave = Object.entries(reachStores).map(([part, store]) => {
            const follow = () =>
                group.style.setProperty(`--${part}-reach`, `${store.read()}px`);
            follow();
            return store.subscribe(follow);
        });
        return () => leave.forEach((unsubscribe) => unsubscribe());
    }, [group]);
}

/**
 * the notices' distance from the window's foot beside an open pop-up. They keep clear of, first to last: the pop-up's
 * controls, what opened it, the navigation bar and a narrow window's floating bar, and a gap from the pop-up. Where the
 * window can't keep all of these, they give up the last first, one bar before both, and cover as little of the controls,
 * and keep as much of the gap, as they can. Beside a pop-up that holds the page, the bars are out of reach already and
 * cost nothing. Among places that keep the same, they take the roomier of their usual sides (just above the pop-up, or
 * their usual foot below it), then lower than their usual foot, then just above the floating bar, then the window's
 * foot, then just under the navigation bar.
 */
export function noticeBottom(
    { controls, opener, window, modal }: NoticeObstacle,
    { bar: barFoot, pill: pillTop, foot, gap, notices }: NoticeRoom,
) {
    const bar = modal ? 0 : barFoot;
    const pill = modal || pillTop === null ? window : pillTop;
    // the pop-up and its button taken as one, the gap between them included
    const top = Math.min(controls.top, opener?.top ?? controls.top);
    const bottom = Math.max(controls.bottom, opener?.bottom ?? controls.bottom);
    const overlap = (shown: WindowSpan, part: WindowSpan) =>
        Math.max(
            0,
            Math.min(shown.bottom, part.bottom) - Math.max(shown.top, part.top),
        );
    // what a place gives up, worst first; of the gap, how much
    const cost = (shown: WindowSpan) => {
        const clear = [controls, opener].filter(
            (part): part is WindowSpan => !!part && !overlap(shown, part),
        );
        const nearest = Math.min(
            ...clear.map((part) =>
                Math.max(part.top - shown.bottom, shown.top - part.bottom),
            ),
        );
        return [
            overlap(shown, controls),
            opener && overlap(shown, opener) ? 1 : 0,
            (shown.top < bar ? 1 : 0) + (shown.bottom > pill ? 1 : 0),
            Math.max(0, gap - nearest),
        ];
    };

    const usualFoot = window - foot - notices;
    const justAbove = top - gap - notices;
    const roomAbove = top - gap - bar;
    const roomBelow = window - foot - Math.max(bottom + gap, bar);
    // the notices' top at each place worth trying, in order of preference
    const places = [
        ...(roomAbove >= roomBelow
            ? [justAbove, usualFoot]
            : [usualFoot, justAbove]),
        Math.max(usualFoot, bottom + gap, bar),
        pill - notices,
        window - notices,
        bar,
        // beside the controls or what opened them, with the gap or without it
        ...[controls, opener].flatMap((part) =>
            part
                ? [
                      part.bottom + gap,
                      part.top - gap - notices,
                      part.bottom,
                      part.top - notices,
                  ]
                : [],
        ),
        0,
    ];
    let best = { top: 0, cost: [Infinity] };
    for (const place of places) {
        const shownTop = Math.min(Math.max(place, 0), window - notices);
        const given = cost({ top: shownTop, bottom: shownTop + notices });
        const at = given.findIndex(
            (value, index) => value !== best.cost[index],
        );
        if (at >= 0 && (given[at] ?? 0) < (best.cost[at] ?? Infinity))
            best = { top: shownTop, cost: given };
    }
    return window - best.top - notices;
}
