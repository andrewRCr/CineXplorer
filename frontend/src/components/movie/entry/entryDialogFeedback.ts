import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { toaster } from "@/components/core/chakra/toaster";
import { saveFeedback } from "@/hooks/movie/saveFeedback";
import { entryMutationOptions } from "@/hooks/movie/useMovieEntries";
import { saveMutationOptions } from "@/hooks/movie/useUserMovieState";
import { createSaveToastId, getChangeCount } from "@/lib/session";
import type { EntrySavedResult } from "./EntryForm";

/**
 * an edit changes Like, and Favorites with it, only when it sends Like; other differences from the marks it
 * showed were made elsewhere
 */
function editBefore(result: Extract<EntrySavedResult, { kind: "edit" }>) {
    if (!("user_liked" in result.sent)) return result.record;
    return {
        ...result.record,
        user_liked: result.shown.user_liked,
        user_favorite: result.shown.user_favorite,
    };
}

/** confirm one completed dialog write; its Undo survives the form's unmount */
export function showEntryFeedback(
    client: QueryClient,
    result: EntrySavedResult,
) {
    const change = getChangeCount();
    const before = result.kind === "edit" ? editBefore(result) : result.before;
    const feedback = saveFeedback(before, result.record, result.sent);
    const undo = async () => {
        if (change !== getChangeCount()) return;
        if (result.kind === "create") {
            await new MutationObserver(
                client,
                entryMutationOptions(result.record.tmdb_id),
            ).mutate({
                kind: "entry",
                operation: "delete",
                entryId: result.entryId,
                change,
            });
        }
        if (change !== getChangeCount() || !feedback.undo) return;
        await new MutationObserver(
            client,
            saveMutationOptions(result.record.tmdb_id),
        ).mutate({
            kind: "save",
            changes: feedback.undo,
            undo: true,
            change,
        });
    };
    toaster.success({
        id: createSaveToastId(),
        title:
            result.kind === "edit"
                ? "Entry updated"
                : result.kind === "save"
                  ? "Saved"
                  : result.dateOn
                    ? "Logged"
                    : "Review saved",
        description: feedback.description,
        duration: result.kind === "save" ? feedback.duration : undefined,
        action:
            result.kind === "create" ||
            (result.kind === "save" && feedback.undo)
                ? {
                      label: "Undo",
                      onClick: () => {
                          void undo().catch(() => {});
                      },
                  }
                : undefined,
    });
}
