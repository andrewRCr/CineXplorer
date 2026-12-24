import type { CastMember, CrewMember } from "@/types/movie";

export interface Person {
    id: number;
    name: string;
    profilePath: string | null;
}

export interface FilmCredits {
    directors: { people: Person[]; more: number };
    writers: { people: Person[]; more: number };
    stars: Person[];
    cast: (Person & { character: string | null })[];
    crew: (Person & { groups: string[] })[];
}

// keep the TMDB jobs aligned with _CREW_ROLES in person_films.py
const crewJobs = {
    Director: ["Director"],
    Writer: ["Writer", "Screenplay"],
    Cinematography: ["Director of Photography"],
    Editing: ["Editor"],
    Music: ["Original Music Composer", "Composer"],
};

function toPerson(credit: CastMember | CrewMember): Person | null {
    const name = credit.name.trim();
    return name
        ? { id: credit.id, name, profilePath: credit.profile_path ?? null }
        : null;
}

function uniquePeople<T extends Person>(people: readonly T[]): T[] {
    const firstCredits = new Map<number, T>();
    for (const person of people) {
        if (!firstCredits.has(person.id)) firstCredits.set(person.id, person);
    }
    return Array.from(firstCredits.values());
}

function summarizePeople(people: Person[]): FilmCredits["directors"] {
    const shown = people.slice(0, 2);
    return { people: shown, more: people.length - shown.length };
}

export function filmCredits(
    cast: readonly CastMember[] | null | undefined,
    crew: readonly CrewMember[] | null | undefined,
): FilmCredits {
    const castPeople = uniquePeople(
        (cast ?? []).flatMap((credit) => {
            const person = toPerson(credit);
            return person
                ? [{ ...person, character: credit.character?.trim() || null }]
                : [];
        }),
    );
    const namedCrew = (crew ?? []).flatMap((credit) => {
        const person = toPerson(credit);
        return person ? [{ person, job: credit.job }] : [];
    });
    const crewGroups = new Map(
        Object.entries(crewJobs).map(([group, jobs]) => {
            const people = namedCrew
                .filter(({ job }) => job != null && jobs.includes(job))
                .map(({ person }) => person);
            return [group, uniquePeople(people)];
        }),
    );
    const crewPeople = new Map<number, FilmCredits["crew"][number]>();
    for (const [group, people] of crewGroups) {
        for (const person of people) {
            const entry = crewPeople.get(person.id);
            if (entry) {
                entry.groups.push(group);
            } else {
                crewPeople.set(person.id, { ...person, groups: [group] });
            }
        }
    }
    return {
        directors: summarizePeople(crewGroups.get("Director") ?? []),
        writers: summarizePeople(crewGroups.get("Writer") ?? []),
        stars: castPeople.slice(0, 3).map(({ id, name, profilePath }) => ({
            id,
            name,
            profilePath,
        })),
        cast: castPeople.slice(0, 20),
        crew: Array.from(crewPeople.values()),
    };
}

export function directorsAndWritersMatch({
    directors,
    writers,
}: FilmCredits): boolean {
    return (
        directors.people.length > 0 &&
        directors.more === 0 &&
        writers.more === 0 &&
        directors.people.length === writers.people.length &&
        directors.people.every(({ id }) =>
            writers.people.some((person) => person.id === id),
        )
    );
}
