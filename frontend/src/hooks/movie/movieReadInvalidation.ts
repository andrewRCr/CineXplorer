import type { QueryClient } from "@tanstack/react-query";
import { homeWatchlistQuery, libraryKey } from "@/lib/queries";

export function invalidateWatchlistAfterWrite(
    client: QueryClient,
    scope: "home" | "library" = "home",
) {
    const filter = {
        queryKey:
            scope === "library" ? libraryKey : homeWatchlistQuery().queryKey,
        exact: scope === "home",
    };
    const fetching = client.getQueryCache().findAll({
        ...filter,
        fetchStatus: "fetching",
    });
    // Invalidation reuses an in-flight first read when there is no cached page.
    for (const { queryKey, state } of fetching) {
        if (state.data === undefined)
            void client.cancelQueries({ queryKey, exact: true });
    }
    return client.invalidateQueries(filter);
}
