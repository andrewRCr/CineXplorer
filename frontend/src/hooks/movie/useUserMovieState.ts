import { useContext } from "react";
import {
    mutationOptions,
    MutationObserver,
    useMutation,
    useMutationState,
    type MutationState,
    type QueryClient,
    type UseMutationOptions,
} from "@tanstack/react-query";
import {
    saveUserMovieData,
    type UserMovieDataPatchSchema,
    type UserMovieDataSaveResponse,
    type UserMovieDataSchema,
    type UserMovieState,
} from "@/services/userMovieDataService";
import {
    createSaveToastId,
    getChangeCount,
    getSaveSignal,
} from "@/lib/session";
import { toaster } from "@/components/core/chakra/toaster";
import { isWatchedLocked } from "@/components/movie/watchedLock";
import { getErrorMessage, getErrorStatus } from "@/utilities/axiosErrorUtils";
import { invalidateWatchlistAfterWrite } from "./movieReadInvalidation";
import {
    buttonNoticeDuration,
    fullListNotices,
    fullNextUpFeedback,
    reversalFeedback,
    saveFeedback,
    undoFeedback,
    undoName,
} from "./saveFeedback";
import { SaveOrigin } from "./saveOrigin";

import {
    movieWriteKey,
    movieWriteOptions,
    movieWritesKey,
    type SaveVariables,
    type MovieWriteVariables,
    type MovieWriteResponse,
} from "./movieWriteOptions";

type MoviePressField =
    | "user_liked"
    | "user_watched"
    | "user_rating"
    | "user_on_watchlist"
    | "user_favorite";

export type MoviePress = <Field extends MoviePressField>(
    field: Field,
    value: UserMovieState[Field],
) => void;

const noticeIdFor = ({ noticeId }: SaveVariables) =>
    noticeId ?? createSaveToastId();

export const saveMutationOptions = (
    tmdbId: number,
): UseMutationOptions<
    UserMovieDataSaveResponse,
    Error,
    SaveVariables,
    number
> =>
    mutationOptions({
        ...movieWriteOptions(tmdbId),
        mutationFn: ({ changes, change, press, undo }: SaveVariables) => {
            return saveUserMovieData(
                tmdbId,
                {
                    ...changes,
                    ...(press ? { press } : {}),
                    ...(undo ? { undo: true } : {}),
                    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                },
                {
                    signal: getSaveSignal(change),
                    shouldReportServerError: () => change === getChangeCount(),
                },
            ).then((response) => response.data);
        },
        onMutate: ({ change }) => change,
        onSuccess: (record, variables, change, { client }) => {
            if (change !== getChangeCount()) return;
            void invalidateWatchlistAfterWrite(client, "library");
            if (variables.silent) return;
            if (variables.undo) {
                const feedback = undoFeedback(record);
                if (feedback)
                    toaster.success({
                        id: noticeIdFor(variables),
                        ...feedback,
                    });
                return;
            }
            const isNextUpFull =
                !record.reversed && record.full_lists.includes("next_up");
            if (isNextUpFull && record.before.user_on_watchlist) {
                toaster.error({
                    id: noticeIdFor(variables),
                    ...fullListNotices.next_up,
                });
                return;
            }
            const feedback = record.reversed
                ? reversalFeedback(record, variables.changes)
                : isNextUpFull
                  ? fullNextUpFeedback(record)
                  : saveFeedback(record.before, record, variables.changes);
            const { shouldToast, title, description } = feedback;
            if (!shouldToast) return;
            const changes =
                "undo" in feedback ? feedback.undo : feedback.discard;
            toaster.success({
                id: noticeIdFor(variables),
                title,
                description,
                duration: changes ? buttonNoticeDuration : undefined,
                action: changes
                    ? {
                          label: record.reversed ? "Don't restore" : "Undo",
                          name: record.reversed
                              ? undefined
                              : undoName(variables.title),
                          onClick: () => {
                              if (change !== getChangeCount()) return;
                              const observer = new MutationObserver(
                                  client,
                                  saveMutationOptions(tmdbId),
                              );
                              void observer
                                  .mutate({
                                      changes,
                                      kind: "save",
                                      ...(record.reversed
                                          ? { silent: true }
                                          : { undo: true }),
                                      origin: variables.origin,
                                      change,
                                  })
                                  .catch(() => {});
                          },
                      }
                    : undefined,
            });
        },
        onError: (error, variables, change, { client }) => {
            if (change !== getChangeCount()) return;
            const title =
                "user_on_watchlist" in variables.changes
                    ? "Couldn't update your watchlist."
                    : "Couldn't save your changes.";
            const conflict = getErrorStatus(error) === 409;
            const message = getErrorMessage(error);
            // a film with logged viewings stays watched; retrying can't change that
            const refusedUnmark =
                conflict && variables.changes.user_watched === false;
            if (variables.undo && !refusedUnmark) {
                toaster.error({
                    id: noticeIdFor(variables),
                    title,
                    duration: Infinity,
                    closable: true,
                    action: {
                        label: "Try again",
                        onClick: () => {
                            if (change !== getChangeCount()) return;
                            const observer = new MutationObserver(
                                client,
                                saveMutationOptions(tmdbId),
                            );
                            void observer.mutate(variables).catch(() => {});
                        },
                    },
                });
                return;
            }
            if (conflict && message === "Favorites is full.") {
                toaster.error({
                    id: noticeIdFor(variables),
                    ...fullListNotices.favorites,
                });
                return;
            }
            toaster.error({
                id: noticeIdFor(variables),
                title: refusedUnmark ? "Couldn't change Watched." : title,
                description: refusedUnmark ? message : "Try again.",
            });
        },
    });

type MovieWriteState = MutationState<
    MovieWriteResponse,
    Error,
    MovieWriteVariables,
    number
>;

function movieWriteState({ state }: { state: unknown }) {
    // saves, moves and entry writes share this key and use these union types
    return state as MovieWriteState;
}

function confirmedMovieRecord({ status, data }: MovieWriteState) {
    if (status !== "success" || !data) return;
    return "record" in data ? data.record : data;
}

export function useConfirmedMovieRecords() {
    return useMutationState({
        filters: { mutationKey: movieWritesKey, status: "success" },
        select: (item) => confirmedMovieRecord(movieWriteState(item)),
    });
}

/** each write of a film that hasn't failed, oldest first, with where on the page it was made */
export function useMovieWrites() {
    return useMutationState({
        filters: {
            mutationKey: movieWritesKey,
            predicate: ({ state }) => state.status !== "error",
        },
        select: (mutation) => {
            const write = movieWriteState(mutation);
            const { variables, data, submittedAt } = write;
            const record = confirmedMovieRecord(write);
            return {
                film: Number(
                    mutation.options.mutationKey?.[movieWritesKey.length],
                ),
                origin:
                    variables?.kind === "save" ? variables.origin : undefined,
                // Next Up comes first on the watchlist, so joining or leaving it moves a film there
                hasChangedWatchlist:
                    !!data &&
                    "before" in data &&
                    (data.before.user_on_watchlist !==
                        record?.user_on_watchlist ||
                        data.before.user_next_up !== record?.user_next_up),
                isPending: write.status === "pending",
                isAdding:
                    variables?.kind === "save" &&
                    (variables.changes.user_on_watchlist === true ||
                        variables.changes.user_next_up === true),
                submittedAt,
            };
        },
    });
}

const saveVariables = (
    changes: UserMovieDataPatchSchema,
    title: string | undefined,
    press?: true,
    origin?: symbol,
): SaveVariables => ({
    kind: "save",
    changes,
    title,
    press,
    origin,
    change: getChangeCount(),
});

export async function saveWithResult(
    client: QueryClient,
    film: { tmdb_id: number; title: string },
    changes: UserMovieDataPatchSchema,
    press?: true,
) {
    // the save and its feedback can finish after the field is replaced
    const observer = new MutationObserver(
        client,
        saveMutationOptions(film.tmdb_id),
    );
    return observer
        .mutate(saveVariables(changes, film.title, press))
        .catch(() => undefined)
        .finally(() => observer.reset());
}

export function usePendingListAdds(mark: "user_next_up" | "user_favorite") {
    return useMutationState({
        filters: { mutationKey: movieWritesKey, status: "pending" },
        select: (mutation) => {
            const { variables } = movieWriteState(mutation);
            if (variables?.kind === "save" && variables.changes[mark] === true)
                return mutation.options.mutationKey?.[1];
            return undefined;
        },
    });
}

/** a film's marks with its saves counted in, and ways to save them; `title` names the Undo of each save's notice */
export function useUserMovieState(
    tmdbId: number | undefined,
    payload: UserMovieDataSchema | null | undefined,
    title?: string,
) {
    const origin = useContext(SaveOrigin);
    const mutation = useMutation(saveMutationOptions(tmdbId ?? 0));
    const writes = useMutationState({
        filters: { mutationKey: movieWriteKey(tmdbId), exact: true },
        select: movieWriteState,
    });
    let state: UserMovieDataSchema = payload ?? {
        tmdb_id: tmdbId ?? 0,
        user_on_watchlist: false,
        user_watched: false,
        user_liked: false,
        user_next_up: false,
        user_favorite: false,
        user_rating: null,
        has_entries: false,
        last_logged_on: null,
    };
    // the cache preserves insertion order even when submittedAt timestamps tie
    for (const write of writes) {
        const record = confirmedMovieRecord(write);
        if (record) state = record;
    }
    for (const write of writes) {
        if (write.status === "pending" && write.variables?.kind === "save")
            state = { ...state, ...write.variables.changes };
    }
    // the server marks a rated film watched, so a rating still being saved does too
    if (isWatchedLocked(state)) state = { ...state, user_watched: true };
    const write = (changes: UserMovieDataPatchSchema, press?: true) => {
        if (tmdbId !== undefined)
            mutation.mutate(saveVariables(changes, title, press, origin));
    };
    const press: MoviePress = (field, value) => write({ [field]: value }, true);
    return {
        state,
        save: (changes: UserMovieDataPatchSchema) => write(changes),
        press,
    };
}
