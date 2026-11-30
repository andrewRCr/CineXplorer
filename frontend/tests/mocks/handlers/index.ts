import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { userMoviesHandler } from "./user-movies";

export const handlers = [
    userMoviesHandler,
    http.get(`${apiBaseUrl}/movies/suggestions`, () => HttpResponse.json([])),
];
