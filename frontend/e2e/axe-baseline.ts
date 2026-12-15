export interface BaselineEntry {
    route:
        | "/"
        | "/login"
        | "/register"
        | "/browse"
        | "/browse/"
        | "/browse/upcoming"
        | "/movie/:id"
        | "/search"
        | "/watchlist"
        | "/library"
        | "/history";
    rule: string;
    reason: string;
}

export const axeBaseline: BaselineEntry[] = (
    ["/browse", "/browse/", "/browse/upcoming"] as const
).map((route) => ({
    route,
    rule: "aria-hidden-focus",
    reason: "The collapsed browse sub-navigation drawer retains focusable controls while aria-hidden.",
}));

export function baselineKey(
    entry: Pick<BaselineEntry, "route" | "rule">,
): string {
    return `${entry.route} ${entry.rule}`;
}
