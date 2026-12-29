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
    const showEmpty =
        eligible &&
        !list.isError &&
        !grid.isError &&
        listCount === 0 &&
        gridCount === 0 &&
        (wasEmpty || bothSettled);

    // keep an established empty page mounted while its empty reads refresh
    if (showEmpty !== wasEmpty) setWasEmpty(showEmpty);
    return showEmpty;
}
