/** partially save the signed-in user's movie state by TMDB ID */
import create, { type ReadOptions } from "./httpService";
import apiClient from "./apiClient";
import type { AxiosRequestConfig } from "axios";
import type { components } from "@/types/api";

export type UserMovieDataSchema = components["schemas"]["UserMovieDataSchema"];
export type UserMovieState = components["schemas"]["UserMovieStateSchema"];
export type UserMovieDataSaveResponse =
    components["schemas"]["UserMovieDataSaveResponseSchema"];
// the generator treats fields with defaults as required; PATCH accepts their omission
export type UserMovieDataPatchSchema = Partial<
    components["schemas"]["UserMovieDataPatchSchema"]
>;

const userMovieDataService = create("/user-movie-data");

/** an omitted field stays unchanged except where data rules change it; null clears it */
export const saveUserMovieData = (
    tmdbId: number,
    data: UserMovieDataPatchSchema,
    config?: AxiosRequestConfig,
) =>
    userMovieDataService.update<
        UserMovieDataPatchSchema,
        UserMovieDataSaveResponse
    >(tmdbId, data, config);

/** read one film's tracked state; an untracked film answers 404 */
export const getUserMovieData = (tmdbId: number, config?: AxiosRequestConfig) =>
    apiClient.get<UserMovieDataSchema>(`/user-movie-data/${tmdbId}`, config);

export type MovieListMove = components["schemas"]["UserMovieListMoveSchema"];
export type OrderedMovieList = MovieListMove["list"];

/** set the film's one-based position in the user's ordered list */
export const moveUserMovieData = (
    tmdbId: number,
    data: MovieListMove,
    config?: AxiosRequestConfig,
) =>
    apiClient.put<UserMovieDataSchema>(
        `/user-movie-data/${tmdbId}/place`,
        data,
        config,
    );

export type MovieEntries = components["schemas"]["MovieEntriesSchema"];
export type ActivityPage =
    components["schemas"]["PaginatedResponse_ActivityEntrySchema_"];
export type ActivityParams = Partial<
    components["schemas"]["ActivityQuerySchema"]
>;

export const getMovieEntries = (tmdbId: number) =>
    userMovieDataService.get<MovieEntries>(`${tmdbId}/entries`);

export const getActivity = (params: ActivityParams, options?: ReadOptions) =>
    create("/user-movie-data/entries").getPaginated<ActivityPage>(
        params,
        options,
    );

export type HistoryPage =
    components["schemas"]["PaginatedResponse_Union_HistoryEntrySchema__HistoryChangesSchema__"];
export type HistoryChanges = components["schemas"]["HistoryChangesSchema"];
export type HistoryChangeFilm =
    components["schemas"]["HistoryChangeFilmSchema"];
export type HistoryRow = HistoryPage["results"][number];
export type HistoryEntry = components["schemas"]["HistoryEntrySchema"];
export type HistoryParams = Partial<
    components["schemas"]["HistoryQuerySchema"]
>;
export const getHistory = (params: HistoryParams) =>
    create("/user-movie-data/history").getPaginated<HistoryPage>(params);

export type EntryWriteResponse =
    components["schemas"]["UserMovieEntryWriteResponseSchema"];
export type EntryCreateResponse =
    components["schemas"]["UserMovieEntryCreateResponseSchema"];
export type EntryWriteInput = Pick<
    components["schemas"]["UserMovieEntryWriteSchema"],
    "liked" | "time_zone"
> &
    Partial<
        Omit<
            components["schemas"]["UserMovieEntryWriteSchema"],
            "liked" | "time_zone"
        >
    >;
export type EntryInput = Omit<EntryWriteInput, "time_zone">;
export type EntryCreateInput = EntryWriteInput &
    Pick<components["schemas"]["UserMovieEntryCreateSchema"], "draft_id">;

export const createMovieEntry = (
    tmdbId: number,
    data: EntryCreateInput,
    config?: AxiosRequestConfig,
) =>
    apiClient.post<EntryCreateResponse>(
        `/user-movie-data/${tmdbId}/entries`,
        data,
        config,
    );
export const editMovieEntry = (
    tmdbId: number,
    entryId: number,
    data: EntryWriteInput,
    config?: AxiosRequestConfig,
) =>
    apiClient.put<EntryWriteResponse>(
        `/user-movie-data/${tmdbId}/entries/${entryId}`,
        data,
        config,
    );
export const deleteMovieEntry = (
    tmdbId: number,
    entryId: number,
    config?: AxiosRequestConfig,
) =>
    apiClient.delete<EntryWriteResponse>(
        `/user-movie-data/${tmdbId}/entries/${entryId}`,
        config,
    );

export type HistoryChangesPage =
    components["schemas"]["PaginatedResponse_HistoryChangeFilmSchema_"];
export type HistoryGroupKey = Pick<HistoryChanges, "day" | "field">;
export const getHistoryChanges = (params: HistoryGroupKey & HistoryParams) =>
    create("/user-movie-data/history/changes").getPaginated<HistoryChangesPage>(
        params,
    );
