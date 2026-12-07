import type { MoviePickerItem } from "@/types/movie";

const SHOWN_DIRECTORS = 2;

/** a suggestion's director credit: the first two directors, then "et al." for any more */
export function directorCredit(directors: string[] = []) {
    const shown = directors.slice(0, SHOWN_DIRECTORS);
    if (directors.length > SHOWN_DIRECTORS) shown.push("et al.");
    return shown.join(", ");
}

/**
 * a suggestion option's accessible name, in the row's words: "Alien (1979), Ridley Scott",
 * or "Alien 1979" when no director is listed
 */
export function movieSuggestionName({
    title,
    year,
    directors,
}: MoviePickerItem) {
    if (!year) return title;
    const credit = directorCredit(directors);
    return credit ? `${title} (${year}), ${credit}` : `${title} ${year}`;
}
