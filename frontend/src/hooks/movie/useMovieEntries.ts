import {
    mutationOptions,
    useMutation,
    type QueryClient,
    type UseMutationOptions,
} from "@tanstack/react-query";
import { useRef } from "react";
import { CanceledError, isAxiosError, isCancel } from "axios";
import {
    createMovieEntry,
    editMovieEntry,
    deleteMovieEntry,
    type EntryCreateResponse,
    type EntryEditInput,
    type EntryEditResponse,
    type EntryInput,
    type EntryWriteResponse,
} from "@/services/userMovieDataService";
import { entriesKey, movieDetailQuery, movieEntriesQuery } from "@/lib/queries";
import {
    createSaveToastId,
    getChangeCount,
    getSaveSignal,
} from "@/lib/session";
import { isRenewalFailure } from "@/services/apiClient";
import { toaster } from "@/components/core/chakra/toaster";
import { getErrorMessage, hasErrorStatus } from "@/utilities/axiosErrorUtils";
import { invalidateWatchlistAfterWrite } from "./movieReadInvalidation";
import {
    movieWriteOptions,
    type EntryMutationResponse,
    type EntryVariables,
} from "./movieWriteOptions";

type EntryCreateVariables = Extract<EntryVariables, { operation: "create" }>;
type EntryEditVariables = Extract<EntryVariables, { operation: "edit" }>;
type EntryDeleteVariables = Extract<EntryVariables, { operation: "delete" }>;

function refreshEntryReads(client: QueryClient) {
    void invalidateWatchlistAfterWrite(client, "library");
    void client.invalidateQueries({ queryKey: entriesKey });
}

/** a write with no answer, or a server or gateway error, may still have been applied; a failed renewal wasn't */
export function mayHaveLanded(error: unknown) {
    return (
        isAxiosError(error) &&
        !isCancel(error) &&
        !isRenewalFailure(error) &&
        (!error.response || error.response.status >= 500)
    );
}

/** the server refuses an edit whose review is no longer the one it started from */
export const isReviewConflict = (error: unknown) => hasErrorStatus(error, 409);

/** reread the logs and lists and update each film's page, as when a write's outcome is unknown */
export function refreshFilms(
    client: QueryClient,
    change: number,
    films: number[],
) {
    if (change !== getChangeCount()) return;
    refreshEntryReads(client);
    for (const tmdbId of films)
        // a failed reread of the page's own record would replace the whole page
        void client
            .fetchQuery({ ...movieEntriesQuery(tmdbId), staleTime: 0 })
            .then(({ record }) => {
                if (change !== getChangeCount()) return;
                client.setQueryData(
                    movieDetailQuery(tmdbId).queryKey,
                    (film) => film && { ...film, user_movie_data: record },
                );
            })
            .catch(() => {});
}

export const entryMutationOptions = (
    tmdbId: number,
): UseMutationOptions<EntryMutationResponse, Error, EntryVariables, number> =>
    mutationOptions({
        ...movieWriteOptions(tmdbId),
        mutationFn: (variables: EntryVariables) => {
            const config = {
                signal: getSaveSignal(variables.change),
                // the form says what to do about a new log, which may have been saved
                shouldReportServerError: () =>
                    variables.operation !== "create" &&
                    variables.change === getChangeCount(),
            };
            if (variables.operation === "delete")
                return deleteMovieEntry(tmdbId, variables.entryId, config).then(
                    (response) => response.data,
                );
            if (variables.operation === "edit")
                return editMovieEntry(
                    tmdbId,
                    variables.entryId,
                    variables.data,
                    config,
                ).then((response) => response.data);
            return createMovieEntry(tmdbId, variables.data, config).then(
                (response) => response.data,
            );
        },
        onMutate: (variables) => variables.change,
        onSuccess: (data, variables, _context, { client }) => {
            if (variables.change !== getChangeCount()) return;
            if (variables.operation === "delete") {
                // keep the confirmed removal visible while the invalidated list refreshes
                client.setQueryData(
                    movieEntriesQuery(tmdbId).queryKey,
                    (current) =>
                        current && {
                            ...current,
                            record: data.record,
                            entries: current.entries.filter(
                                (entry) => entry.id !== variables.entryId,
                            ),
                        },
                );
            }
            refreshEntryReads(client);
        },
        onError: (error, variables, _context, { client }) => {
            if (variables.change !== getChangeCount()) return;
            const { operation } = variables;
            // the form says that a new log may have been saved
            if (operation === "create" && mayHaveLanded(error)) return;
            const conflict = operation === "edit" && isReviewConflict(error);
            // the form reports a conflict itself, since what to do next depends on whether it is still open
            if (!conflict)
                toaster.error({
                    id: createSaveToastId(),
                    title: "Couldn't save your changes.",
                    // the server says which of an entry's rules the change would break
                    description: hasErrorStatus(error, 400)
                        ? getErrorMessage(error)
                        : "Try again.",
                });
            // the page may be showing an entry that has since changed or gone
            if (
                operation !== "create" &&
                (conflict ||
                    mayHaveLanded(error) ||
                    hasErrorStatus(error, 400) ||
                    hasErrorStatus(error, 404))
            )
                refreshFilms(client, variables.change, [tmdbId]);
        },
    });

export function useMovieEntries(tmdbId: number) {
    const observerOwner = useRef<number | undefined>(undefined);
    const mutation = useMutation(entryMutationOptions(tmdbId));
    const withTimeZone = <T extends object>(data: T) => ({
        ...data,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    // cache retirement drops paused executions without settling their promises.
    // bind the caller before queueing, and detach its observer when ownership ends.
    function writeEntry(
        variables: EntryCreateVariables,
    ): Promise<EntryCreateResponse>;
    function writeEntry(
        variables: EntryEditVariables,
    ): Promise<EntryEditResponse>;
    function writeEntry(
        variables: EntryDeleteVariables,
    ): Promise<EntryWriteResponse>;
    function writeEntry(
        variables: EntryVariables,
    ): Promise<EntryMutationResponse> {
        return new Promise((resolve, reject) => {
            const signal = getSaveSignal(variables.change);
            const retire = () => {
                signal.removeEventListener("abort", retire);
                if (observerOwner.current === variables.change)
                    mutation.reset();
                reject(new CanceledError("Entry belongs to an earlier user"));
            };
            if (signal.aborted) {
                retire();
                return;
            }
            observerOwner.current = variables.change;
            signal.addEventListener("abort", retire, { once: true });
            // keep both handlers even after retirement so transport rejection is handled
            void mutation.mutateAsync(variables).then(
                (data) => {
                    signal.removeEventListener("abort", retire);
                    resolve(data);
                },
                (error: unknown) => {
                    signal.removeEventListener("abort", retire);
                    reject(
                        error instanceof Error
                            ? error
                            : new Error("Entry write failed"),
                    );
                },
            );
        });
    }
    return {
        isPending: mutation.isPending,
        createEntry: (data: EntryInput) =>
            writeEntry({
                kind: "entry",
                operation: "create",
                data: withTimeZone(data),
                change: getChangeCount(),
            }),
        editEntry: (entryId: number, data: Omit<EntryEditInput, "time_zone">) =>
            writeEntry({
                kind: "entry",
                operation: "edit",
                entryId,
                data: withTimeZone(data),
                change: getChangeCount(),
            }),
        deleteEntry: (entryId: number) =>
            writeEntry({
                kind: "entry",
                operation: "delete",
                entryId,
                change: getChangeCount(),
            }),
    };
}
