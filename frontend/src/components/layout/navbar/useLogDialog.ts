import { useMatch } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import type { EntryDialogOptions } from "@/contexts/EntryDialogContext";
import { movieDetailQuery } from "@/lib/queries";
import type { MovieDetail } from "@/types/movie";

export const logFocusIds = { wide: "wide-nav-log", phone: "phone-nav-menu" };

/** read the film page's current query state only when Log is pressed */
export function useLogDialog(
    control: keyof typeof logFocusIds,
    returnFocus?: EntryDialogOptions["returnFocus"],
) {
    const match = useMatch("/movie/:id");
    const client = useQueryClient();
    const { open } = useEntryDialog();
    return () => {
        const query = match
            ? client.getQueryState<MovieDetail>(
                  movieDetailQuery(Number(match.params.id)).queryKey,
              )
            : undefined;
        const film = query?.status === "success" ? query.data : undefined;
        open({
            film: film
                ? {
                      tmdbId: film.tmdb_id,
                      title: film.title,
                      year: film.release_date?.slice(0, 4) || null,
                      posterPath: film.poster_path ?? null,
                  }
                : undefined,
            dateOn: true,
            filmChangeable: true,
            returnFocus,
            returnFocusAfterSignIn: () => {
                const opener = document.getElementById(logFocusIds[control]);
                const other = document.getElementById(
                    logFocusIds[control === "wide" ? "phone" : "wide"],
                );
                // both bars stay mounted, but a resize can hide the opening control
                if (
                    !opener?.getClientRects().length &&
                    other?.getClientRects().length
                ) {
                    return other;
                }
                return opener;
            },
        });
    };
}
