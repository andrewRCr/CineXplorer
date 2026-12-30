import { useQuery } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import AccountControl from "@/components/layout/navbar/AccountControl";
import { Toaster } from "@/components/core/chakra/toaster";
import { FilmPanel } from "@/components/movie/tracking/FilmPanel";
import { useAuth } from "@/hooks/auth/useAuth";
import { movieDetailQuery } from "@/lib/queries";
import apiClient, { invalidateAuthSession } from "@/services/apiClient";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const newcomer = { ...profile, id: 8, username: "newcomer" };
const inSeconds = (seconds: number) => Math.floor(Date.now() / 1000) + seconds;

beforeEach(() => {
  invalidateAuthSession();
  clearBrowserAuth();
  authHandlers();
  document.cookie = "csrftoken=csrf-test-token; path=/";
  window.location.href = "http://localhost:3000/browse";
  // the server answers whoever the token is for, and the browser's one refresh cookie is the newcomer's
  const owner = (request: Request) => {
    const claims = request.headers.get("Authorization")?.split(".")[1];
    if (!claims) return null;
    const { user_id }: { user_id: number } = JSON.parse(atob(claims));
    return user_id === newcomer.id ? newcomer : profile;
  };
  server.use(
    http.get(`${apiBaseUrl}/profile/`, ({ request }) =>
      HttpResponse.json(owner(request)),
    ),
    http.get(`${apiBaseUrl}/personal-films`, ({ request }) =>
      HttpResponse.json(owner(request)?.username ?? "public"),
    ),
    http.post(`${apiBaseUrl}/auth/refresh`, () =>
      HttpResponse.json({ access_token: token(inSeconds(290), newcomer.id) }),
    ),
  );
});
afterEach(() => {
  vi.useRealTimers();
});

/** the browser shows the page again from its memory */
const restore = () =>
  window.dispatchEvent(
    new PageTransitionEvent("pageshow", { persisted: true }),
  );

/** another tab's sign-out has been answered, so this one reads its session again */
async function hearSignOutSettle() {
  const channel = new BroadcastChannel("cinexplorer-sign-out");
  channel.postMessage({ type: "settled" });
  await new Promise((resolve) => setTimeout(resolve, 50));
  channel.close();
}

/** who the tab shows, and whose films */
function Tab() {
  const { status, user } = useAuth();
  const films = useQuery({
    queryKey: ["library", "own"],
    queryFn: () =>
      apiClient.get<string>("/personal-films").then((answer) => answer.data),
    // the session read is what these tests follow, so the list waits for it
    enabled: status !== "resolving",
  });
  return (
    <div role="status">
      {status}: {user?.username ?? "nobody"}, films: {films.data ?? "loading"}
    </div>
  );
}

function Film() {
  const film = useQuery(movieDetailQuery(1));
  return film.data ? <FilmPanel movie={film.data} /> : null;
}

const openTab = () =>
  render(
    <TestProviders>
      <MemoryRouter initialEntries={["/browse"]}>
        <Tab />
      </MemoryRouter>
    </TestProviders>,
  );
const expectShown = (text: string) =>
  waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(text));

describe("a tab with its own sign-in, once someone else signs in from another tab", () => {
  it("goes on as the person it shows, and when Back restores it", async () => {
    setAuthTokens(token(), "sessionStorage");
    setAuthTokens(token(inSeconds(280), newcomer.id), "localStorage");
    openTab();
    await expectShown("authenticated: viewer, films: viewer");
    await act(async () => {
      restore();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    await expectShown("authenticated: viewer, films: viewer");
    expect(window.location.reload).not.toHaveBeenCalled();
  });

  describe.each([
    {
      remembered: true,
      left: "authenticated: newcomer, films: newcomer",
    },
    { remembered: false, left: "anonymous: nobody, films: public" },
  ])("when its own runs out (someone else remembered: $remembered)", (then) => {
    const remember = () => {
      const theirs = token(inSeconds(280), newcomer.id);
      if (then.remembered) setAuthTokens(theirs, "localStorage");
      return then.remembered ? theirs : null;
    };

    it("shows whose sign-in is left after a load", async () => {
      setAuthTokens(token(1), "sessionStorage");
      const theirs = remember();
      openTab();
      await expectShown(then.left);
      expect(sessionStorage.getItem("access_token")).toBeNull();
      expect(localStorage.getItem("access_token")).toBe(theirs);
    });
  });

  describe.each(["remembered", "through a provider"])(
    "who is signed in %s",
    (how) => {
      const remembered = how === "remembered";
      // the page is restored after a newer page in the tab has already dropped its sign-in
      it.each(["its idle check", "Back", "Back, already dropped"])(
        "reloads and saves nothing more (%s)",
        async (trigger) => {
          vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
          mockViewport(1280, 900);
          const saves: unknown[] = [];
          const dropped = trigger === "Back, already dropped";
          let press = () => {};
          server.use(
            http.get(`${apiBaseUrl}/movies/1`, () =>
              HttpResponse.json(createMockMovieDetail()),
            ),
            http.patch(
              `${apiBaseUrl}/user-movie-data/1`,
              async ({ request }) => {
                saves.push(await request.json());
                return HttpResponse.json({}, { status: 503 });
              },
            ),
            http.post(`${apiBaseUrl}/auth/refresh`, () => {
              setTimeout(press, 0);
              return remembered
                ? HttpResponse.json({
                    access_token: token(inSeconds(290), newcomer.id),
                  })
                : HttpResponse.json({}, { status: 401 });
            }),
          );
          setAuthTokens(token(), "sessionStorage");
          render(
            <TestProviders>
              <MemoryRouter initialEntries={["/movie/1"]}>
                <AuthContextProvider>
                  <AccountControl />
                  <Film />
                </AuthContextProvider>
              </MemoryRouter>
            </TestProviders>,
          );
          await screen.findByRole("button", { name: profile.username });
          const watchlist = await screen.findByRole("button", {
            name: "Watchlist",
          });
          const pressed = gate();
          press = () => {
            fireEvent.click(watchlist);
            pressed.release();
          };
          if (remembered)
            setAuthTokens(token(inSeconds(280), newcomer.id), "localStorage");
          if (dropped) sessionStorage.clear();
          else setAuthTokens(token(1), "sessionStorage");

          await act(async () => {
            if (trigger === "its idle check")
              await vi.advanceTimersByTimeAsync(60_000);
            else restore();
            if (dropped) press();
            await pressed.wait;
            await new Promise((resolve) => setTimeout(resolve, 100));
          });

          expect(saves).toEqual([]);
          expect(window.location.reload).toHaveBeenCalled();
        },
      );
    },
  );
});

describe("a page still showing someone after another tab's sign-in replaced theirs", () => {
  const remembered = "remembered";
  const provider = "through a provider";
  let session: typeof profile | null;
  let answers: string[];

  /** a sign-in every tab shares: a stored token, or a provider's session cookie, which empties the token storage */
  function signIn(user: typeof profile, how: string) {
    localStorage.clear();
    if (how === remembered)
      setAuthTokens(token(undefined, user.id), "localStorage");
    else session = user;
  }

  beforeEach(() => {
    session = null;
    answers = [];
    mockViewport(1280, 900);
    // as the server does: the token or the session says who is signed in, and a page naming anyone else is refused
    const answer =
      (reply: (user: typeof profile | null) => Response) =>
      ({ request }: { request: Request }) => {
        const claims = request.headers.get("Authorization")?.split(".")[1];
        const signedIn: { user_id: number } | null = claims
          ? JSON.parse(atob(claims))
          : null;
        const user = signedIn
          ? signedIn.user_id === newcomer.id
            ? newcomer
            : profile
          : session;
        const shown = request.headers.get("X-Shown-User");
        const refused = user && shown && shown !== String(user.id);
        answers.push(
          `${request.method} by ${user?.username ?? "nobody"}, page of ${shown ?? "nobody"}${refused ? ": refused" : ""}`,
        );
        return refused
          ? HttpResponse.json(
              { detail: "Signed in as someone else" },
              { status: 412 },
            )
          : reply(user);
      };
    server.use(
      http.get(
        `${apiBaseUrl}/profile/`,
        answer((user) =>
          user
            ? HttpResponse.json(user)
            : HttpResponse.json({}, { status: 401 }),
        ),
      ),
      http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () =>
        session
          ? HttpResponse.json({
              meta: { is_authenticated: true },
              data: { user: session },
            })
          : HttpResponse.json({}, { status: 401 }),
      ),
      http.get(`${apiBaseUrl}/movies/1`, () =>
        HttpResponse.json(createMockMovieDetail()),
      ),
      http.patch(
        `${apiBaseUrl}/user-movie-data/1`,
        answer(() => HttpResponse.json({}, { status: 503 })),
      ),
    );
  });

  /** open the film, and wait for the name of the person it shows unless there is none yet */
  async function openFilm(owner?: string) {
    render(
      <TestProviders>
        <MemoryRouter initialEntries={["/movie/1"]}>
          <AuthContextProvider>
            <AccountControl />
            <Film />
            <Toaster />
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>,
    );
    if (owner) await screen.findByRole("button", { name: owner });
    return screen.findByRole("button", { name: "Watchlist" });
  }

  it.each([
    { theirs: remembered, now: provider, asked: [] },
    { theirs: provider, now: remembered, asked: [] },
    { theirs: remembered, now: remembered, asked: [] },
    // neither leaves a token to compare, so the server refuses the save
    {
      theirs: provider,
      now: provider,
      asked: ["PATCH by newcomer, page of 7: refused"],
    },
  ])(
    "saves nothing and reloads (signed in $theirs, then someone else $now)",
    async ({ theirs, now, asked }) => {
      signIn(profile, theirs);
      const watchlist = await openFilm(profile.username);
      signIn(newcomer, now);
      answers = [];

      fireEvent.click(watchlist);

      await waitFor(() => expect(window.location.reload).toHaveBeenCalled());
      expect(answers).toEqual(asked);
      // long enough for a notice about the save to appear
      await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
      expect(screen.queryByText(/failed|try again/i)).not.toBeInTheDocument();
    },
  );

  it("sends no save once another tab has cleared their sign-in", async () => {
    signIn(profile, remembered);
    const watchlist = await openFilm(profile.username);
    localStorage.clear();
    answers = [];

    await userEvent.click(watchlist);

    await waitFor(() => expect(window.location.reload).toHaveBeenCalled());
    expect(answers).toEqual([]);
  });

  it("reloads at its idle check without renewing someone else's sign-in", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    let renewals = 0;
    server.use(
      http.post(`${apiBaseUrl}/auth/refresh`, () => {
        renewals++;
        return HttpResponse.json({
          access_token: token(inSeconds(290), newcomer.id),
        });
      }),
    );
    signIn(profile, remembered);
    await openFilm(profile.username);
    setAuthTokens(token(1, newcomer.id), "localStorage");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(window.location.reload).toHaveBeenCalledOnce();
    expect(renewals).toBe(0);
  });

  it.each([remembered, provider])(
    "saves nothing before its first session read has answered (someone else signs in %s)",
    async (now) => {
      server.use(
        http.get(`${apiBaseUrl}/profile/`, () => new Promise<never>(() => {})),
      );
      signIn(profile, remembered);
      const watchlist = await openFilm();
      signIn(newcomer, now);

      fireEvent.click(watchlist);

      await waitFor(() => expect(window.location.reload).toHaveBeenCalled());
      expect(answers).toEqual(["PATCH by newcomer, page of 7: refused"]);
    },
  );

  it.each([remembered, provider])(
    "never shows its films under the name of someone who signs in %s while its first read is retried",
    async (now) => {
      let reads = 0;
      server.use(
        http.get(`${apiBaseUrl}/profile/`, () => {
          if (reads++ > 0) return;
          signIn(newcomer, now);
          return HttpResponse.json({}, { status: 503 });
        }),
      );
      signIn(profile, remembered);
      openTab();
      await waitFor(() => expect(window.location.reload).toHaveBeenCalled(), {
        timeout: 5000,
      });
      expect(screen.getByRole("status")).not.toHaveTextContent("newcomer");
    },
    10000,
  );

  it("saves as the person it shows while they are still the one signed in", async () => {
    signIn(profile, provider);
    const watchlist = await openFilm(profile.username);
    answers = [];
    fireEvent.click(watchlist);
    await waitFor(() =>
      expect(answers).toEqual(["PATCH by viewer, page of 7"]),
    );
    expect(window.location.reload).not.toHaveBeenCalled();
  });

  it.each([remembered, provider])(
    "reloads when a sign-out elsewhere finds someone else signed in %s",
    async (how) => {
      signIn(profile, how);
      await openFilm(profile.username);
      signIn(newcomer, how);
      await act(hearSignOutSettle);
      await waitFor(() => expect(window.location.reload).toHaveBeenCalled());
      expect(
        screen.queryByRole("button", { name: newcomer.username }),
      ).not.toBeInTheDocument();
    },
  );

  it("names no one while someone signs in, and them once they are shown", async () => {
    server.use(
      http.post(`${apiBaseUrl}/token/`, () =>
        HttpResponse.json({
          user_id: newcomer.id,
          access_token: token(undefined, newcomer.id),
        }),
      ),
    );
    function SignIn() {
      const { login } = useAuth();
      return (
        <button onClick={() => void login("newcomer", "secret", true)}>
          Sign in
        </button>
      );
    }
    render(
      <TestProviders>
        <MemoryRouter initialEntries={["/browse"]}>
          <SignIn />
          <Tab />
        </MemoryRouter>
      </TestProviders>,
    );
    await expectShown("anonymous: nobody");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await expectShown("authenticated: newcomer");
    expect(answers).toEqual(["GET by newcomer, page of nobody"]);

    await act(() => apiClient.get("/profile/"));
    expect(answers.at(-1)).toBe("GET by newcomer, page of 8");
    expect(window.location.reload).not.toHaveBeenCalled();
  });
});
