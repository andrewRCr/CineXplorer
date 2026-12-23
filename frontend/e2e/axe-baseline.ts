export interface BaselineEntry {
    route:
        | "/"
        | "/login"
        | "/register"
        | "/browse"
        | "/browse/"
        | "/browse/upcoming"
        | "/movie/:id"
        | "/person/:id"
        | "/search"
        | "/watchlist"
        | "/library"
        | "/history";
    rule: string;
    reason: string;
}

export const axeBaseline: BaselineEntry[] = [];

export function baselineKey(
    entry: Pick<BaselineEntry, "route" | "rule">,
): string {
    return `${entry.route} ${entry.rule}`;
}
