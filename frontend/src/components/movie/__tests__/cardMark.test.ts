import { describe, expect, it } from "vitest";
import { createMockUserMovieData } from "@tests/mocks/movieData";
import { cardMark, LIST_LEAVES_OUT } from "@/components/movie/cardMark";

// every state the database allows: a rated or liked film is watched, and a favorite is liked
const unseen = createMockUserMovieData({
    user_watched: false,
    user_liked: false,
    user_on_watchlist: false,
    user_rating: null,
    user_favorite: false,
    user_next_up: false,
});
const wanted = { ...unseen, user_on_watchlist: true };
const watched = { ...unseen, user_watched: true };
const watchedAgain = { ...watched, user_on_watchlist: true };
const liked = { ...watched, user_liked: true };
const likedAgain = { ...liked, user_on_watchlist: true };
const rated = { ...watched, user_rating: 7 };
const ratedAndLiked = { ...liked, user_rating: 7, user_on_watchlist: true };

describe("the mark a card shows", () => {
    it.each([
        [
            "rated, liked and wanted again",
            ratedAndLiked,
            { kind: "rated", rating: 7 },
        ],
        ["rated", rated, { kind: "rated", rating: 7 }],
        ["liked and wanted again", likedAgain, { kind: "liked" }],
        ["liked", liked, { kind: "liked" }],
        ["watched and wanted again", watchedAgain, { kind: "watched" }],
        ["watched", watched, { kind: "watched" }],
        ["on the watchlist", wanted, { kind: "watchlist" }],
    ] as const)("is the first that is true for a film %s", (_, state, mark) => {
        expect(cardMark(state, [])).toEqual(mark);
    });

    it("is none for a film with no state, or no visitor", () => {
        expect(cardMark(unseen, [])).toBeNull();
        expect(cardMark(null, [])).toBeNull();
        expect(cardMark(undefined, [])).toBeNull();
    });
});

describe("what each list leaves out", () => {
    it("names the marks all of a list's films share", () => {
        expect(LIST_LEAVES_OUT).toEqual({
            nextUp: ["watchlist"],
            watchlist: ["watchlist"],
            homeWatchlist: ["watchlist"],
            library: ["watched"],
            favorites: ["liked", "watched"],
        });
    });

    it.each([
        ["Next Up", LIST_LEAVES_OUT.nextUp],
        ["the Watchlist's grid", LIST_LEAVES_OUT.watchlist],
        ["Home's watchlist row", LIST_LEAVES_OUT.homeWatchlist],
    ])(
        "%s shows no bookmark, and the eye on a film seen and wanted again",
        (_, leftOut) => {
            expect(cardMark(wanted, leftOut)).toBeNull();
            expect(cardMark(watchedAgain, leftOut)).toEqual({
                kind: "watched",
            });
            expect(cardMark(likedAgain, leftOut)).toEqual({ kind: "liked" });
        },
    );

    it("the Library's grid shows no eye, and the bookmark on an unrated, unliked film wanted again", () => {
        const leftOut = LIST_LEAVES_OUT.library;
        expect(cardMark(watched, leftOut)).toBeNull();
        expect(cardMark(watchedAgain, leftOut)).toEqual({ kind: "watchlist" });
        expect(cardMark(liked, leftOut)).toEqual({ kind: "liked" });
        expect(cardMark(rated, leftOut)).toEqual({ kind: "rated", rating: 7 });
    });

    it("Favorites shows no heart or eye, and the bookmark on an unrated favorite wanted again", () => {
        const leftOut = LIST_LEAVES_OUT.favorites;
        const favorite = { ...liked, user_favorite: true };
        expect(cardMark(favorite, leftOut)).toBeNull();
        expect(
            cardMark({ ...favorite, user_on_watchlist: true }, leftOut),
        ).toEqual({
            kind: "watchlist",
        });
        expect(cardMark({ ...favorite, user_rating: 9 }, leftOut)).toEqual({
            kind: "rated",
            rating: 9,
        });
    });

    it("leaves out nothing in a list that names nothing", () => {
        expect(cardMark(wanted, [])).toEqual({ kind: "watchlist" });
        expect(cardMark(watched, [])).toEqual({ kind: "watched" });
    });
});
