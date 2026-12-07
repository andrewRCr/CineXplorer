import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { homeWatchlistQuery, libraryKey } from "@/lib/queries";

export function cancelFirstRead(client: QueryClient, queryKey: QueryKey) {
    const read = client.getQueryState(queryKey);
    // Invalidation reuses an in-flight first read when there is no cached page.
    if (read?.fetchStatus === "fetching" && read.data === undefined)
        void client.cancelQueries({ queryKey, exact: true });
}

export function invalidateWatchlistAfterWrite(
    client: QueryClient,
    scope: "home" | "library" = "home",
) {
    const { queryKey } = homeWatchlistQuery();
    cancelFirstRead(client, queryKey);
    return client.invalidateQueries({
        queryKey: scope === "library" ? libraryKey : queryKey,
        exact: scope === "home",
    });
}
