import type { QueryClient } from "@tanstack/react-query";
import { getInitialAuthenticatedValue } from "@/utilities/tokenUtils";
import { featuredFilmIdFrom, featuredFilmQuery } from "./queries";

export function prefetchHomeFilm(
    client: QueryClient,
    { pathname, search }: Pick<Location, "pathname" | "search">,
) {
    if (
        pathname !== "/" ||
        getInitialAuthenticatedValue() ||
        featuredFilmIdFrom(new URLSearchParams(search)) !== undefined
    ) {
        return;
    }
    return client.prefetchQuery(
        featuredFilmQuery(undefined, { cancelOnUnmount: false }),
    );
}
