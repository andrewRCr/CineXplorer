import type { PersonDetail } from "@/types/movie";
import { personRoleNames, type PersonRole } from "./personRoleNames";

export const filmCaptionHeight = 20;

type FilmCredit = Pick<PersonDetail["films"][number], "roles" | "characters">;

/** whether the person's cards have a line: with one crew role alone, every line would say the same word */
export function hasFilmCaptions(
    roles: ReadonlySet<PersonRole>,
    role?: PersonRole,
) {
    if (role) return role === "actor";
    return roles.size > 1 || roles.has("actor");
}

/** what the person did on a film: their crew roles, then their characters. null when their cards have no line */
export function filmCaption(
    personRoles: ReadonlySet<PersonRole>,
    film: FilmCredit,
    role?: PersonRole,
): string | null {
    if (!hasFilmCaptions(personRoles, role)) return null;
    if (role === "actor") return film.characters.join(", ");
    const crew = film.roles
        .filter((role) => role !== "actor")
        .map((role) => personRoleNames[role]);
    const characters =
        personRoles.size > 1 &&
        film.roles.includes("actor") &&
        film.characters.length === 0
            ? [personRoleNames.actor]
            : film.characters;
    return [...crew, ...characters].join(", ");
}
