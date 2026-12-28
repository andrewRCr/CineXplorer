import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { libraryPagesQuery } from "@/lib/queries";
import type { UserMoviesQueryParams } from "@/services/userMovieService";

export function useLibraryGridRead(params: UserMoviesQueryParams) {
    const { status } = useAuthContext() ?? {};
    const {
        data,
        fetchNextPage,
        fetchStatus,
        hasNextPage,
        isError,
        isFetching,
        isFetchingNextPage,
        isFetchNextPageError,
        isPending: isLoading,
        isSuccess,
        refetch,
    } = useInfiniteQuery({
        ...libraryPagesQuery(params),
        enabled: status === "authenticated",
    });

    // keep the grid's read stable when only the ordered list changes
    return useMemo(
        () => ({
            data,
            fetchNextPage,
            fetchStatus,
            hasNextPage,
            isError,
            isFetching,
            isFetchingNextPage,
            isFetchNextPageError,
            isLoading,
            isSuccess,
            refetch,
        }),
        [
            data,
            fetchNextPage,
            fetchStatus,
            hasNextPage,
            isError,
            isFetching,
            isFetchingNextPage,
            isFetchNextPageError,
            isLoading,
            isSuccess,
            refetch,
        ],
    );
}
