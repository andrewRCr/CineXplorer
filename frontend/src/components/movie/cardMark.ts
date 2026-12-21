import type { UserMovieDataSchema } from "@/services/userMovieDataService";

/** a mark a list can leave out, since all its films share it */
export type LeftOutMark = "liked" | "watched" | "watchlist";

/** the one mark a card shows: the first of rated, liked, watched and on the watchlist that is true */
export type CardMark =
    | { kind: "rated"; rating: number }
    | { kind: "liked" }
    | { kind: "watched" }
    | { kind: "watchlist" };

type MarkState = Pick<
    UserMovieDataSchema,
    "user_rating" | "user_liked" | "user_watched" | "user_on_watchlist"
>;

/** the marks each list leaves out; Explore, Search and Home's other rows leave out none */
export const LIST_LEAVES_OUT = {
    nextUp: ["watchlist"],
    watchlist: ["watchlist"],
    homeWatchlist: ["watchlist"],
    library: ["watched"],
    favorites: ["liked", "watched"],
} as const satisfies Record<string, readonly LeftOutMark[]>;

export function cardMark(
    state: MarkState | null | undefined,
    leftOut: readonly LeftOutMark[],
): CardMark | null {
    if (!state) return null;
    if (state.user_rating != null)
        return { kind: "rated", rating: state.user_rating };
    if (state.user_liked && !leftOut.includes("liked"))
        return { kind: "liked" };
    if (state.user_watched && !leftOut.includes("watched"))
        return { kind: "watched" };
    if (state.user_on_watchlist && !leftOut.includes("watchlist"))
        return { kind: "watchlist" };
    return null;
}
