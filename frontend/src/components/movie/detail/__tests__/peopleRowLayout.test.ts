import { expect, it } from "vitest";
import {
    peopleRowGap,
    peopleRowLayout,
} from "@/components/movie/detail/peopleRowLayout";

it.each([112, 239, 240, 752, 1200, 1536])(
    "fills %ipx with whole desktop cards at least 112px wide",
    (width) => {
        const { count, cardWidth, stride } = peopleRowLayout(width, true, 16);
        expect(peopleRowGap(true)).toBe(16);
        expect(count).toBe(Math.floor((width + 16) / 128));
        expect(cardWidth).toBeGreaterThanOrEqual(112);
        expect(count * cardWidth + (count - 1) * 16).toBe(width);
        expect(stride).toBe(cardWidth + 16);
    },
);

it.each([145, 254, 336, 351, 366, 406, 480, 735])(
    "fills %ipx with phone cards at least 92px wide, 8px apart, and a third of the next",
    (width) => {
        const { count, cardWidth, stride } = peopleRowLayout(width, false, 16);
        expect(peopleRowGap(false)).toBe(8);
        expect(stride).toBe(cardWidth + 8);
        expect(cardWidth).toBeGreaterThanOrEqual(92);
        expect(width - count * stride).toBeCloseTo(cardWidth / 3);
        // one more whole card would be narrower than the least a person takes
        expect((width - (count + 1) * 8) / (count + 1 + 1 / 3)).toBeLessThan(
            92,
        );
    },
);

// the row's own padding and the page's leave a phone's row 24px less than its window
it.each([
    [360, 336],
    [390, 366],
    [430, 406],
])(
    "shows three people and part of a fourth in a %ipx phone's row",
    (_window, width) => {
        const { count, cardWidth } = peopleRowLayout(width, false, 16);
        expect(count).toBe(3);
        expect(cardWidth).toBeGreaterThanOrEqual(92);
    },
);

it("keeps one minimum-width phone card when a third of the next cannot fit", () => {
    expect(peopleRowLayout(112, false, 16)).toEqual({
        count: 1,
        cardWidth: 92,
        stride: 100,
    });
});

it.each([
    { desktop: false, width: 366, size: 12, least: 92 },
    { desktop: false, width: 366, size: 16, least: 92 },
    { desktop: false, width: 366, size: 20, least: 115 },
    { desktop: false, width: 366, size: 24, least: 138 },
    { desktop: true, width: 1200, size: 12, least: 112 },
    { desktop: true, width: 1200, size: 16, least: 112 },
    { desktop: true, width: 1200, size: 20, least: 140 },
    { desktop: true, width: 1200, size: 24, least: 168 },
])(
    "widens a person with $size px text to at least $least px (desktop: $desktop)",
    ({ desktop, width, size, least }) => {
        const { count, cardWidth } = peopleRowLayout(width, desktop, size);
        expect(cardWidth).toBeGreaterThanOrEqual(least);
        const gap = peopleRowGap(desktop);
        const oneMore = desktop
            ? (width - count * gap) / (count + 1)
            : (width - (count + 1) * gap) / (count + 1 + 1 / 3);
        expect(oneMore).toBeLessThan(least);
    },
);
