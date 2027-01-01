import axios from "axios";
import { apiBaseUrl } from "@/config/baseUrls";
import type { MovieListResponse } from "@/types/movie";
import type { ReadOptions } from "./httpService";
import { getHomePaginationContextId } from "./paginationContext";

export const privateHomeAccessKey = ["home", "read-refused"] as const;

export const homeReadOptions: ReadOptions = {
    shouldReportServerError: () => false,
};
export const homeSectionOptions: ReadOptions = {
    ...homeReadOptions,
    headers: { "X-Pagination-Context": getHomePaginationContextId() },
};

export type HomeFilmWindow = "now-playing" | "upcoming";
export const publicHomeWindowKey = ["movies", "home", "public"] as const;

/** catalog rows can load while reading the visitor's session fails */
export async function readPublicHomeWindow(
    window: HomeFilmWindow,
    signal: AbortSignal,
) {
    const { data } = await axios.get<MovieListResponse>(
        `${apiBaseUrl}/movies/${window}`,
        {
            adapter: "fetch",
            withCredentials: false,
            withXSRFToken: false,
            params: { page: 1 },
            signal,
        },
    );
    return data;
}
