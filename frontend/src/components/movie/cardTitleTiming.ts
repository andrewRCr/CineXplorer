import { useSyncExternalStore } from "react";

// the cards share one timing for their titles: the first waits, so a pointer crossing a page shows nothing; once a
// title or a card control's name has shown, titles open at once until the pointer has been off every card for a second

const FIRST_WAIT_MS = 1500;
const COOL_DOWN_MS = 1000;

let warm = false;
let coolDown: ReturnType<typeof setTimeout> | undefined;
// every card, and every open title, the pointer is on
const zones = new Set<object>();
const listeners = new Set<() => void>();

function setWarm(next: boolean) {
    if (warm === next) return;
    warm = next;
    for (const listener of listeners) listener();
}

function startCoolDown() {
    clearTimeout(coolDown);
    coolDown = setTimeout(() => {
        coolDown = undefined;
        setWarm(false);
    }, COOL_DOWN_MS);
}

/** the pointer entered a card, or a card's title */
export function enterCardZone(zone: object) {
    zones.add(zone);
    clearTimeout(coolDown);
    coolDown = undefined;
}

/** the pointer left a card or a card's title, or one was removed with the pointer on it */
export function leaveCardZone(zone: object) {
    if (!zones.delete(zone)) return;
    if (zones.size === 0 && warm) startCoolDown();
}

/** a card's title, or the name of one of its controls, has shown */
export function noteCardTooltipShown() {
    setWarm(true);
    if (zones.size === 0) startCoolDown();
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

const openDelay = (isWarm: boolean) => (isWarm ? 0 : FIRST_WAIT_MS);

/** how long a title waits for the pointer before it opens */
export function useCardTitleOpenDelay() {
    return openDelay(useSyncExternalStore(subscribe, () => warm));
}

/** the same wait, read outside a render */
export function cardTitleOpenDelay() {
    return openDelay(warm);
}
