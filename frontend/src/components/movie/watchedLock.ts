import type { UserMovieDataSchema } from "@/services/userMovieDataService";

export const WATCHED_LOCK_EXPLANATION = "Rated or logged films stay watched.";

export function isWatchedLocked(record: UserMovieDataSchema): boolean {
    return record.user_rating != null || record.has_entries;
}
