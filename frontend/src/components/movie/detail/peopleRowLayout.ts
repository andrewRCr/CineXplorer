const DESKTOP_GAP = 16;
const PHONE_GAP = 8;
// each least width holds the first half of "Cinematography" at every text size
const DESKTOP_MIN = { pixels: 112, rem: 7 };
const PHONE_MIN = { pixels: 92, rem: 5.75 };
const PHONE_PEEK = 1 / 3;

/** the space between two people: wider where the row has arrows than where it swipes */
export function peopleRowGap(desktop: boolean) {
    return desktop ? DESKTOP_GAP : PHONE_GAP;
}

/**
 * fill the row with whole people on desktop and leave a third of the next person in view on phones. `textSize` is the
 * page's root font size in pixels
 */
export function peopleRowLayout(
    width: number,
    desktop: boolean,
    textSize: number,
) {
    const gap = peopleRowGap(desktop);
    const { pixels, rem } = desktop ? DESKTOP_MIN : PHONE_MIN;
    const minimum = Math.max(pixels, rem * textSize);
    const available = desktop ? width + gap : width - PHONE_PEEK * minimum;
    const count = Math.max(1, Math.floor(available / (minimum + gap)));
    const cardWidth = desktop
        ? (width - (count - 1) * gap) / count
        : Math.max(minimum, (width - count * gap) / (count + PHONE_PEEK));
    return { count, cardWidth, stride: cardWidth + gap };
}
