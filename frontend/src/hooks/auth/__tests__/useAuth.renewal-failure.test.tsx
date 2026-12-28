import { onlineManager, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { useAuth } from "@/hooks/auth/useAuth";
import { queryClient } from "@/lib/queryClient";
import { sessionQuery } from "@/lib/queries";
import apiClient, {
  invalidateAuthSession,
  refreshAccessToken,
} from "@/services/apiClient";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";

const refreshUrl = `${apiBaseUrl}/auth/refresh`;
const profileUrl = `${apiBaseUrl}/profile/`;
const personalUrl = "/personal-films";
const transientFailures = [503, 429, "network"] as const;

function unavailable(failure: number | "network"): Response {
  return failure === "network"
    ? HttpResponse.error()
    : HttpResponse.json({ detail: "Unavailable" }, { status: failure });
}

function SessionStatus() {
  const { status, user } = useAuth();
  const labels = {
    resolving: "Loading session",
    authenticated: "Signed in",
    anonymous: "Signed out",
  };
  return (
    <div role="status" aria-label={labels[status]}>
      {user?.username}
    </div>
  );
}

function SessionProviders({ children }: { children: ReactNode }) {
  return (
    <TestProviders>
      <MemoryRouter initialEntries={["/login"]}>{children}</MemoryRouter>
    </TestProviders>
  );
}

function mountSession(path = "/browse") {
  return render(
    <TestProviders>
      <MemoryRouter initialEntries={[path]}>
        <SessionStatus />
      </MemoryRouter>
    </TestProviders>,
  );
}

beforeEach(() => {
  invalidateAuthSession();
  clearBrowserAuth();
  authHandlers();
  document.cookie = "csrftoken=csrf-test-token; path=/";
  window.location.href = "http://localhost:3000/browse";
});

afterEach(() => {
  vi.useRealTimers();
});

describe("idle renewal", () => {
  async function expireSignedInToken() {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    setAuthTokens(token());
    mountSession();
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Signed in" }),
      ).toHaveTextContent(profile.username),
    );
    const expired = token(1);
    setAuthTokens(expired);
    return expired;
  }

  it.each(transientFailures)(
    "keeps the session after a %s failure and renews on the next check",
    async (failure) => {
      const entered = gate();
      const release = gate();
      const fresh = token();
      let renewals = 0;
      server.use(
        http.post(refreshUrl, async () => {
          if (++renewals === 1) {
            entered.release();
            await release.wait;
            return unavailable(failure);
          }
          return HttpResponse.json({ access_token: fresh });
        }),
      );
      const expired = await expireSignedInToken();
      try {
        await act(async () => vi.advanceTimersByTimeAsync(60_000));
        await entered.wait;
        await act(async () => {
          const renewal = refreshAccessToken();
          release.release();
          await expect(renewal).rejects.toThrow();
        });
        expect(localStorage.getItem("access_token")).toBe(expired);
        expect(
          screen.getByRole("status", { name: "Signed in" }),
        ).toHaveTextContent(profile.username);

        await act(async () => vi.advanceTimersByTimeAsync(60_000));
        await waitFor(() =>
          expect(localStorage.getItem("access_token")).toBe(fresh),
        );
        expect(
          screen.getByRole("status", { name: "Signed in" }),
        ).toHaveTextContent(profile.username);
        expect(renewals).toBe(2);
      } finally {
        release.release();
      }
    },
  );

  it.each([400, 401])(
    "loads the page afresh after a %s refusal",
    async (status) => {
      server.use(
        http.post(refreshUrl, () =>
          HttpResponse.json({ error: "Refused" }, { status }),
        ),
      );
      await expireSignedInToken();
      await act(async () => vi.advanceTimersByTimeAsync(60_000));
      // waiting polls by interval, and a reload changes nothing on screen
      vi.useRealTimers();
      await waitFor(() => expect(window.location.reload).toHaveBeenCalled());
      expect(localStorage.getItem("access_token")).toBeNull();
    },
  );
});

describe("first session read", () => {
  it.each(transientFailures)(
    "keeps loading after a %s renewal failure and signs in on retry",
    async (failure) => {
      const expired = token(1);
      const fresh = token();
      const release = gate();
      let renewals = 0;
      setAuthTokens(expired);
      server.use(
        http.post(refreshUrl, async () => {
          if (++renewals === 1) return unavailable(failure);
          await release.wait;
          return HttpResponse.json({ access_token: fresh });
        }),
      );
      mountSession();
      try {
        await waitFor(() => expect(renewals).toBe(2), { timeout: 3500 });
        expect(
          screen.getByRole("status", { name: "Loading session" }),
        ).toBeVisible();
        expect(localStorage.getItem("access_token")).toBe(expired);
      } finally {
        release.release();
      }
      await waitFor(() =>
        expect(
          screen.getByRole("status", { name: "Signed in" }),
        ).toHaveTextContent(profile.username),
      );
      expect(localStorage.getItem("access_token")).toBe(fresh);
    },
  );

  it.each([...transientFailures, 400])(
    "keeps a current sign-in after a %s profile failure and reads the profile on retry",
    async (failure) => {
      const stored = token();
      const release = gate();
      let reads = 0;
      setAuthTokens(stored);
      server.use(
        http.get(profileUrl, async () => {
          if (++reads === 1) return unavailable(failure);
          await release.wait;
          return HttpResponse.json(profile);
        }),
      );
      mountSession();
      try {
        await waitFor(() => expect(reads).toBe(2), { timeout: 3500 });
        expect(screen.getByRole("status", { name: "Signed in" })).toBeVisible();
        expect(localStorage.getItem("access_token")).toBe(stored);
      } finally {
        release.release();
      }
      await waitFor(() =>
        expect(
          screen.getByRole("status", { name: "Signed in" }),
        ).toHaveTextContent(profile.username),
      );
      expect(localStorage.getItem("access_token")).toBe(stored);
    },
  );

  it.each([400, 401])(
    "signs out after a %s load-time renewal refusal",
    async (status) => {
      setAuthTokens(token(1));
      server.use(
        http.post(refreshUrl, () =>
          HttpResponse.json({ error: "Refused" }, { status }),
        ),
      );
      mountSession();
      await screen.findByRole("status", { name: "Signed out" });
      expect(localStorage.getItem("access_token")).toBeNull();
    },
  );

  it.each([400, 401, 200])(
    "signs out after profile 401 and interceptor renewal %s",
    async (status) => {
      setAuthTokens(token());
      server.use(
        http.get(profileUrl, () => HttpResponse.json({}, { status: 401 })),
        http.post(refreshUrl, () =>
          status === 200
            ? HttpResponse.json({ access_token: token() })
            : HttpResponse.json({ error: "Refused" }, { status }),
        ),
      );
      mountSession();
      await screen.findByRole("status", { name: "Signed out" });
      expect(localStorage.getItem("access_token")).toBeNull();
    },
  );

  it("signs out after profile 403", async () => {
    setAuthTokens(token());
    server.use(
      http.get(profileUrl, () => HttpResponse.json({}, { status: 403 })),
    );
    mountSession();
    await screen.findByRole("status", { name: "Signed out" });
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("retries when profile 401 leads to a renewal that fails with 403", async () => {
    const stored = token();
    const release = gate();
    let reads = 0;
    setAuthTokens(stored);
    server.use(
      http.get(profileUrl, async () => {
        if (++reads === 1) return HttpResponse.json({}, { status: 401 });
        await release.wait;
        return HttpResponse.json(profile);
      }),
      http.post(refreshUrl, () => unavailable(403)),
    );
    mountSession();
    try {
      await waitFor(() => expect(reads).toBe(2), { timeout: 3500 });
      expect(screen.getByRole("status", { name: "Signed in" })).toBeVisible();
      expect(localStorage.getItem("access_token")).toBe(stored);
    } finally {
      release.release();
    }
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Signed in" }),
      ).toHaveTextContent(profile.username),
    );
  });

  it("pauses retries offline and recovers after more than three failures", async () => {
    vi.useFakeTimers();
    const stored = token();
    setAuthTokens(stored);
    const release = gate();
    let reads = 0;
    server.use(
      http.get(profileUrl, async () => {
        if (++reads === 1) await release.wait;
        return reads <= 7 ? unavailable(429) : HttpResponse.json(profile);
      }),
    );
    const options = sessionQuery();
    const sessionState = () => queryClient.getQueryState(options.queryKey);
    queryClient.mount();
    const pending = queryClient
      .fetchQuery(options)
      .catch((error: unknown) => error);
    try {
      await vi.waitFor(() => expect(reads).toBe(1));
      onlineManager.setOnline(false);
      release.release();
      await vi.waitFor(() => expect(sessionState()?.fetchFailureCount).toBe(1));
      await vi.advanceTimersByTimeAsync(30_000);
      expect(sessionState()?.fetchStatus).toBe("paused");
      expect(reads).toBe(1);
      expect(localStorage.getItem("access_token")).toBe(stored);

      onlineManager.setOnline(true);
      const delays = [2000, 4000, 8000, 16000, 30000, 30000];
      for (const [index, delay] of delays.entries()) {
        await vi.waitFor(() =>
          expect(sessionState()?.fetchFailureCount).toBe(index + 2),
        );
        await vi.advanceTimersByTimeAsync(delay);
      }
      await vi.waitFor(() => expect(reads).toBe(8));
      expect(await pending).toEqual(profile);
      expect(localStorage.getItem("access_token")).toBe(stored);
    } finally {
      release.release();
      queryClient.clear();
      queryClient.unmount();
      onlineManager.setOnline(true);
    }
  });

  it("does not retry an unavailable provider session on return from Google", async () => {
    sessionStorage.setItem("oauth_in_progress", "google");
    let reads = 0;
    server.use(
      http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () => {
        reads++;
        return unavailable(503);
      }),
    );
    mountSession("/login");
    await screen.findByRole("status", { name: "Signed out" });
    expect(reads).toBe(1);
  });
});

describe("sign-in session read", () => {
  const failedSignIn = {
    success: false,
    error: { status: 500, message: "Sign-in failed" },
  };
  const filmsKey = ["movies", "personal"];

  function issueToken(before?: () => Promise<void>) {
    server.use(
      http.post(`${apiBaseUrl}/token/`, async () => {
        await before?.();
        return HttpResponse.json({
          user_id: profile.id,
          access_token: token(),
          username: profile.username,
        });
      }),
    );
  }

  async function mountSignIn() {
    const view = renderHook(() => ({ auth: useAuth() }), {
      wrapper: SessionProviders,
    });
    await waitFor(() =>
      expect(view.result.current.auth.status).toBe("anonymous"),
    );
    return view;
  }

  it.each(["online", "offline"])(
    "ends the sign-in at once when its profile read fails while %s",
    async (connection) => {
      let reads = 0;
      issueToken();
      server.use(
        http.get(profileUrl, () => {
          reads++;
          return unavailable(503);
        }),
      );
      const { result } = await mountSignIn();

      onlineManager.setOnline(connection === "online");
      try {
        await act(async () => {
          expect(
            await result.current.auth.login("viewer", "password", true),
          ).toEqual(failedSignIn);
        });
      } finally {
        onlineManager.setOnline(true);
      }
      expect(reads).toBe(1);
      expect(localStorage.getItem("access_token")).toBeNull();
      expect(result.current.auth.status).toBe("anonymous");
    },
  );

  it("fails the sign-in when its profile read is refused", async () => {
    issueToken();
    server.use(
      http.get(profileUrl, () => HttpResponse.json({}, { status: 403 })),
    );
    const { result } = await mountSignIn();

    await act(async () => {
      expect(
        await result.current.auth.login("viewer", "password", true),
      ).toEqual(failedSignIn);
    });
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(result.current.auth.status).toBe("anonymous");
  });

  it("shows signed out when the page's own read lands during a failed sign-in", async () => {
    const pageReadEntered = gate();
    const releasePageRead = gate();
    const tokenEntered = gate();
    const releaseToken = gate();
    let reads = 0;
    // a token from an earlier visit that the page renews before reading the profile
    setAuthTokens(token(1));
    issueToken(async () => {
      tokenEntered.release();
      await releaseToken.wait;
    });
    server.use(
      http.post(refreshUrl, () => HttpResponse.json({ access_token: token() })),
      http.get(profileUrl, async () => {
        if (++reads > 1) return unavailable(503);
        pageReadEntered.release();
        await releasePageRead.wait;
        return HttpResponse.json(profile);
      }),
    );
    const { result } = renderHook(() => useAuth(), {
      wrapper: SessionProviders,
    });
    try {
      await pageReadEntered.wait;
      const signIn = result.current.login("viewer", "password", true);
      await tokenEntered.wait;
      releasePageRead.release();
      await waitFor(() => expect(result.current.user).toEqual(profile));
      await act(async () => {
        releaseToken.release();
        expect(await signIn).toEqual(failedSignIn);
      });
    } finally {
      releasePageRead.release();
      releaseToken.release();
    }
    expect(reads).toBe(2);
    expect(localStorage.getItem("access_token")).toBeNull();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));
  });

  it("drops data read with the new token when the sign-in fails", async () => {
    const credentials: (string | null)[] = [];
    const lateEntered = gate();
    const releaseLate = gate();
    let settled = 0;
    issueToken();
    server.use(
      http.get(`${apiBaseUrl}${personalUrl}`, async ({ request }) => {
        const credential = request.headers.get("Authorization");
        credentials.push(credential);
        if (credential !== null) {
          lateEntered.release();
          await releaseLate.wait;
        }
        return HttpResponse.json({ signedIn: credential !== null });
      }),
    );
    const view = renderHook(
      () => ({
        auth: useAuth(),
        client: useQueryClient(),
        films: useQuery({
          queryKey: filmsKey,
          queryFn: async ({ signal }) => {
            try {
              return (await apiClient.get(personalUrl, { signal })).data;
            } finally {
              settled++;
            }
          },
        }),
      }),
      { wrapper: SessionProviders },
    );
    await waitFor(() => {
      expect(view.result.current.auth.status).toBe("anonymous");
      expect(view.result.current.films.data).toEqual({ signedIn: false });
    });
    const { client } = view.result.current;
    server.use(
      http.get(profileUrl, async () => {
        // a page the visitor opens while the sign-in waits reads with the new token
        void client.refetchQueries({ queryKey: filmsKey });
        await lateEntered.wait;
        return unavailable(503);
      }),
    );

    try {
      await act(async () => {
        expect(
          await view.result.current.auth.login("viewer", "password", true),
        ).toEqual(failedSignIn);
      });
      await waitFor(() => expect(credentials).toHaveLength(3));
      // the read made with the new token answers only after the rollback
      releaseLate.release();
      await waitFor(() => expect(settled).toBe(3));
    } finally {
      releaseLate.release();
    }
    expect(credentials).toEqual([
      null,
      expect.stringMatching(/^Bearer /),
      null,
    ]);
    expect(client.getQueryData(filmsKey)).toEqual({ signedIn: false });
    await waitFor(() =>
      expect(view.result.current.films.data).toEqual({ signedIn: false }),
    );
  });

  it.each([503, 403])(
    "asks the server to retire the refresh cookie when the profile read answers %s",
    async (status) => {
      const retirements: (string | null)[] = [];
      issueToken();
      server.use(
        http.get(profileUrl, () =>
          HttpResponse.json({ detail: "Unavailable" }, { status }),
        ),
        http.post(`${apiBaseUrl}/logout/`, ({ request }) => {
          retirements.push(request.headers.get("X-CSRFToken"));
          return HttpResponse.json({ message: "Logged out successfully." });
        }),
      );
      const { result } = await mountSignIn();

      await act(async () => {
        expect(
          await result.current.auth.login("viewer", "password", true),
        ).toEqual(failedSignIn);
      });
      expect(retirements).toEqual(["csrf-test-token"]);
      expect(result.current.auth.status).toBe("anonymous");
    },
  );

  it.each([503, "network"] as const)(
    "still ends signed out when retiring the cookie fails with %s",
    async (failure) => {
      let retirements = 0;
      issueToken();
      server.use(
        http.get(profileUrl, () => unavailable(503)),
        http.post(`${apiBaseUrl}/logout/`, () => {
          retirements++;
          return unavailable(failure);
        }),
      );
      const { result } = await mountSignIn();

      await act(async () => {
        expect(
          await result.current.auth.login("viewer", "password", true),
        ).toEqual(failedSignIn);
      });
      expect(retirements).toBe(1);
      expect(localStorage.getItem("access_token")).toBeNull();
      expect(result.current.auth.status).toBe("anonymous");
    },
  );

  it("leaves the refresh cookie to a newer sign-in that takes over", async () => {
    const firstRead = gate();
    const releaseFirst = gate();
    let reads = 0;
    let retirements = 0;
    issueToken();
    server.use(
      http.get(profileUrl, async () => {
        if (++reads > 1) return HttpResponse.json(profile);
        firstRead.release();
        await releaseFirst.wait;
        return unavailable(503);
      }),
      http.post(`${apiBaseUrl}/logout/`, () => {
        retirements++;
        return HttpResponse.json({ message: "Logged out successfully." });
      }),
    );
    const { result } = await mountSignIn();

    let first: ReturnType<typeof result.current.auth.login> | undefined;
    try {
      act(() => {
        first = result.current.auth.login("viewer", "password", true);
      });
      await firstRead.wait;
      await act(async () => {
        expect(
          await result.current.auth.login("viewer", "password", true),
        ).toEqual({ success: true, data: undefined });
        expect((await first)?.success).toBe(false);
      });
    } finally {
      releaseFirst.release();
    }
    expect(retirements).toBe(0);
    await waitFor(() =>
      expect(result.current.auth.status).toBe("authenticated"),
    );
  });
});
