import { useSyncExternalStore } from "react";

/** a stretch of the window, top to foot, in pixels */
export interface WindowSpan {
    top: number;
    bottom: number;
}

/** the part of the window an open pop-up takes, which routine notices keep clear of */
export interface NoticeObstacle {
    /** the pop-up's own controls, which notices cover last and least */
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
    /** the notices' usual distance from the window's foot */
    foot: number;
    /** the gap notices keep from what they clear */
    gap: number;
    /** the height of the notices showing, stacked */
    notices: number;
}

let obstacle: NoticeObstacle | null = null;
const listeners = new Set<() => void>();

const sameSpan = (one?: WindowSpan, other?: WindowSpan) =>
    one?.top === other?.top && one?.bottom === other?.bottom;

/** an open pop-up reports where it sits, and null as it closes */
export function setNoticeObstacle(next: NoticeObstacle | null) {
    if (
        sameSpan(obstacle?.controls, next?.controls) &&
        sameSpan(obstacle?.opener ?? undefined, next?.opener ?? undefined) &&
        obstacle?.window === next?.window &&
        obstacle?.modal === next?.modal
    )
        return;
    obstacle = next;
    for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function useNoticeObstacle() {
    return useSyncExternalStore(subscribe, () => obstacle);
}

/**
 * the notices' distance from the window's foot beside an open pop-up. They keep clear of, first to last: the pop-up's
 * controls, what opened it, the navigation bar, and a gap from the pop-up. Where the window can't keep all of these,
 * they give up the last first, and cover as little of the controls, and keep as much of the gap, as they can. Beside
 * a pop-up that holds the page, the bar is out of reach already and costs nothing. Among places that keep the same,
 * they take the roomier of their usual sides (just above the pop-up, or their usual foot below it), then lower than
 * their usual foot, then the window's foot, then just under the bar.
 */
export function noticeBottom(
    { controls, opener, window, modal }: NoticeObstacle,
    { bar: barFoot, foot, gap, notices }: NoticeRoom,
) {
    const bar = modal ? 0 : barFoot;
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
            shown.top < bar ? 1 : 0,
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
