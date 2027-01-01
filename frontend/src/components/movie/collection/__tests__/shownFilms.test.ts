import { describe, expect, it } from "vitest";
import {
    countWords,
    showWords,
    type ShownFilms,
} from "@/components/movie/collection/shownFilms";

describe("words for the films shown", () => {
    const list = "browse";
    const retries = 0;
    const cases: [ShownFilms | undefined, string, string][] = [
        [
            { state: "films", total: 1970, list, retries },
            "1,970 films",
            "Show 1,970 films",
        ],
        [{ state: "films", total: 1, list, retries }, "1 film", "Show 1 film"],
        [
            { state: "films", total: 10000, list, retries },
            "10,000 films",
            "Show 10,000 films",
        ],
        [
            { state: "films", total: 10001, list, retries },
            "10,000+ films",
            "Show 10,000+ films",
        ],
        [
            { state: "failed", list, retries },
            "Films didn't load",
            "Films didn't load",
        ],
        [{ state: "empty", list, retries }, "No films match", "No films match"],
        [{ state: "loading", list, retries }, "", "Show films"],
        [undefined, "", "Show films"],
    ];

    it.each(cases)(
        "uses the count and button words for %j",
        (shown, count, button) => {
            expect.soft(countWords(shown)).toBe(count);
            expect.soft(showWords(shown)).toBe(button);
        },
    );
});
