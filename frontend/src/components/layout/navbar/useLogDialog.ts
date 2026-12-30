import { useMatch } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { foldedButtonId } from "@/components/layout/shell/bottomBarPlace";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import { movieDetailQuery } from "@/lib/queries";
import type { MovieDetail } from "@/types/movie";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { tmdbIdFrom } from "@/utilities/tmdbId";

export const logFocusIds = {
    wide: "wide-nav-log",
    phone: "phone-nav-log",
    phoneSearch: "phone-nav-search",
};

/** read the film page's current query state only when Log is pressed */
export function useLogDialog(control: "wide" | "phone") {
    const match = useMatch("/movie/:id");
    const client = useQueryClient();
    const { open } = useEntryDialog();
    return () => {
        const query = match
            ? client.getQueryState<MovieDetail>(
                  movieDetailQuery(tmdbIdFrom(match.params.id)).queryKey,
              )
            : undefined;
        // as on the film's page: a failed refresh keeps the film, unless it says there is no such film
        const film =
            getErrorStatus(query?.error) === 404 ? undefined : query?.data;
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
            returnFocusAfterSignIn: () => {
                const byId = (name: keyof typeof logFocusIds) =>
                    document.getElementById(logFocusIds[name]);
                const opener = byId(control);
                // both bars stay mounted, but a resize can hide the opening control, and a fold puts it out of reach
                const showing = [
                    opener,
                    byId(control === "wide" ? "phone" : "wide"),
                    byId("phoneSearch"),
                    document.getElementById(foldedButtonId),
                ].find(
                    (target) =>
                        target?.getClientRects().length &&
                        !target.closest("[inert]"),
                );
                return showing ?? opener;
            },
        });
    };
}
