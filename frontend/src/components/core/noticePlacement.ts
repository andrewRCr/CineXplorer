import { useSyncExternalStore } from "react";

/** a stretch of the window, top to foot, in pixels */
export interface WindowSpan {
    top: number;
    bottom: number;
}

/** the part of the window an open pop-up takes, which routine notices keep clear of */
export interface NoticeObstacle extends WindowSpan {
    /** the pop-up's own controls, which notices never cover; the rest is what opened it */
    controls: WindowSpan;
    /** the window's height when the pop-up was measured */
    window: number;
}

/** the window's fixed parts and the notices' own height, in pixels */
export interface NoticeRoom {
    /** the foot of the sticky navigation bar */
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
        sameSpan(obstacle ?? undefined, next ?? undefined) &&
        sameSpan(obstacle?.controls, next?.controls) &&
        obstacle?.window === next?.window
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
 * the notices' distance from the window's foot beside an open pop-up, by the first of these that fits them:
 * - a side clear of the pop-up, the bar and their usual foot, the roomier when both do: just above the pop-up, or at
 *   their usual foot below it
 * - whole in the window and clear of the pop-up: lower than their usual foot, or failing that over the bar
 * - over what opened the pop-up, just past its controls on that side, never over the controls
 * - whole in the window at its edge on that side, as close as the window allows
 */
export function noticeBottom(
    { top, bottom, controls, window }: NoticeObstacle,
    { bar, foot, gap, notices }: NoticeRoom,
) {
    const justAbove = (edge: number) => window - edge + gap;
    const justBelow = (edge: number) =>
        Math.min(foot, window - edge - gap - notices);

    const above = top - gap - bar;
    const below = window - foot - (bottom + gap);
    if (above >= notices || below >= notices)
        return above >= below ? justAbove(top) : foot;

    if (window - (bottom + gap) >= notices) return justBelow(bottom);
    if (top - gap >= notices) return justAbove(top);

    const openerBelow = bottom > controls.bottom;
    if (openerBelow && window - controls.bottom - gap >= notices)
        return justBelow(controls.bottom);
    if (!openerBelow && controls.top - gap >= notices)
        return justAbove(controls.top);
    return openerBelow ? 0 : window - notices;
}
