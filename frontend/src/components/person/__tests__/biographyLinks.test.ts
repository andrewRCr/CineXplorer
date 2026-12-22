import { expect, it } from "vitest";
import { biographyLinks } from "@/components/person/biographyLinks";
import type { PersonDetail } from "@/types/movie";

type PersonFilm = PersonDetail["films"][number];

function film(tmdb_id: number, title: string, year: number): PersonFilm {
    return {
        tmdb_id,
        title,
        release_date: `${year}-03-16`,
        roles: ["actor"],
        characters: ["Mapmaker"],
        released: true,
    };
}

const echoes = film(1, "Island Echoes", 2019);
const earlier = film(2, echoes.title, 2018);
const later = film(3, echoes.title, 2020);

it("links the title with its parenthesized release year and keeps the surrounding text", () => {
    const text = "Her debut was Island Echoes (2019).\nThen she wrote a play.";
    expect(biographyLinks(text, [echoes])).toEqual([
        { type: "text", text: "Her debut was " },
        { type: "film", text: echoes.title, film: echoes },
        { type: "text", text: " (2019).\nThen she wrote a play." },
    ]);
});

it.each([earlier, later])(
    "links the film dated $release_date when it is one year from the mention",
    (nearby) => {
        expect(biographyLinks("Island Echoes (2019)", [nearby])).toEqual([
            { type: "film", text: nearby.title, film: nearby },
            { type: "text", text: " (2019)" },
        ]);
    },
);

it("chooses the exact year even when two films are one year away", () => {
    expect(
        biographyLinks("Island Echoes (2019)", [earlier, later, echoes]),
    ).toEqual([
        { type: "film", text: echoes.title, film: echoes },
        { type: "text", text: " (2019)" },
    ]);
});

it.each([
    ["two films are one year away", [earlier, later]],
    [
        "two films have the exact year",
        [echoes, film(4, echoes.title, 2019), earlier],
    ],
])("keeps the title as text when %s", (_, films) => {
    const text = "Island Echoes (2019)";
    expect(biographyLinks(text, films)).toEqual([{ type: "text", text }]);
});

it("chooses a longer title that contains a shorter title", () => {
    const shorter = film(4, "Echoes", 2019);
    expect(biographyLinks("Island Echoes (2019)", [shorter, echoes])).toEqual([
        { type: "film", text: echoes.title, film: echoes },
        { type: "text", text: " (2019)" },
    ]);
});

it("chooses a longer title that starts with a shorter title and its year", () => {
    const longer = film(4, "Island Echoes (2019): The Return", 2020);
    expect(
        biographyLinks("Island Echoes (2019): The Return (2020)", [
            echoes,
            longer,
        ]),
    ).toEqual([
        { type: "film", text: longer.title, film: longer },
        { type: "text", text: " (2020)" },
    ]);
});

it.each([
    "Her series was called Islands Island Echoes, a play.",
    "She wrote SuperIsland Echoes (2019).",
    "She wrote éIsland Echoes (2019).",
    "She wrote Island Echoesé (2019).",
    "She wrote Island Echoes (2017).",
    "She wrote island echoes (2019).",
    "She wrote Island Echoes, 2019.",
    "She wrote Untold Tides (2019).",
])("keeps an ineligible mention as text in %s", (text) => {
    expect(biographyLinks(text, [echoes])).toEqual([{ type: "text", text }]);
});

it.each(["(700) Nights of Rain", "Rain + Shine?", "Échos d'été"])(
    "matches the whole literal title %s",
    (title) => {
        const named = film(4, title, 2019);
        expect(biographyLinks(`She wrote “${title} (2019).”`, [named])).toEqual(
            [
                { type: "text", text: "She wrote “" },
                { type: "film", text: title, film: named },
                { type: "text", text: " (2019).”" },
            ],
        );
    },
);

it("links only the first dated mention of each film", () => {
    expect(
        biographyLinks(
            "Island Echoes came first. Island Echoes (2019) led to Island Echoes (2020) and Island Echoes (2018).",
            [echoes, later],
        ),
    ).toEqual([
        { type: "text", text: "Island Echoes came first. " },
        { type: "film", text: echoes.title, film: echoes },
        { type: "text", text: " (2019) led to " },
        { type: "film", text: later.title, film: later },
        { type: "text", text: " (2020) and Island Echoes (2018)." },
    ]);
});

it("finds a dated title among 600 films", () => {
    const films = Array.from({ length: 599 }, (_, index) =>
        film(index + 10, `The Tides of Island ${index + 10}`, 2019),
    );
    expect(
        biographyLinks("She wrote Island Echoes (2019).", [...films, echoes]),
    ).toEqual([
        { type: "text", text: "She wrote " },
        { type: "film", text: echoes.title, film: echoes },
        { type: "text", text: " (2019)." },
    ]);
});

it("reuses the parts while the biography and films are the same", () => {
    const films = [echoes];
    const text = "Island Echoes (2019)";
    const parts = biographyLinks(text, films);

    expect(biographyLinks(text, films)).toBe(parts);
    expect(biographyLinks("Island Echoes (2018)", films)).not.toBe(parts);
    expect(biographyLinks(text, [earlier])).not.toBe(parts);
});
