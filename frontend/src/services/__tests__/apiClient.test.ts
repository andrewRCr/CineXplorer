import {
    getNowPlayingMovies,
    getUpcomingMovies,
    getFeaturedMovie,
} from "@/services/movieService";
import { getUserMovies } from "@/services/userMovieService";
import { homeReadOptions, homeSectionOptions } from "@/services/homeRequests";
import {
    getHomePaginationContextId,
    getPaginationContextId,
} from "@/services/paginationContext";
import { createElement } from "react";
import { act, render, screen } from "@tests/helpers/test-renderer";
import {
    Toaster,
    toaster,
    priorityToaster,
} from "@/components/core/chakra/toaster";
import {
    requestPasswordReset,
    resendVerificationEmail,
} from "@/services/authService";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import type { AxiosInstance } from "axios";
import { HttpResponse, http } from "msw/http";
import apiClient, { refreshAccessToken, setShownUser } from "../apiClient";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { server } from "@tests/mocks/server";
import { clearBrowserAuth, token } from "@tests/helpers/auth";

import { gate, installWebLocks } from "@tests/helpers/web-locks";

beforeEach(clearBrowserAuth);
it.each(["post", "put", "patch", "delete"] as const)(
    "sends Django's CSRF cookie on %s",
    async (method) => {
        document.cookie = "csrftoken=django-csrf; path=/";
        server.use(
            http.all(`${apiBaseUrl}/protected`, ({ request }) =>
                request.headers.get("X-CSRFToken") === "django-csrf"
                    ? HttpResponse.json({ accepted: true })
                    : HttpResponse.json(
                          { detail: "CSRF required" },
                          { status: 403 },
                      ),
            ),
        );
        expect(
            (await apiClient.request({ method, url: "/protected" })).data,
        ).toEqual({ accepted: true });
    },
);
it("initializes a missing CSRF cookie before an unsafe request", async () => {
    let csrfRequests = 0;
    server.use(
        http.get(`${apiBaseUrl}/csrf/`, () => {
            csrfRequests++;
            document.cookie = "csrftoken=new-csrf; path=/";
            return HttpResponse.json({});
        }),
        http.post(`${apiBaseUrl}/protected`, ({ request }) =>
            request.headers.get("X-CSRFToken") === "new-csrf"
                ? HttpResponse.json({ accepted: true })
                : HttpResponse.json({}, { status: 403 }),
        ),
    );
    expect((await apiClient.post("/protected")).data).toEqual({
        accepted: true,
    });
    expect(csrfRequests).toBe(1);
});
it("makes no CSRF initialization request before a safe request", async () => {
    let csrfRequests = 0;
    server.use(
        http.get(`${apiBaseUrl}/csrf/`, () => {
            csrfRequests++;
            return HttpResponse.json({});
        }),
        http.get(`${apiBaseUrl}/protected`, () =>
            HttpResponse.json({ safe: true }),
        ),
    );
    expect((await apiClient.get("/protected")).data).toEqual({ safe: true });
    expect(csrfRequests).toBe(0);
});
it("sends CSRF on the refresh request after a 401", async () => {
    document.cookie = "csrftoken=django-csrf; path=/";
    setAuthTokens(token());
    const refreshed = token(Math.floor(Date.now() / 1000) + 600);
    server.use(
        http.get(`${apiBaseUrl}/protected`, ({ request }) =>
            request.headers.get("Authorization") === `Bearer ${refreshed}`
                ? HttpResponse.json({ accepted: true })
                : HttpResponse.json({}, { status: 401 }),
        ),
        http.post(`${apiBaseUrl}/auth/refresh`, ({ request }) =>
            request.headers.get("X-CSRFToken") === "django-csrf"
                ? HttpResponse.json({ access_token: refreshed })
                : HttpResponse.json({}, { status: 403 }),
        ),
    );
    expect((await apiClient.get("/protected")).data).toEqual({
        accepted: true,
    });
});

const queueToken = (exp: number) =>
    `e30.${btoa(JSON.stringify({ user_id: 42, exp }))}.signature`;
// keep this token current so these requests exercise server-driven 401 recovery
const oldToken = queueToken(Math.floor(Date.now() / 1000) + 300);
const newToken = queueToken(4102444800);

const createGate = () => {
    let release = () => {};
    const wait = new Promise<void>((resolve) => {
        release = resolve;
    });
    return { wait, release: () => release() };
};

const withinDeadline = async <T>(promise: Promise<T>): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<never>((_resolve, reject) => {
                timer = setTimeout(
                    () => reject(new Error("Refresh left a request pending")),
                    2000,
                );
            }),
        ]);
    } finally {
        if (timer !== undefined) clearTimeout(timer);
    }
};

describe("concurrent token refresh", () => {
    let client: AxiosInstance;

    beforeEach(async () => {
        localStorage.clear();
        sessionStorage.clear();
        document.cookie = "access_token=; Max-Age=0; Path=/";
        document.cookie = "csrftoken=django-csrf; path=/";
        window.location.href = "http://localhost:3000";
        vi.resetModules();
        client = (await import("../apiClient")).default;
        localStorage.setItem("access_token", oldToken);
    });

    const startRequests = async (refreshResponse: () => Response) => {
        const gate = createGate();
        const requests: string[] = [];
        let refreshes = 0;
        server.use(
            http.get(
                `${apiBaseUrl}/refresh-queue/:name`,
                ({ request, params }) => {
                    const name = String(params.name);
                    requests.push(name);
                    return request.headers.get("Authorization") ===
                        `Bearer ${newToken}`
                        ? HttpResponse.json({ name })
                        : HttpResponse.json(
                              { detail: "Unauthorized" },
                              { status: 401 },
                          );
                },
            ),
            http.post(`${apiBaseUrl}/auth/refresh`, async () => {
                refreshes++;
                await gate.wait;
                return refreshResponse();
            }),
        );

        // attach rejection handlers before either request can reject
        const outcomes = Promise.allSettled([
            client.get("/refresh-queue/first"),
            client.get("/refresh-queue/second"),
        ]);
        try {
            await waitFor(() => expect(requests).toHaveLength(2));
            // let both completed 401 responses reach their interceptors before release
            await new Promise((resolve) => setTimeout(resolve, 20));
        } finally {
            gate.release();
        }
        return { results: await withinDeadline(outcomes), requests, refreshes };
    };

    it.each(["rejected refresh", "missing token", "invalid token"])(
        "settles both callers after a %s",
        async (scenario) => {
            const { results, requests, refreshes } = await startRequests(() =>
                scenario === "rejected refresh"
                    ? HttpResponse.json(
                          { detail: "Session expired" },
                          { status: 401 },
                      )
                    : scenario === "missing token"
                      ? HttpResponse.json({})
                      : HttpResponse.json({ access_token: 42 }),
            );

            expect(results.map((result) => result.status)).toEqual([
                "rejected",
                "rejected",
            ]);
            expect(refreshes).toBe(1);
            expect(requests.sort()).toEqual(["first", "second"]);
            expect(localStorage.getItem("access_token")).toBe(
                scenario === "rejected refresh" ? null : oldToken,
            );
            expect(window.location.href).toBe(
                scenario === "rejected refresh"
                    ? "/login?next=%2F&session_expired=true"
                    : "http://localhost:3000",
            );
        },
    );

    it("resumes both callers after one successful refresh", async () => {
        const { results, requests, refreshes } = await startRequests(() =>
            HttpResponse.json({ access_token: newToken }),
        );

        expect(results.map((result) => result.status)).toEqual([
            "fulfilled",
            "fulfilled",
        ]);
        for (const result of results) {
            if (result.status === "fulfilled")
                expect(result.value.data).toHaveProperty("name");
        }
        expect(refreshes).toBe(1);
        expect(requests.sort()).toEqual(["first", "first", "second", "second"]);
        expect(localStorage.getItem("access_token")).toBe(newToken);
        expect(window.location.href).toBe("http://localhost:3000");
    });
});

it("keeps renewed authentication when the retried request is still refused", async () => {
    document.cookie = "csrftoken=django-csrf; path=/";
    window.location.href = "http://localhost:3000";
    setAuthTokens(token());
    const refreshed = token(Math.floor(Date.now() / 1000) + 600);
    let refreshes = 0;
    let requests = 0;
    server.use(
        http.get(`${apiBaseUrl}/retry-refused`, () => {
            requests++;
            return HttpResponse.json({}, { status: 401 });
        }),
        http.post(`${apiBaseUrl}/auth/refresh`, () => {
            refreshes++;
            return HttpResponse.json({ access_token: refreshed });
        }),
    );
    await expect(apiClient.get("/retry-refused")).rejects.toMatchObject({
        response: { status: 401 },
    });
    expect(requests).toBe(2);
    expect(refreshes).toBe(1);
    expect(localStorage.getItem("access_token")).toBe(refreshed);
    expect(window.location.href).toBe("http://localhost:3000");
});

it.each(["later", "same", "earlier", "expired"] as const)(
    "uses another tab's token only when newer and current: %s",
    async (scenario) => {
        installWebLocks();
        document.cookie = "csrftoken=django-csrf; path=/";
        const now = Math.floor(Date.now() / 1000);
        const original = token(scenario === "expired" ? 1 : now + 600);
        const candidate =
            token(
                scenario === "expired"
                    ? 2
                    : now +
                          (scenario === "later"
                              ? 900
                              : scenario === "same"
                                ? 600
                                : 300),
            ) + "other-signature";
        const renewed = token(now + 1200);
        setAuthTokens(original);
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
        let refreshes = 0;
        server.use(
            http.post(`${apiBaseUrl}/auth/refresh`, () => {
                refreshes++;
                return HttpResponse.json({ access_token: renewed });
            }),
        );
        const pending = refreshAccessToken();
        setAuthTokens(candidate);
        expect(refreshes).toBe(0);
        release.release();
        await otherTab;
        expect(await pending).toBe(scenario === "later" ? candidate : renewed);
        expect(refreshes).toBe(scenario === "later" ? 0 : 1);
    },
);

describe("email failures and the global server-error toast", () => {
    it("keeps one server-error toast across two failed reads", async () => {
        server.use(
            http.get(`${apiBaseUrl}/failing-read/:id`, () =>
                HttpResponse.json({}, { status: 500 }),
            ),
        );
        render(createElement(Toaster));
        await act(async () => {
            await Promise.allSettled([
                apiClient.get("/failing-read/one"),
                apiClient.get("/failing-read/two"),
            ]);
        });
        await waitFor(() => {
            expect(screen.getAllByText("Something went wrong.")).toHaveLength(
                1,
            );
            expect(screen.getByText("Something went wrong.")).toBeVisible();
        });
    });

    beforeEach(() => {
        act(() => {
            toaster.remove();
            priorityToaster.remove();
        });
        document.cookie = "csrftoken=django-csrf; path=/";
    });
    afterEach(() => {
        act(() => {
            toaster.remove();
            priorityToaster.remove();
        });
    });
    it.each([503, 429, "network"])(
        "rejects a %s failure silently when nobody is waiting",
        async (failure) => {
            server.use(
                http.get(`${apiBaseUrl}/failing-read`, () =>
                    typeof failure === "number"
                        ? HttpResponse.json({}, { status: failure })
                        : HttpResponse.error(),
                ),
            );
            render(createElement(Toaster));
            await act(async () => {
                await expect(
                    apiClient.get("/failing-read", { noOneWaiting: true }),
                ).rejects.toMatchObject(
                    typeof failure === "number"
                        ? { response: { status: failure } }
                        : { code: "ERR_NETWORK" },
                );
            });
            expect(
                screen.queryByText("Something went wrong."),
            ).not.toBeInTheDocument();
        },
    );
    it.each([
        ["reset", 503, false],
        ["resend", 503, false],
        ["reset", 500, false],
        ["resend", 500, true],
        ["other", 503, true],
    ] as const)(
        "%s %s shows a global error: %s",
        async (endpoint, status, showsToast) => {
            const url =
                endpoint === "reset"
                    ? `${siteOrigin}/_allauth/browser/v1/auth/password/request`
                    : `${apiBaseUrl}/${endpoint === "resend" ? "resend-verification/" : "other"}`;
            server.use(
                http.post(url, () =>
                    HttpResponse.json(
                        { detail: "Mail unavailable" },
                        { status },
                    ),
                ),
            );
            render(createElement(Toaster));
            await act(async () => {
                const request =
                    endpoint === "reset"
                        ? requestPasswordReset("viewer@example.com", () => true)
                        : endpoint === "resend"
                          ? resendVerificationEmail("x".repeat(64))
                          : apiClient.post("/other");
                await expect(request).rejects.toThrow();
            });
            if (showsToast)
                await waitFor(() => {
                    expect(
                        screen.getByText("Something went wrong."),
                    ).toBeVisible();
                });
            else
                expect(
                    screen.queryByText("Something went wrong."),
                ).not.toBeInTheDocument();
        },
    );
});

describe("authorization and pagination responses", () => {
    it("sends the shown user and credentials on a read nobody is waiting for, and rejects a mismatch without reloading", async () => {
        const accessToken = token();
        setAuthTokens(accessToken);
        setShownUser(() => "8");
        const reloaded = gate();
        vi.mocked(window.location.reload).mockImplementationOnce(
            reloaded.release,
        );
        server.use(
            http.get(`${apiBaseUrl}/movies/550`, ({ request }) => {
                const expectedHeaders =
                    request.headers.get("X-Shown-User") === "8" &&
                    request.headers.get("Authorization") ===
                        `Bearer ${accessToken}` &&
                    request.headers.get("Accept")?.includes("application/json");
                return HttpResponse.json(
                    {},
                    { status: expectedHeaders ? 412 : 400 },
                );
            }),
        );
        try {
            const outcome = await Promise.race([
                Promise.allSettled([
                    apiClient.get("/movies/550", { noOneWaiting: true }),
                ]),
                reloaded.wait,
            ]);
            expect(window.location.reload).not.toHaveBeenCalled();
            expect(outcome).toMatchObject([
                { status: "rejected", reason: { response: { status: 412 } } },
            ]);
        } finally {
            vi.mocked(window.location.reload).mockReset();
            setShownUser(() => undefined);
        }
    });

    it("preserves a forbidden response and the current signed-in session", async () => {
        document.cookie = "csrftoken=authorization-csrf; path=/";
        const access = token();
        setAuthTokens(access);
        window.location.href = "http://localhost:3000";
        let refreshes = 0;
        server.use(
            http.get(`${apiBaseUrl}/forbidden`, () =>
                HttpResponse.json({ detail: "Forbidden" }, { status: 403 }),
            ),
            http.post(`${apiBaseUrl}/auth/refresh`, () => {
                refreshes++;
                return HttpResponse.json(
                    { detail: "Not refreshed" },
                    { status: 401 },
                );
            }),
        );
        await expect(apiClient.get("/forbidden")).rejects.toMatchObject({
            response: { status: 403, data: { detail: "Forbidden" } },
        });
        expect(localStorage.getItem("access_token")).toBe(access);
        expect(window.location.href).toBe("http://localhost:3000");
        expect(refreshes).toBe(0);
    });

    it("catalog lists share the tab pagination context and omit it elsewhere", async () => {
        const endpoints = [
            "/movies/browse",
            "/movies/now-playing",
            "/movies/upcoming",
            "/movies/search",
        ];
        let context: string | null = null;
        server.use(
            ...endpoints.map((endpoint) =>
                http.get(`${apiBaseUrl}${endpoint}`, ({ request }) => {
                    const received = request.headers.get(
                        "X-Pagination-Context",
                    );
                    if (context === null) context = received;
                    return received && received === context
                        ? HttpResponse.json({
                              page: 1,
                              total_pages: 0,
                              total_results: 0,
                              results: [],
                          })
                        : HttpResponse.json(
                              { detail: "Pagination context required" },
                              { status: 400 },
                          );
                }),
            ),
            http.get(`${apiBaseUrl}/profile/`, ({ request }) =>
                request.headers.has("X-Pagination-Context")
                    ? HttpResponse.json(
                          { detail: "Unexpected pagination context" },
                          { status: 400 },
                      )
                    : HttpResponse.json({ id: 7 }),
            ),
        );
        for (const endpoint of endpoints)
            expect((await apiClient.get(endpoint)).data).toEqual({
                page: 1,
                total_pages: 0,
                total_results: 0,
                results: [],
            });
        expect((await apiClient.get("/profile/")).data).toEqual({ id: 7 });
    });
});

it("preserves a caller's pagination context on movie list requests", async () => {
    const page = { page: 1, results: [], total_pages: 0, total_results: 0 };
    server.use(
        http.get(`${apiBaseUrl}/movies/search`, ({ request }) =>
            request.headers.get("X-Pagination-Context") === "picker-context"
                ? HttpResponse.json(page)
                : HttpResponse.json(
                      { detail: "Wrong context" },
                      { status: 400 },
                  ),
        ),
    );
    const response = await apiClient.get("/movies/search", {
        headers: { "X-Pagination-Context": "picker-context" },
    });
    expect(response.data).toEqual(page);
});

describe("Home requests", () => {
    afterEach(() => {
        act(() => {
            toaster.remove();
            priorityToaster.remove();
        });
    });

    it("keeps a caller's pagination context", async () => {
        server.use(
            http.get(`${apiBaseUrl}/movies/now-playing`, ({ request }) =>
                request.headers.get("X-Pagination-Context") === "home-context"
                    ? HttpResponse.json({ results: [] })
                    : HttpResponse.json({}, { status: 400 }),
            ),
        );
        expect(
            (
                await apiClient.get("/movies/now-playing", {
                    headers: { "X-Pagination-Context": "home-context" },
                })
            ).data,
        ).toEqual({ results: [] });
    });
});

it.each([getNowPlayingMovies, getUpcomingMovies])(
    "separates Home's section context from the catalog",
    async (read) => {
        expect(getHomePaginationContextId()).not.toBe(getPaginationContextId());
        server.use(
            http.get(`${apiBaseUrl}/movies/:kind`, ({ request }) =>
                request.headers.get("X-Pagination-Context") ===
                getHomePaginationContextId()
                    ? HttpResponse.json({ results: [] })
                    : HttpResponse.json({}, { status: 400 }),
            ),
        );
        expect(
            (await read({ page: 1 }, homeSectionOptions).request).data,
        ).toEqual({ results: [] });
    },
);

it.each([getNowPlayingMovies, getUpcomingMovies, getUserMovies])(
    "suppresses Home errors while other readers keep the toast",
    async (read) => {
        act(() => {
            toaster.remove();
            priorityToaster.remove();
        });
        render(createElement(Toaster));
        server.use(
            http.get(`${apiBaseUrl}/*`, () =>
                HttpResponse.json({}, { status: 500 }),
            ),
        );
        await act(async () => {
            await expect(
                read({ page: 1 }, homeReadOptions).request,
            ).rejects.toThrow();
        });
        expect(
            screen.queryByText("Something went wrong."),
        ).not.toBeInTheDocument();
        await act(async () => {
            await expect(read({ page: 1 }).request).rejects.toThrow();
        });
        await waitFor(() =>
            expect(screen.getByText("Something went wrong.")).toBeVisible(),
        );
        act(() => {
            toaster.remove();
            priorityToaster.remove();
        });
    },
);

it.each([undefined, 550])(
    "sends the featured film parameter only when supplied: %s",
    async (film) => {
        server.use(
            http.get(`${apiBaseUrl}/movies/featured`, ({ request }) => {
                const received = new URL(request.url).searchParams.get("film");
                return received === (film === undefined ? null : String(film))
                    ? HttpResponse.json({ tmdb_id: 550 })
                    : HttpResponse.json({}, { status: 400 });
            }),
        );
        expect((await getFeaturedMovie(film).request).data.tmdb_id).toBe(550);
    },
);

it("keeps a failed featured read quiet", async () => {
    act(() => {
        toaster.remove();
        priorityToaster.remove();
    });
    render(createElement(Toaster));
    server.use(
        http.get(`${apiBaseUrl}/movies/featured`, () =>
            HttpResponse.json({}, { status: 500 }),
        ),
    );
    await act(async () => {
        await expect(getFeaturedMovie().request).rejects.toThrow();
    });
    expect(screen.queryByText("Something went wrong.")).not.toBeInTheDocument();
    act(() => {
        toaster.remove();
        priorityToaster.remove();
    });
});
