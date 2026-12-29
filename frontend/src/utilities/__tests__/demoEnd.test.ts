import { afterEach, describe, expect, it, vi } from "vitest";
import { demoEndDay } from "@/utilities/demoEnd";

afterEach(() => vi.unstubAllEnvs());

// Monday the 7th to Wednesday the 9th of January 2030; demos are deleted at 10:30 UTC
const day = (date: number, time: string) =>
    new Date(`2030-01-0${date}T${time}:00Z`);
const tuesday = "2030-01-08T10:30:00Z";
const wednesday = "2030-01-09T10:30:00Z";
const later = "later today";

describe.each([
    // 2:30 am there
    {
        zone: "America/Los_Angeles",
        // started at 2:29 am on Monday, and deleted a day later
        before: [
            [day(7, "10:29"), "Tuesday"],
            [day(8, "07:59"), "Tuesday"],
            [day(8, "08:00"), later],
            [day(8, "10:29"), later],
        ],
        // started at 2:31 am on Monday, so Tuesday's run is too early for it
        after: [
            [day(7, "10:31"), "Wednesday"],
            [day(8, "12:00"), "Wednesday"],
            [day(9, "07:59"), "Wednesday"],
            [day(9, "08:00"), later],
        ],
    },
    // 10:30 am there
    {
        zone: "Europe/London",
        before: [
            [day(7, "10:29"), "Tuesday"],
            [day(7, "23:59"), "Tuesday"],
            [day(8, "00:00"), later],
        ],
        after: [
            [day(7, "10:31"), "Wednesday"],
            [day(8, "12:00"), "Wednesday"],
            [day(9, "00:00"), later],
        ],
    },
    // 12:30 am there, on the day after
    {
        zone: "Pacific/Kiritimati",
        before: [
            [day(7, "10:29"), "Wednesday"],
            [day(8, "09:59"), "Wednesday"],
            [day(8, "10:00"), later],
        ],
        after: [
            [day(7, "10:31"), "Thursday"],
            [day(8, "12:00"), "Thursday"],
            [day(9, "10:00"), later],
        ],
    },
] as const)("the day a demo ends, in $zone", ({ zone, before, after }) => {
    it.each([
        ...before.map(([now, says]) => ({
            start: "before",
            ends: tuesday,
            now,
            says,
        })),
        ...after.map(([now, says]) => ({
            start: "after",
            ends: wednesday,
            now,
            says,
        })),
    ])(
        "is $says at $now for one started just $start the nightly job",
        ({ ends, now, says }) => {
            vi.stubEnv("TZ", zone);
            expect(demoEndDay(ends, now)).toBe(says);
        },
    );
});

it("is still later today once the job has missed a night", () => {
    vi.stubEnv("TZ", "Europe/London");
    expect(demoEndDay(tuesday, day(8, "15:00"))).toBe(later);
    expect(demoEndDay(tuesday, day(9, "09:00"))).toBe(later);
});
