import { expect, it } from "vitest";
import { libraryColumnCount } from "@/components/movie/library/libraryGrid";
import { orderedMovieRowLayout } from "@/components/movie/library/orderedMovieRowLayout";

// The page container takes 8px per side on phones, 24px at md and 32px at lg.
it.each([
    [320, 304, 1],
    [332, 316, 2],
    [360, 344, 2],
    [390, 374, 2],
])(
    "fits the grid's full card count and shows part of the next at %ipx",
    (_viewport, width, count) => {
        const layout = orderedMovieRowLayout(width, false);
        expect(layout.count).toBe(count);
        expect(layout.count).toBe(libraryColumnCount(width));
        expect(layout.cardWidth).toBeGreaterThanOrEqual(138);
        const peek = width - count * layout.stride;
        expect(peek).toBeGreaterThan(0);
        expect(peek).toBeLessThan(layout.cardWidth);
    },
);

it.each([
    [768, 720, 3],
    [1024, 960, 4],
    [1280, 1216, 6],
])(
    "fits one fewer whole card than the grid at %ipx",
    (_viewport, width, count) => {
        const layout = orderedMovieRowLayout(width, true);
        expect(layout.count).toBe(count);
        expect(layout.count).toBe(libraryColumnCount(width) - 1);
        expect(layout.cardWidth).toBeGreaterThanOrEqual(138);
        expect((count - 1) * layout.stride + layout.cardWidth).toBeCloseTo(
            width,
        );
    },
);

it("keeps one full-size card in a narrow desktop container", () => {
    expect(orderedMovieRowLayout(120, true)).toMatchObject({
        count: 1,
        cardWidth: 138,
    });
});
