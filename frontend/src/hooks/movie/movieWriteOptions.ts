import type {
    EntryCreateInput,
    EntryCreateResponse,
    EntryEditInput,
    EntryEditResponse,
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
    /** the film's title, which names the Undo of the save's notice; a silent save needs none */
    title?: string;
    /** where on the page it was made, for a list that answers some saves differently */
    origin?: symbol;
    /** the id the save's own notice takes, however it ends, so the caller can find it */
    noticeId?: string;
    change: number;
};
export type EntryVariables = { kind: "entry"; change: number } & (
    | { operation: "create"; data: EntryCreateInput }
    | { operation: "edit"; entryId: number; data: EntryEditInput }
    | { operation: "delete"; entryId: number }
);
export type MoveVariables = {
    kind: OrderedMovieList;
    position: number;
    change: number;
};
export type MovieWriteVariables =
    SaveVariables | EntryVariables | MoveVariables;
export type EntryMutationResponse =
    EntryCreateResponse | EntryEditResponse | EntryWriteResponse;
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
