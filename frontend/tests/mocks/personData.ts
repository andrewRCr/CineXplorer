import type { components } from "@/types/api";

export const person = {
    id: 710,
    name: "Ada Marlow",
    profile_path: "/ada.jpg",
    birthday: "1983-08-04",
    place_of_birth: "Sacramento, California",
    deathday: "2024-03-01",
    biography: "",
    wikipedia: null,
    roles: ["writer", "director", "actor"],
    known_for: [],
    films: [],
} satisfies components["schemas"]["PersonDetailSchema"];
