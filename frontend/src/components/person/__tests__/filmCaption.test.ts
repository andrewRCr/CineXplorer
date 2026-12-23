import { expect, it } from "vitest";
import { filmCaption } from "@/components/person/filmCaption";
import type { PersonRole } from "@/components/person/personRoleNames";

it.each([
    {
        name: "crew roles followed by characters",
        roles: ["actor", "director", "writer"],
        film: {
            roles: ["actor", "director", "writer"],
            characters: ["Iris", "June"],
        },
        caption: "Director, Writer, Iris, June",
    },
    {
        name: "Actor as a missing character when the person has other roles",
        roles: ["actor", "composer"],
        film: { roles: ["actor", "composer"], characters: [] },
        caption: "Composer, Actor",
    },
    {
        name: "no Actor label on a film with only crew credits",
        roles: ["actor", "editor", "cinematographer"],
        film: { roles: ["cinematographer", "editor"], characters: [] },
        caption: "Cinematographer, Editor",
    },
    {
        name: "an empty line when acting is the person's only role and no character is named",
        roles: ["actor"],
        film: { roles: ["actor"], characters: [] },
        caption: "",
    },
    {
        name: "no caption line when the person has only one crew role",
        roles: ["writer"],
        film: { roles: ["writer"], characters: [] },
        caption: null,
    },
] satisfies {
    name: string;
    roles: PersonRole[];
    film: { roles: PersonRole[]; characters: string[] };
    caption: string | null;
}[])("shows $name", ({ roles, film, caption }) => {
    expect(filmCaption(new Set(roles), film)).toBe(caption);
});

it.each([
    { role: "actor", characters: ["Self", "June"], caption: "Self, June" },
    { role: "actor", characters: [], caption: "" },
    { role: "director", characters: ["June"], caption: null },
] satisfies {
    role: PersonRole;
    characters: string[];
    caption: string | null;
}[])(
    "shows $caption under $role for $characters",
    ({ role, characters, caption }) => {
        const film = {
            roles: ["actor", "director"] satisfies PersonRole[],
            characters,
        };
        expect(filmCaption(new Set(film.roles), film, role)).toBe(caption);
    },
);
