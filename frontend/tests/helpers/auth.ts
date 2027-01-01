import { HttpResponse, http } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { holdRequests } from "@/services/apiClient";
import type { components } from "@/types/api";
import { isDemoToken } from "@/utilities/tokenUtils";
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

/** a demo's profile as the server gives it, with no name or address */
export const demoProfile = {
    id: 91,
    username: "demo-0123456789abcdef",
    email: "",
    first_name: "",
    last_name: "",
    email_verified: false,
    full_name: null,
    demo_ends_at: "2030-01-02T10:30:00Z",
} satisfies components["schemas"]["UserProfileSchema"];

export function token(
    exp = Math.floor(Date.now() / 1000) + 300,
    user = profile.id,
    claims: Record<string, unknown> = {},
): string {
    return `${btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${btoa(JSON.stringify({ exp, user_id: user, token_type: "access", ...claims }))}.signature`;
}

/** a demo's token, with the mark that only those carry */
export const demoToken = (exp?: number): string =>
    token(exp, demoProfile.id, { demo: true });

/** the server's answer to a start */
export const startedDemo = (accessToken = demoToken()) =>
    ({
        access_token: accessToken,
        user_id: demoProfile.id,
        username: demoProfile.username,
        first_name: null,
        email_verified: false,
    }) satisfies components["schemas"]["TokenResponseSchema"];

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
        http.get(`${apiBaseUrl}/profile/`, ({ request }) => {
            const bearer = request.headers.get("Authorization") ?? "";
            return HttpResponse.json(
                isDemoToken(bearer.replace("Bearer ", ""))
                    ? demoProfile
                    : profile,
            );
        }),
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
