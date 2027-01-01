import { formatTotalResults } from "@/hooks/movie/useResultsText";

/** what a list's page shows, as it is drawn: films beside a failed later page are still films */
export interface ShownFilms {
    state: "films" | "loading" | "failed" | "empty";
    total?: number;
    /** the list it speaks of, by its query's hash */
    list: string;
    /**
     * how many of the visitor's retries have ended, on this list with nothing to show. one read as empty still reads as
     * failed all through a retry, so the state alone can't tell
     */
    retries: number;
}

export function countWords(shown?: ShownFilms): string {
    switch (shown?.state) {
        case "films":
            return `${formatTotalResults(shown.total)} ${shown.total === 1 ? "film" : "films"}`;
        case "failed":
            return "Films didn't load";
        case "empty":
            return "No films match";
        default:
            return "";
    }
}

export function showWords(shown?: ShownFilms): string {
    const count = countWords(shown);
    if (!count) return "Show films";
    return shown?.state === "films" ? `Show ${count}` : count;
}
