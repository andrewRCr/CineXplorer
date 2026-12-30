import { QueryClient } from "@tanstack/react-query";
import { isCancel } from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { sessionQuery } from "@/lib/queries";
import { isSignInShown, sessionKey } from "@/lib/session";
import apiClient, {
    holdRequests,
    invalidateAuthSession,
    refreshAccessToken,
    setSignInCheck,
} from "@/services/apiClient";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
    authHandlers,
    clearBrowserAuth,
    profile,
    token,
} from "@tests/helpers/auth";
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

    // someone signed in with Google or GitHub leaves no token here, and the server would answer as them
    it.each([true, false])(
        "sends nothing more once its sign-in ends, even after Back (someone else's token left: %s)",
        async (remembered) => {
            const show = async (persisted: boolean) => {
                window.dispatchEvent(
                    new PageTransitionEvent("pageshow", { persisted }),
                );
                await new Promise((resolve) => setTimeout(resolve, 50));
            };
            serve(newcomers);
            setAuthTokens(token(1), "sessionStorage");
            if (remembered) setAuthTokens(newcomers, "localStorage");
            await expect(apiClient.get("/personal-films")).rejects.toThrow();

            void apiClient.get("/personal-films").catch(() => {});
            // a page that was still loading is shown once more as it leaves
            await show(false);
            expect(sent).toEqual([]);
            expect(window.location.reload).not.toHaveBeenCalled();

            // Back can restore it from the browser's memory, still showing whose sign-in ended
            await show(true);
            expect(sent).toEqual([]);
            expect(window.location.reload).toHaveBeenCalled();
        },
    );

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

describe("a page that shows someone", () => {
    /** open a page, and read who it shows: signed in with a password, through a provider, or not at all */
    async function show(how: "remembered" | "own tab" | "provider" | "nobody") {
        authHandlers();
        if (how === "remembered") setAuthTokens(token(), "localStorage");
        if (how === "own tab") setAuthTokens(token(), "sessionStorage");
        if (how === "provider")
            server.use(
                http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () =>
                    HttpResponse.json({
                        meta: { is_authenticated: true },
                        data: { user: profile },
                    }),
                ),
            );
        const client = new QueryClient();
        await client.fetchQuery(sessionQuery());
        expect(client.getQueryData(sessionKey)).toEqual(
            how === "nobody" ? null : profile,
        );
        setSignInCheck(() => isSignInShown(client));
        serve(newcomers);
    }
    const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
    const ask = () => void apiClient.get("/personal-films").catch(() => {});
    const clearShared = () => localStorage.clear();
    const replaceShared = () => setAuthTokens(newcomers, "localStorage");

    afterEach(() => setSignInCheck(() => true));

    describe.each([
        { how: "remembered", now: "cleared", change: clearShared },
        { how: "remembered", now: "someone else's", change: replaceShared },
        { how: "provider", now: "someone else's", change: replaceShared },
    ] as const)("($how), once the shared token is $now", ({ how, change }) => {
        it("sends nothing and loads afresh, once", async () => {
            await show(how);
            change();

            ask();
            ask();
            await settle();

            expect(sent).toEqual([]);
            expect(window.location.reload).toHaveBeenCalledOnce();
        });

        it("does so for requests that waited out a sign-out", async () => {
            await show(how);
            const release = holdRequests();
            ask();
            ask();
            // both are waiting by now, as the person the page shows
            await settle();
            change();
            release();
            await settle();

            expect(sent).toEqual([]);
            expect(window.location.reload).toHaveBeenCalledOnce();
        });

        it("drops a request nobody is waiting for, and stays", async () => {
            await show(how);
            change();

            const early = apiClient.get("/personal-films", {
                noOneWaiting: true,
            });

            await expect(early).rejects.toSatisfy(isCancel);
            expect(sent).toEqual([]);
            expect(window.location.reload).not.toHaveBeenCalled();
        });
    });

    it.each([
        { how: "own tab", change: replaceShared, as: "their own" },
        { how: "provider", change: clearShared, as: "the session" },
        { how: "nobody", change: replaceShared, as: "whoever signed in" },
    ] as const)("($how) goes on sending as $as", async ({ how, change }) => {
        await show(how);
        const own = sessionStorage.getItem("access_token");
        change();

        ask();
        await settle();

        const expected = own ?? localStorage.getItem("access_token");
        expect(sent).toEqual([expected && `Bearer ${expected}`]);
        expect(window.location.reload).not.toHaveBeenCalled();
    });
});
