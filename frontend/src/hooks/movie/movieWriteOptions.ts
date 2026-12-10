import type {
    EntryCreateInput,
    EntryCreateResponse,
    EntryWriteInput,
    EntryWriteResponse,
    UserMovieDataPatchSchema,
    OrderedMovieList,
    UserMovieDataSchema,
} from "@/services/userMovieDataService";

export type SaveVariables = {
    kind: "save";
    changes: UserMovieDataPatchSchema;
    press?: true;
    silent?: boolean;
    undo?: boolean;
    change: number;
};
export type EntryVariables = { kind: "entry"; change: number } & (
    | { operation: "create"; data: EntryCreateInput }
    | { operation: "edit"; entryId: number; data: EntryWriteInput }
    | { operation: "delete"; entryId: number }
);
export type MoveVariables = {
    kind: OrderedMovieList;
    position: number;
    change: number;
};
/** a read that takes its turn among the film's writes */
export type RecordReadVariables = { kind: "read"; change: number };
export type MovieWriteVariables =
    SaveVariables | EntryVariables | MoveVariables | RecordReadVariables;
export type EntryMutationResponse = EntryCreateResponse | EntryWriteResponse;
export type MovieWriteResponse = UserMovieDataSchema | EntryMutationResponse;

export const movieWritesKey = ["movie-save"] as const;
export const movieWriteKey = (tmdbId: number | undefined) =>
    [...movieWritesKey, tmdbId] as const;

/** every write of a film shares its queue and keeps its confirmed record */
export const movieWriteOptions = (tmdbId: number) => ({
    mutationKey: movieWriteKey(tmdbId),
    scope: { id: `movie-save:${tmdbId}` },
    gcTime: Infinity,
});
