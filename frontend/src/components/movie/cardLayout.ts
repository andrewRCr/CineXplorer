import {
    GAP,
    MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";

/** a row is a short, chosen list that scrolls sideways; a grid is a whole collection, and wraps */
export type CardArrangement = "row" | "grid";

/** the width each arrangement's cards aim for */
const TARGET_WIDTH = { row: 194, grid: 160 } as const satisfies Record<
    CardArrangement,
    number
>;

export interface CardLayout {
    /** whole cards across */
    count: number;
    cardWidth: number;
    /** a card and the gap after it */
    stride: number;
}

function layout(count: number, cardWidth: number): CardLayout {
    return { count, cardWidth, stride: cardWidth + GAP };
}

/**
 * the one rule for a card's width: the count across nearest the arrangement's target, never a card under 138px,
 * the cards filling the space. a narrow row shows part of the next card, so it reads as something to scroll.
 */
export function cardLayout(
    space: number,
    arrangement: CardArrangement,
    { narrow = false }: { narrow?: boolean } = {},
): CardLayout {
    // below 138px of space the one card keeps its width, and the row scrolls
    const available = Math.max(space, MIN_CARD_WIDTH);
    const across = (target: number) =>
        Math.max(
            1,
            Math.min(
                Math.round((available + GAP) / (target + GAP)),
                Math.floor((available + GAP) / (MIN_CARD_WIDTH + GAP)),
            ),
        );

    if (arrangement === "row" && narrow) {
        // as many whole cards as the grid shows and a quarter of one more, fewer where that takes them under 138px
        for (let count = across(TARGET_WIDTH.grid); count >= 1; count--) {
            const cardWidth = (available - count * GAP) / (count + 0.25);
            if (cardWidth >= MIN_CARD_WIDTH) return layout(count, cardWidth);
        }
        // where one card and a quarter of the next don't fit, the one card fills the space alone
        return layout(1, available);
    }

    const count = across(TARGET_WIDTH[arrangement]);
    return layout(count, (available - (count - 1) * GAP) / count);
}
