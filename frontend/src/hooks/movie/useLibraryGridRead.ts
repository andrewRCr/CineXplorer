import { useInfiniteQuery } from "@tanstack/react-query";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { libraryPagesQuery } from "@/lib/queries";
import type { UserMoviesQueryParams } from "@/services/userMovieService";

export function useLibraryGridRead(params: UserMoviesQueryParams) {
    const { status } = useAuthContext() ?? {};
    return useInfiniteQuery({
        ...libraryPagesQuery(params),
        enabled: status === "authenticated",
    });
}
