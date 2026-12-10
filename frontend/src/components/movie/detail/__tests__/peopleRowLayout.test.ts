import { expect, it } from "vitest";
import { peopleRowLayout } from "@/components/movie/detail/peopleRowLayout";

it.each([112, 239, 240, 752, 1200, 1536])(
    "fills %ipx with whole desktop cards at least 112px wide",
    (width) => {
        const { count, cardWidth, stride } = peopleRowLayout(width, true);
        expect(count).toBe(Math.floor((width + 16) / 128));
        expect(cardWidth).toBeGreaterThanOrEqual(112);
        expect(count * cardWidth + (count - 1) * 16).toBe(width);
        expect(stride).toBe(cardWidth + 16);
    },
);

it.each([145, 254, 358, 480, 735])(
    "fills %ipx with phone cards at least 92px wide and a partial next card",
    (width) => {
        const { count, cardWidth, stride } = peopleRowLayout(width, false);
        expect(cardWidth).toBeGreaterThanOrEqual(92);
        expect(count * stride).toBeLessThan(width);
        expect((count + 1) * stride).toBeGreaterThan(width);
        expect(width - count * stride).toBeCloseTo(0.4 * cardWidth);
        expect((width - (count + 1) * 16) / (count + 1.4)).toBeLessThan(92);
    },
);

it("keeps one minimum-width phone card when a 40% peek cannot fit", () => {
    expect(peopleRowLayout(112, false)).toEqual({
        count: 1,
        cardWidth: 92,
        stride: 108,
    });
});
