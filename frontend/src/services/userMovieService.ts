/** paginated Library reads use stored movie cards and the signed-in user's state */
import create, { type ReadOptions } from "./httpService";
import type { components } from "@/types/api";

// type-safe schema imports from generated OpenAPI types
type MovieListResponseSchema = components["schemas"]["MovieListResponseSchema"];

// query parameter types for type-safe API calls
export type UserMoviesQueryParams = Partial<
    components["schemas"]["LibraryQuerySchema"]
>;

// re-export commonly used types for external consumers
export type { MovieListResponseSchema };

// service instance for Django Ninja API endpoint
// note: baseURL already includes /api, so paths are relative to /api/
const userMoviesService = create("/user-movie-data/movies");

/** read a database page; page and page_size bound the stored results */
export const getUserMovies = (
    params?: UserMoviesQueryParams,
    options?: ReadOptions,
) => {
    return userMoviesService.getPaginated<MovieListResponseSchema>(
        params,
        options,
    );
};
