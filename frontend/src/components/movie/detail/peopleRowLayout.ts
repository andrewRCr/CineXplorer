const DESKTOP_GAP = 16;
const PHONE_GAP = 8;
const DESKTOP_MIN_WIDTH = 112;
const PHONE_MIN_WIDTH = 92;
const PHONE_PEEK = 1 / 3;

/** the space between two people: wider where the row has arrows than where it swipes */
export function peopleRowGap(desktop: boolean) {
    return desktop ? DESKTOP_GAP : PHONE_GAP;
}

/** fill the row with whole people on desktop and leave a third of the next person in view on phones */
export function peopleRowLayout(width: number, desktop: boolean) {
    const gap = peopleRowGap(desktop);
    const minimum = desktop ? DESKTOP_MIN_WIDTH : PHONE_MIN_WIDTH;
    const available = desktop ? width + gap : width - PHONE_PEEK * minimum;
    const count = Math.max(1, Math.floor(available / (minimum + gap)));
    const cardWidth = desktop
        ? (width - (count - 1) * gap) / count
        : Math.max(minimum, (width - count * gap) / (count + PHONE_PEEK));
    return { count, cardWidth, stride: cardWidth + gap };
}
