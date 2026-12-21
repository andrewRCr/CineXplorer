import { describe, expect, it } from "vitest";
import { cardLayout } from "@/components/movie/cardLayout";

// the space a page gives its cards: the window less the page's side padding (8px a side, 24px from md, 32px from lg),
// and no wider than the page's 1440px
function space(window: number, scrollbar = 0) {
    const padding = window >= 1024 ? 32 : window >= 768 ? 24 : 8;
    return Math.min(window, 1440) - 2 * padding - scrollbar;
}

describe("a grid's cards", () => {
    it.each([
        [320, 2, 144],
        [360, 2, 164],
        [390, 2, 179],
        [768, 4, 168],
        [1024, 6, 147],
        [1280, 7, 160],
        [1440, 8, 158],
        [1920, 8, 158],
    ])("at a %ipx window are %i of %ipx", (window, count, width) => {
        const layout = cardLayout(space(window), "grid");
        expect(layout.count).toBe(count);
        expect(Math.round(layout.cardWidth)).toBe(width);
    });

    it("are seven of 158px at 1280px beside a 15px scrollbar", () => {
        const layout = cardLayout(space(1280, 15), "grid");
        expect(layout.count).toBe(7);
        expect(Math.round(layout.cardWidth)).toBe(158);
    });

    it("are four of 180px in 768px of space, the nearest count to 160px by the rule", () => {
        expect(cardLayout(768, "grid")).toEqual({
            count: 4,
            cardWidth: 180,
            stride: 196,
        });
    });

    it("fill the space, 16px apart", () => {
        const layout = cardLayout(space(1280), "grid");
        expect(layout.count * layout.cardWidth + (layout.count - 1) * 16).toBe(
            space(1280),
        );
        expect(layout.stride).toBe(layout.cardWidth + 16);
    });
});

describe("a row's cards", () => {
    it.each([
        [768, 4, 168],
        [1024, 5, 179],
        [1280, 6, 189],
        [1440, 7, 183],
    ])("from md, at a %ipx window are %i of %ipx", (window, count, width) => {
        const layout = cardLayout(space(window), "row");
        expect(layout.count).toBe(count);
        expect(Math.round(layout.cardWidth)).toBe(width);
        expect(
            layout.count * layout.cardWidth + (layout.count - 1) * 16,
        ).toBeCloseTo(space(window));
    });

    it("are six of 187px at 1280px beside a 15px scrollbar", () => {
        const layout = cardLayout(space(1280, 15), "row");
        expect(layout.count).toBe(6);
        expect(Math.round(layout.cardWidth)).toBe(187);
    });

    it.each([
        [320, 1, 230],
        [360, 2, 139],
        [390, 2, 152],
    ])(
        "below md, at a %ipx window are %i of %ipx and a quarter of the next",
        (window, count, width) => {
            const layout = cardLayout(space(window), "row", { narrow: true });
            expect(layout.count).toBe(count);
            expect(Math.round(layout.cardWidth)).toBe(width);
            // the whole cards, a gap after each, and a quarter of one more fill the space
            expect(
                layout.count * layout.stride + layout.cardWidth / 4,
            ).toBeCloseTo(space(window));
        },
    );

    it("below md, holds one 240px card and a quarter in 316px, where two and a quarter would be under 138px", () => {
        const layout = cardLayout(316, "row", { narrow: true });
        expect(layout).toEqual({ count: 1, cardWidth: 240, stride: 256 });
    });

    it.each([
        [280, 211.2],
        [300, 227.2],
    ])(
        "below md, holds one card and a quarter in %ipx of space, at %spx",
        (space, width) => {
            const layout = cardLayout(space, "row", { narrow: true });
            expect(layout.count).toBe(1);
            expect(layout.cardWidth).toBeCloseTo(width);
        },
    );

    it.each([false, true])(
        "shows one card alone, filling 138px of space, with no part of a second (narrow: %s)",
        (narrow) => {
            expect(cardLayout(138, "row", { narrow })).toEqual({
                count: 1,
                cardWidth: 138,
                stride: 154,
            });
        },
    );

    it.each([false, true])(
        "keeps one card at 138px in 120px of space, so the row scrolls (narrow: %s)",
        (narrow) => {
            expect(cardLayout(120, "row", { narrow })).toEqual({
                count: 1,
                cardWidth: 138,
                stride: 154,
            });
        },
    );
});

describe("cards in any arrangement", () => {
    it("are one card of 138px in no space at all", () => {
        expect(cardLayout(0, "grid")).toEqual({
            count: 1,
            cardWidth: 138,
            stride: 154,
        });
    });

    it("never fall under 138px", () => {
        for (let width = 100; width <= 1500; width += 7) {
            for (const arrangement of ["row", "grid"] as const)
                for (const narrow of [false, true])
                    expect(
                        cardLayout(width, arrangement, { narrow }).cardWidth,
                    ).toBeGreaterThanOrEqual(138);
        }
    });
});
