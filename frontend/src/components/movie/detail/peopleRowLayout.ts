export const PEOPLE_GAP = 16;
const DESKTOP_MIN_WIDTH = 112;
const PHONE_MIN_WIDTH = 92;
const PHONE_PEEK = 0.4;

/** fill the row with whole people on desktop and leave a peek of the next person on phones */
export function peopleRowLayout(width: number, desktop: boolean) {
    const minimum = desktop ? DESKTOP_MIN_WIDTH : PHONE_MIN_WIDTH;
    const available = desktop
        ? width + PEOPLE_GAP
        : width - PHONE_PEEK * minimum;
    const count = Math.max(1, Math.floor(available / (minimum + PEOPLE_GAP)));
    const cardWidth = desktop
        ? (width - (count - 1) * PEOPLE_GAP) / count
        : Math.max(
              minimum,
              (width - count * PEOPLE_GAP) / (count + PHONE_PEEK),
          );
    return { count, cardWidth, stride: cardWidth + PEOPLE_GAP };
}
