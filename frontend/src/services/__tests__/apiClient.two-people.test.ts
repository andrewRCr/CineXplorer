import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import apiClient, {
    invalidateAuthSession,
    refreshAccessToken,
} from "@/services/apiClient";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { clearBrowserAuth, token } from "@tests/helpers/auth";
import { gate, installWebLocks } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";

const inSeconds = (seconds: number) => Math.floor(Date.now() / 1000) + seconds;
const newcomerId = 8;
const newcomers = token(inSeconds(280), newcomerId);
const renewedForNewcomer = token(inSeconds(290), newcomerId);

/** who each film request was sent as, by its Authorization header */
let sent: Array<string | null>;

beforeEach(() => {
    invalidateAuthSession();
    clearBrowserAuth();
    document.cookie = "csrftoken=csrf-test-token; path=/";
    window.location.href = "http://localhost:3000/browse";
    window.location.pathname = "/browse";
    window.location.search = "";
    window.location.hash = "";
    sent = [];
});
afterEach(() => {
    // the browser fires this as it shows a page again, which lets waiting requests go
    window.dispatchEvent(new Event("pageshow"));
});

/** serve films to one token alone, and renew every sign-in as the newcomer, whose cookie the browser now holds */
function serve(accepted?: string) {
    server.use(
        http.get(`${apiBaseUrl}/personal-films`, ({ request }) => {
            const authorization = request.headers.get("Authorization");
            sent.push(authorization);
            return authorization === `Bearer ${accepted}`
                ? HttpResponse.json([])
                : HttpResponse.json({}, { status: 401 });
        }),
        http.post(`${apiBaseUrl}/auth/refresh`, () =>
            HttpResponse.json({ access_token: renewedForNewcomer }),
        ),
    );
}

describe("a tab with its own sign-in beside someone else's", () => {
    it("sends its requests with its own", async () => {
        const own = token();
        serve(own);
        setAuthTokens(own, "sessionStorage");
        setAuthTokens(newcomers, "localStorage");

        await apiClient.get("/personal-films");

        expect(sent).toEqual([`Bearer ${own}`]);
    });

    describe.each([
        { trigger: "its token has expired", own: token(1), sends: 0 },
        { trigger: "the server refuses its token", own: token(), sends: 1 },
    ])("once $trigger", ({ own, sends }) => {
        it.each([true, false])(
            "signs out instead of renewing as someone else (remembered: %s)",
            async (remembered) => {
                serve(renewedForNewcomer);
                setAuthTokens(own, "sessionStorage");
                if (remembered) setAuthTokens(newcomers, "localStorage");

                await expect(
                    apiClient.get("/personal-films"),
                ).rejects.toThrow();

                expect(sent).toEqual(Array(sends).fill(`Bearer ${own}`));
                expect(sessionStorage.getItem("access_token")).toBeNull();
                expect(localStorage.getItem("access_token")).toBe(
                    remembered ? newcomers : null,
                );
                expect(window.location.href).toBe(
                    "/login?next=%2Fbrowse&session_expired=true",
                );
            },
        );
    });

    it("sends nothing as someone else while the page leaves", async () => {
        serve(newcomers);
        setAuthTokens(token(1), "sessionStorage");
        setAuthTokens(newcomers, "localStorage");
        await expect(apiClient.get("/personal-films")).rejects.toThrow();

        const next = apiClient.get("/personal-films");
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(sent).toEqual([]);

        // Back can restore the page from the browser's memory, and it reads its session again
        window.dispatchEvent(new Event("pageshow"));
        await next;
        expect(sent).toEqual([`Bearer ${newcomers}`]);
    });

    it("doesn't repeat a refused request as someone else", async () => {
        const own = token();
        const answer = gate();
        const arrived = gate();
        setAuthTokens(own, "sessionStorage");
        setAuthTokens(newcomers, "localStorage");
        serve();
        server.use(
            http.get(`${apiBaseUrl}/personal-films`, async ({ request }) => {
                sent.push(request.headers.get("Authorization"));
                arrived.release();
                await answer.wait;
                return HttpResponse.json({}, { status: 401 });
            }),
        );
        const slow = apiClient.get("/personal-films");
        await arrived.wait;
        // the tab's own sign-in ends before the answer comes
        sessionStorage.clear();
        answer.release();

        await expect(slow).rejects.toMatchObject({
            response: { status: 401 },
        });
        expect(sent).toEqual([`Bearer ${own}`]);
        expect(localStorage.getItem("access_token")).toBe(newcomers);
    });

    it("doesn't take over a sign-in someone else stored while it waited to renew", async () => {
        installWebLocks();
        const entered = gate();
        const release = gate();
        const otherTab = navigator.locks.request(
            "cinexplorer-auth-refresh",
            async () => {
                entered.release();
                await release.wait;
            },
        );
        await entered.wait;
        serve();
        setAuthTokens(token(1), "localStorage");
        const renewal = refreshAccessToken();
        setAuthTokens(newcomers, "localStorage");
        release.release();
        await otherTab;

        await expect(renewal).rejects.toThrow();
        expect(localStorage.getItem("access_token")).toBe(newcomers);
    });
});
