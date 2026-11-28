import { useState } from "react";
import type { useLibraryGridRead } from "@/hooks/movie/useLibraryGridRead";
import type { useOrderedMovieList } from "@/hooks/movie/useListMove";

export function useEmptyFilmPage(
    eligible: boolean,
    list: ReturnType<typeof useOrderedMovieList>,
    grid: ReturnType<typeof useLibraryGridRead>,
) {
    const [wasEmpty, setWasEmpty] = useState(false);
    const listCount = list.data?.total_results;
    const gridCount = grid.data?.pages[0]?.total_results;
    const bothSettled =
        list.isSuccess &&
        grid.isSuccess &&
        list.fetchStatus === "idle" &&
        grid.fetchStatus === "idle";
    const foundFilms = (listCount ?? 0) > 0 || (gridCount ?? 0) > 0;
    const showEmpty =
        eligible &&
        !list.isError &&
        !grid.isError &&
        !foundFilms &&
        (wasEmpty || (bothSettled && listCount === 0 && gridCount === 0));

    // Keep an established empty page mounted while its empty reads refresh.
    if (showEmpty !== wasEmpty) setWasEmpty(showEmpty);
    return showEmpty;
}
