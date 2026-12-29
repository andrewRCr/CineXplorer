import { useQuery, useQueryClient } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { isCancel } from "axios";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router";
import { Toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  signOutChannel,
  type SignOutMessage,
} from "@/hooks/auth/useSharedSignOut";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import apiClient from "@/services/apiClient";
import { clearAuthTokens, setAuthTokens } from "@/utilities/tokenUtils";
import { actUntil } from "@tests/helpers/act-until";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { settleToastSubscriptions } from "@tests/helpers/toast";
import { gate } from "@tests/helpers/web-locks";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const sessionUrl = `${siteOrigin}/_allauth/browser/v1/auth/session`;
const profileUrl = `${apiBaseUrl}/profile/`;
const someoneElse = { ...profile, id: 8, username: "someone-else" };
const signedOut: SignOutMessage = { type: "signed-out", user: profile.id };
const settled: SignOutMessage = { type: "settled" };

// stands in for another tab: it shares the browser's channel and storage, and none of this tab's memory
let otherTab: BroadcastChannel;
let received: SignOutMessage[];

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  window.location.href = "http://localhost:3000/browse";
  received = [];
  otherTab = new BroadcastChannel(signOutChannel);
  otherTab.onmessage = (event: MessageEvent<SignOutMessage>) => {
    received.push(event.data);
  };
});
afterEach(() => {
  otherTab.close();
  vi.unstubAllGlobals();
});

/** send another tab's message, and wait until every open tab has had it */
async function hear(message: SignOutMessage) {
  const witness = new BroadcastChannel(signOutChannel);
  try {
    await actUntil("the other tab's message", async () => {
      const heard = new Promise<void>((resolve) => {
        witness.onmessage = () => resolve();
      });
      otherTab.postMessage(message);
      await heard;
      // let this tab's handler and its notifications finish
      await new Promise<void>((resolve) => setTimeout(resolve, 20));
    });
  } finally {
    witness.close();
  }
}

function useTab() {
  const auth = useAuth();
  const client = useQueryClient();
  const films = useQuery({
    queryKey: ["library", "shared"],
    queryFn: ({ signal }) =>
      apiClient
        .get<string>("/personal-films", { signal })
        .then((answer) => answer.data),
  });
  const { save, state } = useUserMovieState(1, null);
  return { auth, client, films: films.data, save, state };
}

/** open a tab whose list belongs to whoever the server takes the request for */
async function openTab(
  owner: (authorization: string | null) => string,
  path = "/browse",
) {
  const reads: string[] = [];
  let signOutRequests = 0;
  server.use(
    http.get(`${apiBaseUrl}/personal-films`, ({ request }) => {
      const films = owner(request.headers.get("Authorization"));
      reads.push(films);
      return HttpResponse.json(films);
    }),
    http.post(`${apiBaseUrl}/logout/`, () => {
      signOutRequests++;
      return HttpResponse.json({ message: "Logged out" });
    }),
  );
  const view = renderHook(useTab, {
    wrapper: ({ children }) => (
      <TestProviders>
        <MemoryRouter initialEntries={[path]}>
          {children}
          <Toaster />
        </MemoryRouter>
      </TestProviders>
    ),
  });
  await settleToastSubscriptions();
  await waitFor(() => expect(view.result.current.films).toBeDefined());
  return {
    ...view,
    reads,
    get signOutRequests() {
      return signOutRequests;
    },
  };
}
const byToken = (authorization: string | null) =>
  authorization ? "personal" : "public";

function serveProviderSession(signedIn: () => boolean) {
  server.use(
    http.get(sessionUrl, () =>
      signedIn()
        ? HttpResponse.json({
            meta: { is_authenticated: true },
            data: { user: profile },
          })
        : HttpResponse.json({ status: 401 }, { status: 401 }),
    ),
  );
}

describe("a sign-out in another tab", () => {
  it.each(["localStorage", "sessionStorage"] as const)(
    "clears a tab showing the same user, with its token in %s",
    async (storage) => {
      setAuthTokens(token(), storage);
      const tab = await openTab(byToken);
      await waitFor(() =>
        expect(tab.result.current.auth.user).toEqual(profile),
      );
      expect(tab.result.current.films).toBe("personal");

      // the tab that signs out empties the storage it shares, then tells the others
      localStorage.clear();
      await hear(signedOut);

      await waitFor(() =>
        expect(tab.result.current.auth.status).toBe("anonymous"),
      );
      expect(tab.result.current.films).toBeUndefined();
      expect(sessionStorage.getItem("access_token")).toBeNull();
      await hear(settled);
      await waitFor(() => expect(tab.result.current.films).toBe("public"));
      expect(tab.reads).toEqual(["personal", "public"]);
      // the tab that signed out has asked the server already, and this one stays on its page
      expect(tab.signOutRequests).toBe(0);
      expect(window.location.href).toBe("http://localhost:3000/browse");
      expect(received).toEqual([]);
    },
  );

  it("cancels a save in flight without a notice", async () => {
    const saved = gate();
    let saves = 0;
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, async () => {
        saves++;
        await saved.wait;
        return HttpResponse.json(
          mockMovieSave(createMockUserMovieData({ user_on_watchlist: true })),
        );
      }),
    );
    setAuthTokens(token());
    const tab = await openTab(byToken);
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));
    await act(async () => {
      tab.result.current.save({ user_on_watchlist: true });
      await vi.waitFor(() => expect(saves).toBe(1));
    });
    expect(tab.result.current.state.user_on_watchlist).toBe(true);
    const running = tab.result.current.client.getMutationCache().getAll()[0];

    await hear(signedOut);

    await waitFor(() =>
      expect(tab.result.current.state.user_on_watchlist).toBe(false),
    );
    saved.release();
    await waitFor(() => expect(running?.state.status).toBe("error"));
    expect(isCancel(running?.state.error)).toBe(true);
    expect(screen.queryByText("Added to watchlist.")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Couldn't update your watchlist."),
    ).not.toBeInTheDocument();
  });

  it("reads lists only once the server has ended a provider session", async () => {
    let live = true;
    serveProviderSession(() => live);
    const tab = await openTab(() => (live ? "personal" : "public"));
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));

    await hear(signedOut);
    await waitFor(() =>
      expect(tab.result.current.auth.status).toBe("anonymous"),
    );
    // the provider's cookie still works, so a read made now would bring the user's films back
    expect(tab.reads).toEqual(["personal"]);
    expect(tab.result.current.films).toBeUndefined();

    live = false;
    await hear(settled);
    await waitFor(() => expect(tab.result.current.films).toBe("public"));
    expect(tab.result.current.auth.status).toBe("anonymous");
  });

  it("shows the user signed in again when the server couldn't end the session", async () => {
    serveProviderSession(() => true);
    const tab = await openTab(() => "personal");
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));
    await hear(signedOut);
    await waitFor(() =>
      expect(tab.result.current.auth.status).toBe("anonymous"),
    );
    await hear(settled);
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));
  });

  it("leaves someone else's tab as it was while their sign-in works", async () => {
    let profiles = 0;
    server.use(
      http.get(profileUrl, () => {
        profiles++;
        return HttpResponse.json(someoneElse);
      }),
    );
    const theirs = token(undefined, someoneElse.id);
    setAuthTokens(theirs, "sessionStorage");
    const tab = await openTab(byToken);
    await waitFor(() =>
      expect(tab.result.current.auth.user).toEqual(someoneElse),
    );

    await hear(signedOut);
    await hear(settled);

    await waitFor(() => expect(profiles).toBe(2));
    expect(tab.result.current.auth.user).toEqual(someoneElse);
    expect(sessionStorage.getItem("access_token")).toBe(theirs);
    expect(window.location.reload).not.toHaveBeenCalled();
  });

  it("drops lists read with the remembered sign-in in a tab showing nobody", async () => {
    const remembered = token(Math.floor(Date.now() / 1000) + 290);
    const tab = await openTab((authorization) =>
      authorization === `Bearer ${remembered}` ? "departed" : "remaining",
    );
    await waitFor(() =>
      expect(tab.result.current.client.getQueryData(["session"])).toBeNull(),
    );
    // a tab with no sign-in of its own sends the remembered one while there is one
    setAuthTokens(remembered, "localStorage");
    await act(async () => {
      await tab.result.current.client.refetchQueries({
        queryKey: ["library"],
      });
    });
    await waitFor(() => expect(tab.result.current.films).toBe("departed"));

    localStorage.clear();
    await hear(signedOut);
    await hear(settled);

    await waitFor(() => expect(tab.result.current.films).toBe("remaining"));
    expect(tab.result.current.auth.user).toBeNull();
  });

  it("keeps a newer remembered sign-in when the message comes late", async () => {
    setAuthTokens(token(), "sessionStorage");
    const tab = await openTab(byToken);
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));
    const newer = token(undefined, someoneElse.id);
    setAuthTokens(newer, "localStorage");
    server.use(http.get(profileUrl, () => HttpResponse.json(someoneElse)));

    await hear(signedOut);
    await hear(settled);

    await waitFor(() =>
      expect(tab.result.current.auth.user).toEqual(someoneElse),
    );
    expect(localStorage.getItem("access_token")).toBe(newer);
    expect(sessionStorage.getItem("access_token")).toBeNull();
    expect(window.location.reload).not.toHaveBeenCalled();
  });

  it("keeps someone else signed in while their provider can't be asked", async () => {
    let answers = 0;
    server.use(
      http.get(sessionUrl, () =>
        ++answers === 2
          ? HttpResponse.json({}, { status: 503 })
          : HttpResponse.json({
              meta: { is_authenticated: true },
              data: { user: someoneElse },
            }),
      ),
    );
    const tab = await openTab(() => "personal");
    await waitFor(() =>
      expect(tab.result.current.auth.user).toEqual(someoneElse),
    );
    await hear(signedOut);
    await hear(settled);
    await waitFor(() => expect(answers).toBe(2));
    expect(tab.result.current.auth.user).toEqual(someoneElse);
    await waitFor(() => expect(answers).toBe(3), { timeout: 3000 });
    expect(tab.result.current.auth.user).toEqual(someoneElse);
  });

  it("lets a tab still reading its session finish, then clears it", async () => {
    const held = gate();
    const entered = gate();
    server.use(
      http.get(profileUrl, async () => {
        entered.release();
        await held.wait;
        return HttpResponse.json(profile);
      }),
    );
    setAuthTokens(token(), "localStorage");
    const tab = await openTab(byToken);
    await entered.wait;
    localStorage.clear();
    await hear(signedOut);
    await hear(settled);
    await waitFor(() => expect(tab.result.current.films).toBe("public"));
    held.release();
    await waitFor(() =>
      expect(tab.result.current.auth.status).toBe("anonymous"),
    );
    expect(tab.result.current.films).toBe("public");
  });

  it("keeps the user a provider sends back meanwhile", async () => {
    const held = gate();
    const entered = gate();
    sessionStorage.setItem("oauth_in_progress", "google");
    setAuthTokens(token(), "sessionStorage");
    server.use(
      http.get(sessionUrl, async () => {
        entered.release();
        await held.wait;
        return HttpResponse.json({
          meta: { is_authenticated: true },
          data: { user: someoneElse },
        });
      }),
    );
    const tab = await openTab(byToken, "/login");
    await entered.wait;
    await hear(signedOut);
    await hear(settled);
    held.release();
    await waitFor(() =>
      expect(tab.result.current.auth.user).toEqual(someoneElse),
    );
  });

  it.each(["the user who signed out", "nobody"])(
    "reads lists after five seconds in a tab showing %s when the other tab closes first",
    async (shown) => {
      if (shown !== "nobody") setAuthTokens(token());
      const tab = await openTab(byToken);
      const user = shown === "nobody" ? null : profile;
      await waitFor(() =>
        expect(tab.result.current.client.getQueryData(["session"])).toEqual(
          user,
        ),
      );
      setAuthTokens(token());
      await act(async () => {
        await tab.result.current.client.refetchQueries({
          queryKey: ["library"],
        });
      });
      await waitFor(() => expect(tab.result.current.films).toBe("personal"));
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout"],
        shouldAdvanceTime: true,
      });
      try {
        localStorage.clear();
        await hear(signedOut);
        expect(tab.result.current.films).not.toBe("public");
        await act(() => vi.advanceTimersByTimeAsync(5000));
        await waitFor(() => expect(tab.result.current.films).toBe("public"));
        expect(tab.result.current.auth.status).toBe("anonymous");
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it.each(["a page Back restored", "a return from a provider"])(
    "doesn't keep a session read by %s before the sign-out ended it",
    async (reader) => {
      const held = gate();
      const entered = gate();
      const returning = reader === "a return from a provider";
      const heldRead = returning ? 1 : 2;
      let sessions = 0;
      if (returning) sessionStorage.setItem("oauth_in_progress", "google");
      server.use(
        http.get(sessionUrl, async () => {
          if (++sessions !== heldRead)
            return HttpResponse.json({ status: 401 }, { status: 401 });
          entered.release();
          await held.wait;
          return HttpResponse.json({
            meta: { is_authenticated: true },
            data: { user: profile },
          });
        }),
      );
      const tab = await openTab(
        () => "public",
        returning ? "/login" : "/browse",
      );
      if (!returning) {
        await waitFor(() =>
          expect(tab.result.current.auth.status).toBe("anonymous"),
        );
        act(() => {
          window.dispatchEvent(
            new PageTransitionEvent("pageshow", { persisted: true }),
          );
        });
      }
      await entered.wait;
      await hear(signedOut);
      await hear(settled);
      held.release();
      await waitFor(() => expect(sessions).toBe(heldRead + 1));
      await waitFor(() =>
        expect(tab.result.current.auth.status).toBe("anonymous"),
      );
    },
  );

  it("loads someone else's tab afresh when the sign-out ended their sign-in too", async () => {
    // one page serves every test here, so this one's mustn't answer Back in a later test
    const listening = vi.spyOn(window, "addEventListener");
    const { calls } = listening.mock;
    onTestFinished(() => {
      for (const [type, listener] of calls)
        if (type === "pageshow") window.removeEventListener(type, listener);
      listening.mockRestore();
    });
    server.use(http.get(profileUrl, () => HttpResponse.json(someoneElse)));
    setAuthTokens(token(undefined, someoneElse.id), "localStorage");
    const tab = await openTab(byToken);
    await waitFor(() =>
      expect(tab.result.current.auth.user).toEqual(someoneElse),
    );

    // both tabs keep a remembered sign-in in the same storage, which the signing-out tab empties
    clearAuthTokens();
    await hear(signedOut);
    expect(tab.result.current.auth.user).toEqual(someoneElse);
    expect(window.location.reload).not.toHaveBeenCalled();
    await hear(settled);

    await waitFor(() => expect(window.location.reload).toHaveBeenCalledOnce());
    expect(tab.reads).toEqual(["personal"]);
  });

  it("loads a page afresh when Back restores it after the sign-out it missed", async () => {
    let profiles = 0;
    server.use(
      http.get(profileUrl, () => {
        profiles++;
        return HttpResponse.json(profile);
      }),
    );
    const show = async (persisted: boolean) => {
      await act(async () => {
        window.dispatchEvent(
          new PageTransitionEvent("pageshow", { persisted }),
        );
        await new Promise<void>((resolve) => setTimeout(resolve, 20));
      });
    };
    setAuthTokens(token(), "localStorage");
    const tab = await openTab(byToken);
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));
    // a page's first showing has just read its session
    await show(false);
    expect(profiles).toBe(1);

    await show(true);
    expect(profiles).toBe(2);
    expect(window.location.reload).not.toHaveBeenCalled();

    clearAuthTokens();
    await show(true);
    expect(window.location.reload).toHaveBeenCalled();
  });

  it("leaves a tab's own sign-in when Back restores it after the server ended it", async () => {
    setAuthTokens(token(), "sessionStorage");
    const tab = await openTab(byToken);
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));

    server.use(
      http.get(profileUrl, () => HttpResponse.json({}, { status: 401 })),
      http.post(`${apiBaseUrl}/auth/refresh`, () =>
        HttpResponse.json({}, { status: 400 }),
      ),
    );
    act(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    await waitFor(() =>
      expect(window.location.href).toContain("session_expired=true"),
    );
    expect(sessionStorage.getItem("access_token")).toBeNull();
  });

  it.each([
    "signed out all along",
    "still reading its session",
    "cleared by the same sign-out",
  ])("doesn't interrupt a sign-in under way in a tab %s", async (start) => {
    const held = gate();
    const entered = gate();
    const discovery = gate();
    const cleared = start === "cleared by the same sign-out";
    const reading = start === "still reading its session";
    if (cleared) setAuthTokens(token());
    if (reading)
      server.use(
        http.get(sessionUrl, async () => {
          await discovery.wait;
          return HttpResponse.json({}, { status: 401 });
        }),
      );
    const tab = await openTab(byToken);
    if (cleared) {
      await waitFor(() =>
        expect(tab.result.current.auth.user).toEqual(profile),
      );
      localStorage.clear();
      await hear(signedOut);
    }
    await waitFor(() =>
      expect(tab.result.current.auth.status).toBe(
        reading ? "resolving" : "anonymous",
      ),
    );
    const fresh = token(undefined, someoneElse.id);
    server.use(
      http.post(`${apiBaseUrl}/token/`, () =>
        HttpResponse.json({
          user_id: someoneElse.id,
          username: someoneElse.username,
          access_token: fresh,
        }),
      ),
      http.get(profileUrl, async () => {
        entered.release();
        await held.wait;
        return HttpResponse.json(someoneElse);
      }),
    );
    let login: ReturnType<typeof tab.result.current.auth.login> | undefined;
    const submit = () => {
      login = tab.result.current.auth.login("someone-else", "password");
    };
    if (cleared) {
      // the sign-out's answer deletes the refresh cookie, so a sign-in made before it waits
      act(submit);
      await hear(settled);
      await entered.wait;
    } else {
      await actUntil("the held profile read", () => {
        submit();
        return entered.wait;
      });
      await hear(signedOut);
      await hear(settled);
    }

    discovery.release();
    held.release();
    await act(async () => {
      expect(await login).toEqual({ success: true, data: undefined });
    });
    await waitFor(() =>
      expect(tab.result.current.auth.user).toEqual(someoneElse),
    );
    expect(sessionStorage.getItem("access_token")).toBe(fresh);
    expect(tab.signOutRequests).toBe(0);
    expect(window.location.reload).not.toHaveBeenCalled();
  });
});

describe("a sign-out in this tab", () => {
  it.each([
    ["password", 200],
    ["password", 503],
    ["provider", 200],
    ["provider", 503],
  ] as const)(
    "tells the other tabs who signed out, then that the server has answered (%s, %s)",
    async (kind, status) => {
      const held = gate();
      const entered = gate();
      let sessions = 0;
      const answer = async () => {
        entered.release();
        await held.wait;
        return HttpResponse.json({}, { status });
      };
      if (kind === "password") setAuthTokens(token());
      else serveProviderSession(() => true);
      const tab = await openTab(byToken);
      await waitFor(() =>
        expect(tab.result.current.auth.user).toEqual(profile),
      );
      server.use(
        http.post(`${apiBaseUrl}/logout/`, answer),
        http.get(sessionUrl, () => {
          sessions++;
          return HttpResponse.json({ status: 401 }, { status: 401 });
        }),
      );
      let logout: Promise<boolean> | undefined;
      await actUntil("the held sign-out request", () => {
        logout = tab.result.current.auth.logout();
        return entered.wait;
      });
      await waitFor(() => expect(received).toEqual([signedOut]));

      held.release();
      await act(async () => {
        await logout;
      });
      await waitFor(() => expect(received).toEqual([signedOut, settled]));
      expect(window.location.href).toBe(`/login?signed_out=${status === 200}`);
      // its own full load reads the session afresh, so it doesn't answer its own message
      expect(sessions).toBe(0);
    },
  );

  it.each([
    { which: "still signed in", replaced: false, told: [signedOut, settled] },
    { which: "someone else's sign-in has replaced", replaced: true, told: [] },
  ])(
    "tells the other tabs only about a demo it signs out ($which)",
    async ({ replaced, told }) => {
      const demo = { ...profile, demo_ends_at: "2030-01-02T10:30:00Z" };
      server.use(http.get(profileUrl, () => HttpResponse.json(demo)));
      document.cookie = "csrftoken=django-csrf; path=/";
      setAuthTokens(token());
      const tab = await openTab(byToken);
      await waitFor(() => expect(tab.result.current.auth.user).toEqual(demo));
      if (replaced) setAuthTokens(token(undefined, someoneElse.id));

      act(() => void tab.result.current.auth.logout());
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(received).toEqual(told);
      expect(tab.signOutRequests).toBe(replaced ? 0 : 1);
    },
  );

  it("signs out in a browser without channels between tabs", async () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    setAuthTokens(token());
    const tab = await openTab(byToken);
    await waitFor(() => expect(tab.result.current.auth.user).toEqual(profile));
    await act(async () => {
      await tab.result.current.auth.logout();
    });
    expect(tab.result.current.auth.status).toBe("anonymous");
    expect(tab.signOutRequests).toBe(1);
    expect(window.location.href).toBe("/login?signed_out=true");
  });
});
