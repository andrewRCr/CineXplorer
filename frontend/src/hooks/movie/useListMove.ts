import { useCallback } from "react";
import {
    MutationObserver,
    useQuery,
    useQueryClient,
    type QueryClient,
    type MutationFunctionContext,
} from "@tanstack/react-query";
import { toaster } from "@/components/core/chakra/toaster";
import { announce } from "@/lib/announcer";
import {
    homeWatchlistQuery,
    libraryKey,
    orderedMovieListQuery,
} from "@/lib/queries";
import {
    createSaveToastId,
    getChangeCount,
    getSaveSignal,
} from "@/lib/session";
import {
    moveUserMovieData,
    type OrderedMovieList,
} from "@/services/userMovieDataService";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { isRecord } from "@/utilities/typeGuards";
import { movieWriteOptions, type MoveVariables } from "./movieWriteOptions";

const listFilter = (list: OrderedMovieList) => ({
    queryKey: orderedMovieListQuery(list).queryKey,
    exact: true,
});

const hasPendingMove = (client: QueryClient, list: OrderedMovieList) =>
    client.isMutating({
        predicate: ({ state: { variables } }) =>
            isRecord(variables) && variables.kind === list,
    }) > 0;

const subscribedClients = new WeakSet<QueryClient>();

/** Reconcile from the cache so a move can finish between renders or off-page. */
function subscribeToMoves(client: QueryClient) {
    if (subscribedClients.has(client)) return;
    subscribedClients.add(client);
    client.getMutationCache().subscribe((event) => {
        if (
            event.type !== "updated" ||
            (event.action.type !== "success" && event.action.type !== "error")
        )
            return;
        const variables: unknown = event.mutation.state.variables;
        const error: unknown = event.mutation.state.error;
        if (
            !isRecord(variables) ||
            (variables.kind !== "next_up" && variables.kind !== "favorites") ||
            variables.change !== getChangeCount()
        )
            return;

        if (getErrorStatus(error) === 409) {
            // The film's departure can also affect other Library reads.
            void client.invalidateQueries({ queryKey: libraryKey });
            return;
        }
        if (hasPendingMove(client, variables.kind)) return;
        void client.invalidateQueries(listFilter(variables.kind));
        if (variables.kind === "next_up")
            void client.invalidateQueries({
                queryKey: homeWatchlistQuery().queryKey,
                exact: true,
            });
    });
}

/** The row, Arrange and the picker share the same ordered page and Retry. */
export function useOrderedMovieList(list: OrderedMovieList, enabled = true) {
    const client = useQueryClient();
    const {
        data,
        isError,
        isFetched,
        isFetching,
        isLoading,
        isSuccess,
        fetchStatus,
    } = useQuery({
        ...orderedMovieListQuery(list),
        enabled: () => enabled && !hasPendingMove(client, list),
    });

    return {
        data,
        isError,
        isFetched,
        isFetching,
        isLoading,
        isSuccess,
        fetchStatus,
        isCurrent: () => {
            // A save can notify its observer before this observer sees the refetch.
            const latest = client.getQueryState(listFilter(list).queryKey);
            return (
                latest?.fetchStatus === "idle" &&
                latest.data === data &&
                ((isSuccess && !latest.isInvalidated) ||
                    (isError && latest.status === "error"))
            );
        },
        // A direct refetch bypasses the pending-move check.
        retry: () => client.invalidateQueries(listFilter(list)),
    };
}

/** Move a film in one of its lists, through the same queue as its other writes. */
function listMoveOptions(tmdbId: number, onRefused?: () => void) {
    return {
        ...movieWriteOptions(tmdbId),
        mutationFn: ({ kind, position, change }: MoveVariables) =>
            moveUserMovieData(
                tmdbId,
                { list: kind, position },
                {
                    signal: getSaveSignal(change),
                    shouldReportServerError: () => false,
                },
            ).then((response) => response.data),
        onMutate: (
            { kind, position, change }: MoveVariables,
            { client }: MutationFunctionContext,
        ) => {
            if (change !== getChangeCount()) {
                onRefused?.();
                return;
            }
            subscribeToMoves(client);
            const filter = listFilter(kind);
            // Cancellation reverts the read synchronously, before the new order is written.
            void client.cancelQueries(filter);
            const page = client.getQueryData(filter.queryKey);
            const films = page?.results;
            const from =
                films?.findIndex((film) => film.tmdb_id === tmdbId) ?? -1;
            const film = films?.[from];
            if (!page || !films || !film) {
                onRefused?.();
                return;
            }

            const results = [...films];
            const to = Math.min(position, results.length);
            if (from === to - 1) onRefused?.();
            results.splice(from, 1);
            results.splice(to - 1, 0, film);
            client.setQueryData(filter.queryKey, { ...page, results });
            const name = kind === "next_up" ? "Next Up" : "Favorites";
            announce(`${film.title}, ${to} of ${results.length} in ${name}`);
        },
        onError: (error: Error, { change }: MoveVariables) => {
            onRefused?.();
            if (change !== getChangeCount()) return;
            toaster.error({
                id: createSaveToastId(),
                title:
                    getErrorStatus(error) === 409
                        ? "The film has left the list."
                        : "Couldn't confirm the move.",
            });
        },
        onSettled: () => {
            // Cached writes outlive the drag and its DOM nodes.
            onRefused = undefined;
        },
    };
}

/** Submit through the film's write queue without subscribing a list item to mutation state. */
export function useListMove() {
    const client = useQueryClient();
    return useCallback(
        (
            tmdbId: number,
            list: OrderedMovieList,
            position: number,
            onRefused?: () => void,
        ) => {
            const observer = new MutationObserver(
                client,
                listMoveOptions(tmdbId, onRefused),
            );
            void observer
                .mutate({ kind: list, position, change: getChangeCount() })
                .catch(() => {
                    // The mutation's onError reports the failed move.
                })
                .finally(() => observer.reset());
        },
        [client],
    );
}
