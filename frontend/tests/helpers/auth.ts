import { HttpResponse, http } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { holdRequests } from "@/services/apiClient";
import { server } from "../mocks/server";

export const profile = {
    id: 7,
    username: "viewer",
    email: "viewer@example.com",
    first_name: "Movie",
    last_name: "Viewer",
    email_verified: true,
    full_name: "Movie Viewer",
};

export function token(
    exp = Math.floor(Date.now() / 1000) + 300,
    user = profile.id,
    claims: Record<string, unknown> = {},
): string {
    return `${btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${btoa(JSON.stringify({ exp, user_id: user, token_type: "access", ...claims }))}.signature`;
}

/** a token with the mark a demo's carry */
export const demoToken = (exp?: number, user?: number): string =>
    token(exp, user, { demo: true });

export function clearBrowserAuth(): void {
    // an ended sign-in keeps its page's requests waiting, and here one page serves every test
    holdRequests()();
    localStorage.clear();
    sessionStorage.clear();
    for (const cookie of document.cookie.split(";")) {
        document.cookie = `${cookie.split("=")[0]?.trim()}=; Max-Age=0; path=/`;
    }
}

export function authHandlers(): void {
    server.use(
        http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () =>
            HttpResponse.json({ status: 401 }, { status: 401 }),
        ),
        http.get(`${apiBaseUrl}/profile/`, () => HttpResponse.json(profile)),
        http.get(`${apiBaseUrl}/csrf/`, () => {
            document.cookie = "csrftoken=csrf-test-token; path=/";
            return HttpResponse.json({});
        }),
        http.post(`${apiBaseUrl}/logout/`, () =>
            HttpResponse.json({ message: "Logged out" }),
        ),
        http.post(`${apiBaseUrl}/auth/refresh`, () =>
            HttpResponse.json({}, { status: 401 }),
        ),
    );
}
