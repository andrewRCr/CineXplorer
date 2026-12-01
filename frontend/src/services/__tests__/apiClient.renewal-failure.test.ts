import { beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { clearBrowserAuth, token } from "@tests/helpers/auth";
import { server } from "@tests/mocks/server";
import apiClient, { invalidateAuthSession } from "@/services/apiClient";

beforeEach(() => {
    invalidateAuthSession();
    clearBrowserAuth();
    document.cookie = "csrftoken=csrf-test-token; path=/";
    window.location.href = "http://localhost:3000/browse";
    window.location.pathname = "/browse";
    window.location.search = "";
    window.location.hash = "";
});

describe.each([
    { path: "expired token", expired: true },
    { path: "401 response", expired: false },
])("request renewal after $path", ({ expired }) => {
    const prepare = (respond: () => Response) => {
        const stored = expired ? token(1) : token();
        setAuthTokens(stored);
        server.use(
            http.get(`${apiBaseUrl}/profile/`, () =>
                HttpResponse.json({ detail: "Unauthorized" }, { status: 401 }),
            ),
            http.post(`${apiBaseUrl}/auth/refresh`, respond),
        );
        return stored;
    };

    it.each([503, 429, "network"] as const)(
        "rejects and keeps the sign-in after a %s renewal failure",
        async (failure) => {
            const stored = prepare(() =>
                failure === "network"
                    ? HttpResponse.error()
                    : HttpResponse.json({}, { status: failure }),
            );
            await expect(apiClient.get("/profile/")).rejects.toMatchObject(
                failure === "network"
                    ? { code: "ERR_NETWORK" }
                    : { response: { status: failure } },
            );
            expect(localStorage.getItem("access_token")).toBe(stored);
            expect(window.location.href).toBe("http://localhost:3000/browse");
        },
    );

    it.each([400, 401])(
        "clears and redirects after a %s refusal",
        async (status) => {
            prepare(() => HttpResponse.json({ error: "Refused" }, { status }));
            await expect(apiClient.get("/profile/")).rejects.toMatchObject({
                response: { status },
            });
            expect(localStorage.getItem("access_token")).toBeNull();
            expect(window.location.href).toBe(
                "/login?next=%2Fbrowse&session_expired=true",
            );
        },
    );
});
