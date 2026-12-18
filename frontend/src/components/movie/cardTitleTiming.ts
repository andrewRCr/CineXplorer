// the cards share one timing for their titles: the first waits, so a pointer crossing a page shows nothing; once a
// title or a card control's name has shown, titles open at once until the pointer has been off every card for a second

const FIRST_WAIT_MS = 1500;
const COOL_DOWN_MS = 1000;

let warm = false;
let coolDown: ReturnType<typeof setTimeout> | undefined;
// every card, and every open title, the pointer is on
const zones = new Set<object>();
// each card's wait for its title to open
const waits = new Set<{ current: ReturnType<typeof setTimeout> | undefined }>();

function startCoolDown() {
    clearTimeout(coolDown);
    coolDown = setTimeout(() => {
        coolDown = undefined;
        warm = false;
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

/** a card's wait for its title, which ends when another title or a control's name shows; returns its removal */
export function trackCardTitleWait(wait: {
    current: ReturnType<typeof setTimeout> | undefined;
}) {
    waits.add(wait);
    return () => {
        waits.delete(wait);
    };
}

/**
 * a card's title, or the name of one of its controls, has shown: a wait running on another poster ends, so the
 * pointer resting there opens that title by moving again
 */
export function noteCardTooltipShown() {
    warm = true;
    for (const wait of waits) {
        clearTimeout(wait.current);
        wait.current = undefined;
    }
    if (zones.size === 0) startCoolDown();
}

/** how long a title waits for the pointer before it opens */
export function cardTitleOpenDelay() {
    return warm ? 0 : FIRST_WAIT_MS;
}
