import { expect, it } from "vitest";
import {
    readBackState,
    type BackStep,
} from "@/components/navigation/backSteps";

const film: BackStep = {
    address: "/movie/41?from=browse&genres=28",
    name: "Low Tide",
    link: { place: "cast", id: 71 },
    top: -3.25,
};
const person: BackStep = {
    address: "/person/71?from=browse&genres=28&role=actor",
    name: "Ada Marlow",
    link: { place: "films", id: 42 },
    top: 250,
};

it("reads the steps oldest first and keeps the optional landing", () => {
    const steps = [film, person];
    const landing = { link: { place: "directors", id: 72 }, top: 90.5 };
    expect(readBackState({ steps })).toEqual({ steps });
    expect(readBackState({ steps, landing })).toEqual({ steps, landing });
    expect(readBackState({ steps: [], landing })).toEqual({
        steps: [],
        landing,
    });
});

it.each([
    ["absent state", null],
    ["scroll restoration", { restoreScroll: true }],
    ["route normalization", { normalizedFrom: "previous" }],
    ["a string", "back"],
    ["a damaged address", { steps: [film, { ...person, address: 71 }] }],
    ["a damaged name", { steps: [{ ...film, name: null }, person] }],
    [
        "a damaged place",
        {
            steps: [
                film,
                { ...person, link: { ...person.link, place: "grid" } },
            ],
        },
    ],
    [
        "a damaged ID",
        { steps: [{ ...film, link: { ...film.link, id: "71" } }, person] },
    ],
    ["a damaged top", { steps: [film, { ...person, top: Infinity }] }],
    [
        "a damaged landing",
        { steps: [film], landing: { link: film.link, top: "90" } },
    ],
])("discards the entire state for %s", (_label, state) => {
    expect(readBackState(state)).toEqual({ steps: [] });
});
