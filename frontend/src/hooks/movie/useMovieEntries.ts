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
    type EntryCreateInput,
    type EntryCreateResponse,
    type EntryInput,
    type EntryWriteResponse,
} from "@/services/userMovieDataService";
import { entriesKey, movieEntriesQuery } from "@/lib/queries";
import {
    createSaveToastId,
    getChangeCount,
    getSaveSignal,
} from "@/lib/session";
import { toaster } from "@/components/core/chakra/toaster";
import { invalidateWatchlistAfterWrite } from "./movieReadInvalidation";
import {
    movieWriteOptions,
    type EntryMutationResponse,
    type EntryVariables,
} from "./movieWriteOptions";

type EntryCreateVariables = Extract<EntryVariables, { operation: "create" }>;

function refreshEntryReads(client: QueryClient) {
    void invalidateWatchlistAfterWrite(client, "library");
    void client.invalidateQueries({ queryKey: entriesKey });
}

export const entryMutationOptions = (
    tmdbId: number,
): UseMutationOptions<EntryMutationResponse, Error, EntryVariables, number> =>
    mutationOptions({
        ...movieWriteOptions(tmdbId),
        mutationFn: (variables: EntryVariables) => {
            const config = {
                signal: getSaveSignal(variables.change),
                shouldReportServerError: () =>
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
        onError: (error, variables, _result, { client }) => {
            if (variables.change !== getChangeCount()) return;
            if (
                variables.operation === "create" &&
                isAxiosError(error) &&
                !error.response &&
                !isCancel(error)
            ) {
                const refresh = () => {
                    if (variables.change === getChangeCount())
                        refreshEntryReads(client);
                };
                const isOpen = variables.onUnconfirmed?.(refresh) ?? false;
                if (!variables.onUnconfirmed) refresh();
                toaster.error({
                    id: createSaveToastId(),
                    title: "Couldn't confirm the save",
                    description: isOpen
                        ? "Check your connection and save again. It won't be logged twice."
                        : "Check the film's log before you log it again.",
                });
                return;
            }
            toaster.error({
                id: createSaveToastId(),
                title: "Failed to save entry",
                description: "Please try again.",
            });
        },
    });

export function useMovieEntries(tmdbId: number) {
    const observerOwner = useRef<number | undefined>(undefined);
    const mutation = useMutation(entryMutationOptions(tmdbId));
    const withTimeZone = <T extends EntryInput>(data: T) => ({
        ...data,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    // cache retirement drops paused executions without settling their promises.
    // bind the caller before queueing, and detach its observer when ownership ends.
    function writeEntry(
        variables: EntryCreateVariables,
    ): Promise<EntryCreateResponse>;
    function writeEntry(
        variables: Exclude<EntryVariables, { operation: "create" }>,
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
        createEntry: (
            data: Omit<EntryCreateInput, "time_zone">,
            onUnconfirmed?: EntryCreateVariables["onUnconfirmed"],
        ) =>
            writeEntry({
                kind: "entry",
                operation: "create",
                data: withTimeZone(data),
                onUnconfirmed,
                change: getChangeCount(),
            }),
        editEntry: (entryId: number, data: EntryInput) =>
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
