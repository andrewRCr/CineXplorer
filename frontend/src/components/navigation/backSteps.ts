import { isRecord } from "@/utilities/typeGuards";

const stepPlaces = {
    "known-for": true,
    films: true,
    biography: true,
    directors: true,
    writers: true,
    stars: true,
    cast: true,
    crew: true,
};

export type StepPlace = keyof typeof stepPlaces;

export interface StepLink {
    place: StepPlace;
    id: number;
}

/** a link to return to, and how far its top was from the top of the window */
export interface Landing {
    link: StepLink;
    top: number;
}

/** a page the visitor came through, and the link that led on from it */
export interface BackStep extends Landing {
    address: string;
    name: string;
}

/** what the navigation state holds on a film's or a person's page, with the steps oldest first */
export interface BackState {
    steps: BackStep[];
    landing?: Landing;
}

function isStepLink(value: unknown): value is StepLink {
    return (
        isRecord(value) &&
        typeof value.place === "string" &&
        Object.hasOwn(stepPlaces, value.place) &&
        typeof value.id === "number" &&
        Number.isSafeInteger(value.id) &&
        value.id > 0
    );
}

function isLanding(value: unknown): value is Landing {
    return (
        isRecord(value) &&
        isStepLink(value.link) &&
        typeof value.top === "number" &&
        Number.isFinite(value.top)
    );
}

function isBackStep(value: unknown): value is BackStep {
    return (
        isRecord(value) &&
        typeof value.address === "string" &&
        /^\/(?![/\\])/.test(value.address) &&
        typeof value.name === "string" &&
        value.name.length > 0 &&
        isLanding(value)
    );
}

function isBackState(state: unknown): state is BackState {
    if (
        !isRecord(state) ||
        !Array.isArray(state.steps) ||
        (state.landing !== undefined && !isLanding(state.landing))
    )
        return false;
    for (const step of state.steps) {
        if (!isBackStep(step)) return false;
    }
    return true;
}

/** the steps in a navigation state, or none where any part of it can't be read */
export function readBackState(state: unknown): BackState {
    if (!isBackState(state)) return { steps: [] };
    const { steps, landing } = state;
    return landing === undefined ? { steps } : { steps, landing };
}
