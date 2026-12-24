import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { toaster } from "@/components/core/chakra/toaster";
import {
    buttonNoticeDuration,
    saveFeedback,
    undoName,
} from "@/hooks/movie/saveFeedback";
import { entryMutationOptions } from "@/hooks/movie/useMovieEntries";
import { saveMutationOptions } from "@/hooks/movie/useUserMovieState";
import { createSaveToastId, getChangeCount } from "@/lib/session";
import type { EntrySavedResult } from "./EntryForm";

/** confirm one completed dialog write; its Undo survives the form's unmount */
export function showEntryFeedback(
    client: QueryClient,
    result: EntrySavedResult,
) {
    const change = getChangeCount();
    const feedback = saveFeedback(result.before, result.record, result.sent);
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
    const canUndo =
        result.kind === "create" || (result.kind === "save" && feedback.undo);
    toaster.success({
        id: createSaveToastId(),
        title:
            result.kind === "edit"
                ? "Entry updated."
                : result.kind === "save"
                  ? "Saved."
                  : result.dateOn
                    ? "Logged."
                    : "Review saved.",
        description: feedback.description,
        duration: canUndo ? buttonNoticeDuration : undefined,
        action: canUndo
            ? {
                  label: "Undo",
                  name: undoName(result.title),
                  onClick: () => {
                      void undo().catch(() => {});
                  },
              }
            : undefined,
    });
}
