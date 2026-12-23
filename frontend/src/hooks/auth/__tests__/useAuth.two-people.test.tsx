import { useQuery } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router";
import { apiBaseUrl } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import AccountControl from "@/components/layout/navbar/AccountControl";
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
