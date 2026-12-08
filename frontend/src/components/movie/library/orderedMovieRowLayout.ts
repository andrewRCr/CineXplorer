import {
    GAP,
    MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";
import { libraryColumnCount } from "./libraryGrid";

export function orderedMovieRowLayout(width: number, desktop: boolean) {
    const columns = libraryColumnCount(width);
    const count = desktop ? Math.max(1, columns - 1) : columns;
    // Reserve room for a quarter of the next card on phones where it fits.
    const cardWidth = Math.max(
        MIN_CARD_WIDTH,
        desktop
            ? (width - (count - 1) * GAP) / count
            : (width - count * GAP) / (count + 0.25),
    );
    return { count, cardWidth, stride: cardWidth + GAP };
}
