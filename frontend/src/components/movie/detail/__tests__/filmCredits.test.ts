import { expect, it } from "vitest";
import { filmCredits } from "@/components/movie/detail/filmCredits";
import type { CastMember, CrewMember } from "@/types/movie";

it("omits blank names and trims names and cast characters", () => {
    const credits = filmCredits(
        [
            { id: 1, name: " \t " },
            {
                id: 2,
                name: " Ada ",
                character: " Captain ",
                profile_path: "/ada.jpg",
            },
            { id: 3, name: "Bea", character: "  ", profile_path: null },
            { id: 4, name: "Cal" },
        ],
        [
            { id: 5, name: " ", job: "Director" },
            { id: 6, name: " Dee ", job: "Director", profile_path: "/dee.jpg" },
        ],
    );

    expect.soft(credits.cast).toStrictEqual([
        { id: 2, name: "Ada", character: "Captain", profilePath: "/ada.jpg" },
        { id: 3, name: "Bea", character: null, profilePath: null },
        { id: 4, name: "Cal", character: null, profilePath: null },
    ]);
    expect.soft(credits.crew).toStrictEqual([
        {
            id: 6,
            name: "Dee",
            profilePath: "/dee.jpg",
            groups: ["Director"],
        },
    ]);
});

it("keeps the first cast and group credit for each person by ID", () => {
    const credits = filmCredits(
        [
            { id: 2, name: "Ada", character: "Captain" },
            { id: 1, name: "Ada" },
            { id: 2, name: "Ada Bell", character: "Narrator" },
        ],
        [
            { id: 4, name: "Dee", job: "Director", profile_path: "/dee.jpg" },
            { id: 3, name: "Dee", job: "Director" },
            { id: 4, name: "Dee Chan", job: "Director" },
        ],
    );

    expect.soft(credits.cast).toStrictEqual([
        { id: 2, name: "Ada", character: "Captain", profilePath: null },
        { id: 1, name: "Ada", character: null, profilePath: null },
    ]);
    expect.soft(credits.crew).toStrictEqual([
        { id: 4, name: "Dee", profilePath: "/dee.jpg", groups: ["Director"] },
        { id: 3, name: "Dee", profilePath: null, groups: ["Director"] },
    ]);
});

it.each<{ summary: "directors" | "writers"; job: string }>([
    { summary: "directors", job: "Director" },
    { summary: "writers", job: "Writer" },
])(
    "excludes blank and repeated names from the $summary and their count",
    ({ summary, job }) => {
        const credits = filmCredits(
            [],
            [
                { id: 4, name: " ", job },
                { id: 1, name: " ", job },
                { id: 1, name: "Ada", job },
                { id: 1, name: "Ada Bell", job },
                { id: 2, name: "Bea", job },
                { id: 3, name: "Cal", job },
            ],
        );

        expect(credits[summary]).toStrictEqual({
            people: [
                { id: 1, name: "Ada", profilePath: null },
                { id: 2, name: "Bea", profilePath: null },
            ],
            more: 1,
        });
    },
);

it("groups the supported jobs in display order and omits other jobs", () => {
    const { crew } = filmCredits(
        [],
        [
            { id: 1, name: "Ara", job: "Composer" },
            { id: 2, name: "Ben", job: "Editor" },
            { id: 3, name: "Cia", job: "Screenplay" },
            { id: 4, name: "Dan", job: "Producer" },
            { id: 5, name: "Eve", job: "Director of Photography" },
            { id: 6, name: "Flo", job: "Writer" },
            { id: 7, name: "Gia", job: "Director" },
            { id: 8, name: "Hal", job: "Original Music Composer" },
            { id: 9, name: "Ira" },
            { id: 10, name: "Jan", job: null },
        ],
    );

    expect(crew.map(({ id, groups }) => [id, groups])).toStrictEqual([
        [7, ["Director"]],
        [3, ["Writer"]],
        [6, ["Writer"]],
        [5, ["Cinematography"]],
        [2, ["Editing"]],
        [1, ["Music"]],
        [8, ["Music"]],
    ]);
});

it("joins a person's groups and places them by the first group in display order", () => {
    const credits = filmCredits(
        [],
        [
            { id: 1, name: "Ara", job: "Screenplay" },
            { id: 2, name: "Ben", job: "Director" },
            { id: 3, name: "Cia", job: "Writer" },
            { id: 1, name: "Ara", job: "Director" },
            { id: 1, name: "Ara Bell", job: "Writer" },
        ],
    );

    expect(credits.crew).toStrictEqual([
        { id: 2, name: "Ben", profilePath: null, groups: ["Director"] },
        {
            id: 1,
            name: "Ara",
            profilePath: null,
            groups: ["Director", "Writer"],
        },
        { id: 3, name: "Cia", profilePath: null, groups: ["Writer"] },
    ]);
});

it("limits the summaries and cast row while keeping the whole crew row", () => {
    const cast = Array.from({ length: 22 }, (_, index) => ({
        id: index + 101,
        name: `Cast ${index + 1}`,
    }));
    const crew = Array.from({ length: 24 }, (_, index) => ({
        id: index + 1,
        name: `Crew ${index + 1}`,
        job: index < 4 ? "Director" : index < 9 ? "Screenplay" : "Editor",
    }));
    const credits = filmCredits(cast, crew);

    expect.soft(credits.directors).toStrictEqual({
        people: [
            { id: 1, name: "Crew 1", profilePath: null },
            { id: 2, name: "Crew 2", profilePath: null },
        ],
        more: 2,
    });
    expect.soft(credits.writers).toStrictEqual({
        people: [
            { id: 5, name: "Crew 5", profilePath: null },
            { id: 6, name: "Crew 6", profilePath: null },
        ],
        more: 3,
    });
    expect.soft(credits.stars).toStrictEqual([
        { id: 101, name: "Cast 1", profilePath: null },
        { id: 102, name: "Cast 2", profilePath: null },
        { id: 103, name: "Cast 3", profilePath: null },
    ]);
    expect
        .soft(credits.cast.map(({ id }) => id))
        .toStrictEqual(cast.slice(0, 20).map(({ id }) => id));
    expect
        .soft(credits.crew.map(({ id }) => id))
        .toStrictEqual(crew.map(({ id }) => id));
});

it.each<{
    label: string;
    cast: readonly CastMember[] | null | undefined;
    crew: readonly CrewMember[] | null | undefined;
}>([
    { label: "empty arrays", cast: [], crew: [] },
    { label: "null", cast: null, crew: null },
    { label: "undefined", cast: undefined, crew: undefined },
])("returns empty credits when the lists are $label", ({ cast, crew }) => {
    expect(filmCredits(cast, crew)).toStrictEqual({
        directors: { people: [], more: 0 },
        writers: { people: [], more: 0 },
        stars: [],
        cast: [],
        crew: [],
    });
});

it("fills the star and cast limits after skipping repeated people", () => {
    const first = { id: 1, name: "A" };
    const rest = Array.from("BCDEFGHIJKLMNOPQRST", (name, index) => ({
        id: index + 2,
        name,
    }));
    const credits = filmCredits([first, first, ...rest], []);

    expect
        .soft(credits.stars.map(({ name }) => name))
        .toStrictEqual(["A", "B", "C"]);
    expect.soft(credits.cast.at(19)?.name).toBe("T");
});
