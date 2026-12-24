import type { PersonDetail } from "@/types/movie";

type PersonFilm = PersonDetail["films"][number];

export type BiographyPart =
    | { readonly type: "text"; readonly text: string }
    | {
          readonly type: "film";
          readonly text: string;
          readonly film: PersonFilm;
      };

const cachedParts = new WeakMap<
    readonly PersonFilm[],
    { text: string; parts: readonly BiographyPart[] }
>();

/** the text split where it names one of the films with its year: the first mention of each, and none that two films fit */
export function biographyLinks(
    text: string,
    films: readonly PersonFilm[],
): readonly BiographyPart[] {
    const cached = cachedParts.get(films);
    if (cached?.text === text) return cached.parts;

    const parts = splitBiography(text, films);
    cachedParts.set(films, { text, parts });
    return parts;
}

function splitBiography(
    text: string,
    films: readonly PersonFilm[],
): BiographyPart[] {
    const filmsByTitle = new Map<
        string,
        { year: number; film: PersonFilm }[]
    >();
    for (const film of films) {
        if (!film.title) continue;
        const candidate = {
            year: Number(film.release_date?.slice(0, 4)),
            film,
        };
        const existing = filmsByTitle.get(film.title);
        if (existing) existing.push(candidate);
        else filmsByTitle.set(film.title, [candidate]);
    }
    if (!filmsByTitle.size) return [{ type: "text", text }];

    const titles = [...filmsByTitle.keys()]
        .sort((a, b) => b.length - a.length)
        .map((title) => title.replace(/[.*+?$^{}()|[\]\\]/g, "\\$&"))
        .join("|");
    // the year suffix supplies the trailing boundary, even when the title ends in punctuation
    const mentions = new RegExp(
        String.raw`(?<![\p{L}\p{N}\p{M}])(${titles})\s*\((\d{4})\)`,
        "gu",
    );

    const parts: BiographyPart[] = [];
    const linked = new Set<number>();
    let offset = 0;

    for (const match of text.matchAll(mentions)) {
        const [, title, date] = match;
        if (!title) continue;
        const year = Number(date);
        const filmsWithTitle = filmsByTitle.get(title);
        if (!filmsWithTitle) continue;

        const exact = filmsWithTitle.filter(
            (candidate) => candidate.year === year,
        );
        const candidates = exact.length
            ? exact
            : filmsWithTitle.filter(
                  (candidate) => Math.abs(candidate.year - year) === 1,
              );
        const [candidate] = candidates;
        if (
            !candidate ||
            candidates.length > 1 ||
            linked.has(candidate.film.tmdb_id)
        )
            continue;

        if (offset < match.index) {
            parts.push({ type: "text", text: text.slice(offset, match.index) });
        }
        parts.push({ type: "film", text: title, film: candidate.film });
        linked.add(candidate.film.tmdb_id);
        offset = match.index + title.length;
    }

    if (offset < text.length || parts.length === 0) {
        parts.push({ type: "text", text: text.slice(offset) });
    }
    return parts;
}
