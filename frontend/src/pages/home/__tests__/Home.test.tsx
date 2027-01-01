import {
  Toaster,
  toaster,
  priorityToaster,
} from "@/components/core/chakra/toaster";
import { expectPlaceholders } from "@tests/helpers/placeholders";
import { act } from "@tests/helpers/test-renderer";
import { StrictMode, useState } from "react";
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { homeActivityQuery, homeWatchlistQuery } from "@/lib/queries";
import { beginUserChange } from "@/lib/session";
import type { components } from "@/types/api";
import { Link, Routes, Route, useLocation, useNavigate } from "react-router";
import { escapeRegExp } from "lodash";
import userEvent from "@testing-library/user-event";
import { waitFor } from "@tests/helpers/test-renderer";
import { profile } from "@tests/helpers/auth";
import {
  mockMovieSave,
  createMockCatalogueFilm,
  createMockMoviePage,
  mockReleaseDate,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { homeFilm } from "./homeFixtures";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { signOutChannel } from "@/hooks/auth/useSharedSignOut";
import { beforeEach, describe, it, expect, onTestFinished, vi } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import {
  authHandlers,
  clearBrowserAuth,
  demoProfile,
  demoToken,
  startedDemo,
  token,
} from "@tests/helpers/auth";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { gate } from "@tests/helpers/web-locks";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import Home from "@/pages/home/Home";
import { homeHandlers } from "./homeFixtures";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { connectAnnouncer } from "@/lib/announcer";

beforeEach(() => {
  beginUserChange(new QueryClient());
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
  clearBrowserAuth();
  authHandlers();
  homeHandlers();
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(hover: hover)",
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});
it("holds the loading state without a headline while the session resolves", () => {
  const pending = gate();
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      await pending.wait;
      return HttpResponse.json({}, { status: 401 });
    }),
  );
  render(
    <AuthContextProvider>
      <Home />
    </AuthContextProvider>,
  );
  expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  pending.release();
});
it("shows both public rows while renewal is failing", async () => {
  setAuthTokens(token(1));
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        retryDelay: (failure) => (failure ? 30_000 : 0),
      },
    },
  });
  onTestFinished(() => client.clear());
  server.use(
    http.post(`${apiBaseUrl}/auth/refresh`, () =>
      HttpResponse.json({ detail: "Unavailable" }, { status: 503 }),
    ),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({ title: "Now showing" }),
        ]),
      ),
    ),
    http.get(`${apiBaseUrl}/movies/upcoming`, () =>
      HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({
            title: "Coming soon",
            release_date: mockReleaseDate(7),
          }),
        ]),
      ),
    ),
  );

  render(
    <QueryClientProvider client={client}>
      <AuthContextProvider>
        <Home />
      </AuthContextProvider>
    </QueryClientProvider>,
  );

  expect(await screen.findByText("Couldn't check your sign-in.")).toBeVisible();
  expect(
    await screen.findByRole("link", { name: "Now showing" }),
  ).toBeVisible();
  expect(await screen.findByText("Coming soon")).toBeVisible();
});

it.each([
  { from: "Retry", signedIn: true },
  { from: "a film", signedIn: true },
  { from: "outside Home", signedIn: true },
  { from: "Retry", signedIn: false },
  { from: "a film", signedIn: false },
])(
  "keeps focus usable from $from when a stalled session settles (signed in: $signedIn)",
  async ({ from, signedIn }) => {
    setAuthTokens(token());
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          retryDelay: (failure) => (failure ? 30_000 : 0),
          staleTime: 5 * 60_000,
        },
      },
    });
    const profileRead = gate();
    onTestFinished(() => {
      profileRead.release();
      client.clear();
    });
    const retried = gate();
    let reads = 0;
    const catalogueSessions: boolean[] = [];
    server.use(
      http.get(`${apiBaseUrl}/movies/now-playing`, ({ request }) => {
        catalogueSessions.push(request.headers.has("authorization"));
        return HttpResponse.json(
          createMockMoviePage([
            createMockCatalogueFilm({
              tmdb_id: homeFilm.tmdb_id,
              title: homeFilm.title,
            }),
          ]),
        );
      }),
      http.get(`${apiBaseUrl}/profile/`, async () => {
        if (++reads <= 2)
          return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
        retried.release();
        await profileRead.wait;
        return signedIn
          ? HttpResponse.json(profile)
          : HttpResponse.json({ detail: "Forbidden" }, { status: 403 });
      }),
    );

    render(
      <QueryClientProvider client={client}>
        <AuthContextProvider>
          <button type="button">Outside Home</button>
          <Home />
        </AuthContextProvider>
      </QueryClientProvider>,
    );

    const section = await screen.findByRole("region", {
      name: "Popular in theaters",
    });
    const film = await within(section).findByRole("link", {
      name: homeFilm.title,
    });
    const actions = { name: `Your actions for ${homeFilm.title}` };
    expect(film).toBeVisible();
    expect(catalogueSessions).toEqual([false]);
    expect(
      within(section).queryByRole("group", actions),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Couldn't check your sign-in.")).toBeVisible();

    const user = userEvent.setup();
    const outside = screen.getByRole("button", { name: "Outside Home" });
    const retry = screen.getByRole("button", { name: "Retry" });
    await user.tab();
    expect(outside).toHaveFocus();
    await user.tab();
    expect(retry).toHaveFocus();
    await user.keyboard("{Enter}");
    await act(() => retried.wait);
    expect(retry).toHaveAttribute("aria-disabled", "true");
    expect(film).toBeVisible();

    if (from === "a film") {
      await user.tab();
      await user.tab();
      expect(film).toHaveFocus();
    } else if (from === "outside Home") {
      await user.tab({ shift: true });
      expect(outside).toHaveFocus();
    }

    await act(() => profileRead.release());
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: signedIn
        ? "Welcome, Movie"
        : "Track what you watch. Find what's next.",
    });
    expect(heading).toBeVisible();
    expect(from === "outside Home" ? outside : heading).toHaveFocus();
    expect(retry).not.toBeInTheDocument();
    if (signedIn) {
      const settled = screen.getByRole("region", {
        name: "Popular in theaters",
      });
      expect(
        await within(settled).findByRole("group", actions),
      ).toBeInTheDocument();
      expect(catalogueSessions).toEqual([false, true]);
    }
  },
);

it("composes signed-out Home in order with named sections and no card actions", async () => {
  render(
    <AuthContextProvider>
      <Home />
    </AuthContextProvider>,
  );
  await screen.findByRole("heading", {
    level: 1,
    name: "Track what you watch. Find what's next.",
  });
  await screen.findByText("Opening soon");
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(["Popular in theaters", "Most anticipated", "What you can do"]);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(
    screen
      .getAllByRole("link", { name: "See all" })
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/browse/now-playing", "/browse/upcoming"]);
  const row = screen.getByRole("region", { name: "Popular in theaters" });
  expect(
    await within(row).findByRole("img", { name: homeFilm.title }),
  ).toHaveAttribute("src", "https://image.tmdb.org/t/p/w342/test-poster.jpg");
  expect(
    within(row).queryByRole("group", { name: /^Your actions for / }),
  ).not.toBeInTheDocument();
  expect(
    within(row).queryByRole("button", { name: /^Actions for / }),
  ).not.toBeInTheDocument();
});
it("shows signed-in Home without the hero or sign-in data notice", async () => {
  setAuthTokens(token());
  render(
    <AuthContextProvider>
      <Home />
    </AuthContextProvider>,
  );
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Welcome, Movie",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Popular in theaters" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Track what you watch. Find what's next."),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(/^An account keeps your lists\./),
  ).not.toBeInTheDocument();
});
it("switches a rejected stored sign-in to the pitch", async () => {
  setAuthTokens(token());
  server.use(
    http.get(`${apiBaseUrl}/profile/`, () =>
      HttpResponse.json({ detail: "Forbidden" }, { status: 403 }),
    ),
  );
  render(
    <AuthContextProvider>
      <Home />
    </AuthContextProvider>,
  );
  expect(
    await screen.findByRole("heading", {
      name: "Track what you watch. Find what's next.",
    }),
  ).toBeInTheDocument();
});

const demoEnded = "Your demo has ended. You can start a new one.";
function Address() {
  const { pathname, search } = useLocation();
  return <output aria-label="Address">{`${pathname}${search}`}</output>;
}
/** open Home at an address, and collect what screen readers are told */
function openHome(address: string) {
  const announced: string[] = [];
  onTestFinished(
    connectAnnouncer((message) => {
      // an empty one takes back the last
      if (message) announced.push(message);
    }),
  );
  const { unmount } = renderWithRoute(
    "/",
    <AuthContextProvider>
      <Home />
      <Address />
    </AuthContextProvider>,
    { initialRoute: address },
  );
  return {
    announced,
    unmount,
    address: () => screen.getByLabelText("Address").textContent,
  };
}
/** another tab signs this account out, which leaves the page showing nobody */
async function signOutElsewhere(user: number) {
  clearBrowserAuth();
  const otherTab = new BroadcastChannel(signOutChannel);
  otherTab.postMessage({ type: "signed-out", user });
  otherTab.postMessage({ type: "settled" });
  await screen.findByRole("button", { name: "Try the demo" });
  otherTab.close();
}
it("says once, to someone signed out, that their demo has ended", async () => {
  const { announced, unmount, address } = openHome(
    `/?demo_ended=true&film=${homeFilm.tmdb_id}`,
  );
  expect(await screen.findByText(demoEnded)).toBeVisible();
  await waitFor(() => expect(address()).toBe(`/?film=${homeFilm.tmdb_id}`));
  expect(screen.getByText(demoEnded)).toBeVisible();
  expect(announced).toEqual([demoEnded]);

  // a reload opens the address it was left with
  const left = address() ?? "";
  unmount();
  const again = openHome(left);
  await screen.findByRole("heading", { level: 1 });
  expect(screen.queryByText(demoEnded)).not.toBeInTheDocument();
  expect(again.announced).toEqual([]);
});
it("drops the word of an ended demo for someone signed in, without saying it", async () => {
  setAuthTokens(token());
  const { announced, address } = openHome("/?demo_ended=true");
  await screen.findByRole("heading", { level: 1, name: "Welcome, Movie" });
  await waitFor(() => expect(address()).toBe("/"));
  expect(screen.queryByText(demoEnded)).not.toBeInTheDocument();

  // nor when they are signed out later, on the same page
  await signOutElsewhere(profile.id);
  expect(screen.getByText("The demo needs no sign-up.")).toBeVisible();
  expect(screen.queryByText(demoEnded)).not.toBeInTheDocument();
  expect(announced).toEqual([]);
});
it("doesn't say it again when a demo started from there is signed out in another tab", async () => {
  document.cookie = "csrftoken=csrf-test-token; path=/";
  server.use(
    http.post(`${apiBaseUrl}/demo/`, () => HttpResponse.json(startedDemo())),
  );
  const { announced } = openHome("/?demo_ended=true");
  expect(await screen.findByText(demoEnded)).toBeVisible();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Try the demo" }));
  await screen.findByRole("heading", { level: 1, name: "Welcome to the demo" });

  await signOutElsewhere(demoProfile.id);
  expect(screen.getByText("The demo needs no sign-up.")).toBeVisible();
  expect(screen.queryByText(demoEnded)).not.toBeInTheDocument();
  expect(announced).toEqual([demoEnded, "Making your demo…"]);
});

const savedFilm = {
  ...homeFilm,
  backdrop_path: null,
  user_movie_data: createMockUserMovieData({
    tmdb_id: homeFilm.tmdb_id,
    user_on_watchlist: true,
  }),
};
const libraryUrl = `${apiBaseUrl}/user-movie-data/movies`;
function SignInAgain() {
  const auth = useAuthContext();
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() =>
        void auth
          ?.login("viewer", "password")
          .then((result) => setDone(result.success))
      }
    >
      {done ? "Signed in again" : "Sign in again"}
    </button>
  );
}
function SignOut() {
  const auth = useAuthContext();
  return <button onClick={() => void auth?.logout()}>Sign out</button>;
}
function homeWithNavigation(strict = false) {
  const content = (
    <AuthContextProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/other" element={<SignInAgain />} />
      </Routes>
      <Link to="/other">Leave Home</Link>
      <Link to="/">Return Home</Link>
      <Toaster />
    </AuthContextProvider>
  );
  return render(strict ? <StrictMode>{content}</StrictMode> : content);
}
it.each(["Ada", ""])(
  "greets by first name, falling back to username: %s",
  async (first) => {
    setAuthTokens(token());
    server.use(
      http.get(`${apiBaseUrl}/profile/`, () =>
        HttpResponse.json({ ...profile, first_name: first }),
      ),
      http.get(libraryUrl, () =>
        HttpResponse.json(createMockMoviePage([savedFilm])),
      ),
    );
    render(
      <AuthContextProvider>
        <Home />
      </AuthContextProvider>,
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: `Welcome back, ${first || profile.username}`,
      }),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((node) => node.textContent),
    ).toEqual(["Your watchlist", "Popular in theaters", "Most anticipated"]);
    expect(
      screen.queryByText("Track what you watch. Find what's next."),
    ).not.toBeInTheDocument();
  },
);
it.each(["session", "watchlist", "viewings"])(
  "waits for the first %s read before showing signed-in Home with its row placeholders",
  async (kind) => {
    setAuthTokens(token());
    const pending = gate();
    const rows = gate();
    onTestFinished(() => {
      pending.release();
      rows.release();
    });
    server.use(
      http.get(`${apiBaseUrl}/profile/`, async () => {
        if (kind === "session") await pending.wait;
        return HttpResponse.json(profile);
      }),
      http.get(libraryUrl, async () => {
        if (kind === "watchlist") await pending.wait;
        return HttpResponse.json(createMockMoviePage([savedFilm]));
      }),
      http.get(`${apiBaseUrl}/user-movie-data/entries`, async () => {
        if (kind === "viewings") await pending.wait;
        return HttpResponse.json({
          page: 1,
          total_pages: 0,
          total_results: 0,
          results: [],
        });
      }),
      ...["now-playing", "upcoming"].map((window) =>
        http.get(`${apiBaseUrl}/movies/${window}`, async () => {
          // let the regular Home handler answer once this row's read is released
          await rows.wait;
        }),
      ),
    );
    render(
      <AuthContextProvider>
        <Home />
      </AuthContextProvider>,
    );
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(
      await screen.findByText("Loading...", {}, { timeout: 3000 }),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole("status", { name: /^Loading/ })).toBeNull();
    pending.release();
    expect(
      await screen.findByRole("heading", { name: "Welcome back, Movie" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Your watchlist" }),
    ).toBeVisible();
    for (const title of ["Popular in theaters", "Most anticipated"]) {
      const row = within(screen.getByRole("region", { name: title }));
      expectPlaceholders(row.getByRole("status", { name: `Loading ${title}` }));
    }
    rows.release();
    await screen.findByRole("link", { name: homeFilm.title });
    await screen.findByRole("link", { name: /Opening soon/ });
  },
);
it("keeps the greeting and chosen set through Retry under StrictMode, then hides the greeting on return", async () => {
  setAuthTokens(token());
  let reads = 0;
  const pending = gate();
  onTestFinished(() => pending.release());
  server.use(
    http.get(libraryUrl, async () => {
      if (++reads === 1)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 500 });
      await pending.wait;
      return HttpResponse.json(
        createMockMoviePage([
          { ...savedFilm, backdrop_path: "/saved-still.jpg" },
        ]),
      );
    }),
  );
  homeWithNavigation(true);
  expect(
    await screen.findByRole("heading", { name: "Welcome back, Movie" }),
  ).toBeInTheDocument();
  await screen.findByText("Couldn't load these films.");
  expect(reads).toBe(1);
  const watchlist = within(
    screen.getByRole("region", { name: "Your watchlist" }),
  );
  const retry = watchlist.getByRole("button", { name: "Retry" });
  const user = userEvent.setup();
  await user.click(retry);
  await waitFor(() => expect(retry).toHaveAttribute("aria-disabled", "true"));
  expect(
    screen.getByRole("heading", { name: "Welcome back, Movie" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Popular in theaters" }),
  ).toBeInTheDocument();
  pending.release();
  const leadName = new RegExp(
    `(?:^|\\s)${escapeRegExp(homeFilm.title)}(?:\\s|$)`,
  );
  const lead = await watchlist.findByRole("link", { name: leadName });
  expect(lead).toHaveAccessibleName(leadName);
  expect(within(lead).getByText("Latest addition")).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Leave Home" }));
  await user.click(screen.getByRole("link", { name: "Return Home" }));
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Home",
      hidden: true,
    }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: /Welcome back/ }),
  ).not.toBeInTheDocument();
});
it("keeps the nothing-saved line and hides the greeting on a return visit", async () => {
  setAuthTokens(token());
  homeWithNavigation();
  await screen.findByRole("heading", { name: "Welcome, Movie" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("link", { name: "Leave Home" }));
  await user.click(screen.getByRole("link", { name: "Return Home" }));
  expect(
    await screen.findByRole("heading", { name: "Home", hidden: true }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Films you add to your watchlist will show up here."),
  ).toBeInTheDocument();
});

describe("a demo", () => {
  const line =
    "Rate, log and rearrange anything you like. It's all yours until Tuesday.";
  beforeEach(() => {
    // a Monday
    vi.stubEnv("TZ", "Europe/London");
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2030-01-07T12:00Z") });
    onTestFinished(() => {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    });
    document.cookie = "csrftoken=csrf-test-token; path=/";
    server.use(
      http.get(`${apiBaseUrl}/profile/`, () =>
        HttpResponse.json({
          ...demoProfile,
          demo_ends_at: "2030-01-08T10:30:00Z",
        }),
      ),
      http.post(`${apiBaseUrl}/demo/`, () => HttpResponse.json(startedDemo())),
    );
  });
  const greeting = () =>
    screen.findByRole("heading", { level: 1, name: "Welcome to the demo" });

  it("is greeted by its own words and told its last day, on arrival only", async () => {
    setAuthTokens(demoToken());
    homeWithNavigation();
    await greeting();
    expect(screen.getByText(line)).toBeVisible();
    // it opened here, so nothing has taken the visitor's focus
    expect(document.body).toHaveFocus();

    const user = userEvent.setup();
    await user.click(screen.getByRole("link", { name: "Leave Home" }));
    await user.click(screen.getByRole("link", { name: "Return Home" }));
    await screen.findByRole("heading", { name: "Home", hidden: true });
    expect(screen.queryByText(line)).not.toBeInTheDocument();
  });

  it("started here moves focus to its greeting once that shows", async () => {
    const lists = gate();
    server.use(
      http.get(libraryUrl, async () => {
        await lists.wait;
        return HttpResponse.json(createMockMoviePage([savedFilm]));
      }),
    );
    homeWithNavigation();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Try the demo" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /demo/ }),
      ).not.toBeInTheDocument(),
    );
    expect(document.body).toHaveFocus();
    lists.release();

    expect(await greeting()).toHaveFocus();
    expect(screen.getByText(line)).toBeVisible();
  });

  it("started here leaves focus where the visitor has moved it", async () => {
    const lists = gate();
    server.use(
      http.get(libraryUrl, async () => {
        await lists.wait;
        return HttpResponse.json(createMockMoviePage([savedFilm]));
      }),
    );
    homeWithNavigation();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Try the demo" }));
    const elsewhere = screen.getByRole("link", { name: "Leave Home" });
    act(() => elsewhere.focus());
    lists.release();

    await greeting();
    expect(elsewhere).toHaveFocus();
  });
});

function BrowserBack() {
  const navigate = useNavigate();
  return <button onClick={() => void navigate(-1)}>Browser back</button>;
}

it("opens at its top on every visit and keeps its place when its own link is pressed", async () => {
  const user = userEvent.setup();
  measuredCollectionGeometry();
  render(
    <AuthContextProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/other" element={<p>Another page</p>} />
      </Routes>
      <Link to="/other">Leave Home</Link>
      <Link to="/">Go Home</Link>
      <BrowserBack />
    </AuthContextProvider>,
  );
  const settled = () =>
    screen.findByRole("heading", { name: "Popular in theaters" });
  await settled();
  await user.click(screen.getByRole("link", { name: "Leave Home" }));
  window.scrollTo(0, 600);
  await user.click(screen.getByRole("link", { name: "Go Home" }));
  await settled();
  expect(window.scrollY).toBe(0);

  window.scrollTo(0, 250);
  await user.click(screen.getByRole("link", { name: "Go Home" }));
  expect(window.scrollY).toBe(250);

  await user.click(screen.getByRole("link", { name: "Leave Home" }));
  window.scrollTo(0, 600);
  await user.click(screen.getByRole("button", { name: "Browser back" }));
  await settled();
  expect(window.scrollY).toBe(0);
});

it("holds the nothing-saved set after a first save and shows the watchlist on the next visit", async () => {
  setAuthTokens(token());
  let saved = false;
  const savedRead = gate();
  onTestFinished(() => savedRead.release());
  server.use(
    http.get(libraryUrl, async () => {
      if (saved) await savedRead.wait;
      return HttpResponse.json(createMockMoviePage(saved ? [savedFilm] : []));
    }),
    http.patch(`${apiBaseUrl}/user-movie-data/${homeFilm.tmdb_id}`, () => {
      saved = true;
      return HttpResponse.json(mockMovieSave(savedFilm.user_movie_data));
    }),
  );
  homeWithNavigation();
  await screen.findByRole("heading", { name: "Welcome, Movie" });
  const user = userEvent.setup();
  await user.click(
    within(
      await screen.findByRole("group", {
        name: `Your actions for ${homeFilm.title}`,
      }),
    ).getByRole("button", { name: "Watchlist", pressed: false }),
  );
  await screen.findByText("Added to watchlist.");
  expect(
    screen.getByText("Films you add to your watchlist will show up here."),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("region", { name: "Your watchlist" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Leave Home" }));
  await user.click(screen.getByRole("link", { name: "Return Home" }));
  expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  savedRead.release();
  const watchlist = within(
    await screen.findByRole("region", { name: "Your watchlist" }),
  );
  const row = within(await watchlist.findByRole("list"));
  expect(row.getAllByRole("article")[0]).toHaveAccessibleName(homeFilm.title);
  expect(
    screen.getByRole("heading", { name: "Home", hidden: true }),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Films you add to your watchlist will show up here."),
  ).not.toBeInTheDocument();
});
it("greets again after a real sign-in on another page changes the session generation", async () => {
  setAuthTokens(token());
  server.use(
    http.post(`${apiBaseUrl}/token/`, () =>
      HttpResponse.json({
        access_token: token(),
        user_id: 7,
        username: "viewer",
        first_name: "Movie",
      }),
    ),
  );
  homeWithNavigation();
  await screen.findByRole("heading", { name: "Welcome, Movie" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("link", { name: "Leave Home" }));
  await user.click(screen.getByRole("button", { name: "Sign in again" }));
  await screen.findByRole("button", { name: "Signed in again" });
  await user.click(screen.getByRole("link", { name: "Return Home" }));
  expect(
    await screen.findByRole("heading", { name: "Welcome, Movie" }),
  ).toBeInTheDocument();
});

it("does not choose a new user's page from the previous user's cached watchlist", async () => {
  setAuthTokens(token());
  let second = false;
  const profileRead = gate(),
    listRead = gate();
  onTestFinished(() => {
    profileRead.release();
    listRead.release();
  });
  let secondReads = 0;
  const parts = token().split(".");
  parts[1] = btoa(
    JSON.stringify({
      user_id: 8,
      token_type: "access",
      exp: Math.floor(Date.now() / 1000) + 300,
    }),
  );
  server.use(
    http.post(`${apiBaseUrl}/token/`, () => {
      second = true;
      return HttpResponse.json({
        access_token: parts.join("."),
        user_id: 8,
        username: "second",
        first_name: "Second",
      });
    }),
    http.get(`${apiBaseUrl}/profile/`, async () => {
      if (second) await profileRead.wait;
      return HttpResponse.json(
        second
          ? { ...profile, id: 8, username: "second", first_name: "Second" }
          : profile,
      );
    }),
    http.get(libraryUrl, async () => {
      if (second) {
        secondReads++;
        await listRead.wait;
      }
      return HttpResponse.json(createMockMoviePage(second ? [] : [savedFilm]));
    }),
  );
  render(
    <AuthContextProvider>
      <Home />
      <SignOut />
      <SignInAgain />
    </AuthContextProvider>,
  );
  await screen.findByRole("heading", { name: "Welcome back, Movie" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", {
    name: "Track what you watch. Find what's next.",
  });
  await user.click(screen.getByRole("button", { name: "Sign in again" }));
  profileRead.release();
  await waitFor(() => expect(secondReads).toBeGreaterThan(0));
  expect(
    screen.queryByRole("region", { name: "Your watchlist" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  listRead.release();
  expect(
    await screen.findByRole("heading", { name: "Welcome, Second" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Films you add to your watchlist will show up here."),
  ).toBeInTheDocument();
});

/** reads one of signed-in Home's lists before Home is there */
function ReadAhead({ list }: { list: "watchlist" | "viewings" }) {
  const isKnown = Boolean(useAuthContext()?.user);
  const watchlist = useQuery({
    ...homeWatchlistQuery(),
    enabled: isKnown && list === "watchlist",
  });
  const viewings = useQuery({
    ...homeActivityQuery(),
    enabled: isKnown && list === "viewings",
  });
  return watchlist.isSuccess || viewings.isSuccess ? <p>Read ahead</p> : null;
}
const viewing: components["schemas"]["ActivityEntrySchema"] = {
  id: 1,
  tmdb_id: homeFilm.tmdb_id,
  title: homeFilm.title,
  watched_on: "2026-11-14",
  rewatch: false,
  rating: null,
  review: null,
  poster_path: null,
  release_date: "1962-12-11",
};

async function openPrivateHomeRows(
  session: "provider" | "demo",
  renew: () => Response | Promise<Response> = () =>
    HttpResponse.json({ detail: "Unavailable" }, { status: 503 }),
) {
  if (session === "demo") setAuthTokens(demoToken());
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  onTestFinished(() => client.clear());
  let status = 200;
  let readAgain: (() => void) | undefined;
  server.use(
    http.post(`${apiBaseUrl}/auth/refresh`, renew),
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () =>
      HttpResponse.json({
        meta: { is_authenticated: true },
        data: { user: profile },
      }),
    ),
    http.get(libraryUrl, () => {
      readAgain?.();
      return status === 200
        ? HttpResponse.json(createMockMoviePage([savedFilm]))
        : HttpResponse.json({ detail: "Unavailable" }, { status });
    }),
    http.get(`${apiBaseUrl}/user-movie-data/entries`, () =>
      status === 200
        ? HttpResponse.json(createMockMoviePage([viewing]))
        : HttpResponse.json({ detail: "Unavailable" }, { status }),
    ),
  );
  const page = (home: boolean) => (
    <QueryClientProvider client={client}>
      <AuthContextProvider>{home ? <Home /> : null}</AuthContextProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(page(true));
  const rows = [
    { name: "Your watchlist", film: savedFilm.title },
    { name: "Recently watched", film: viewing.title },
  ];
  const expectVisible = async () => {
    for (const { name, film } of rows) {
      const region = within(await screen.findByRole("region", { name }));
      expect(await region.findByRole("link", { name: film })).toBeVisible();
      expect(region.getByRole("link", { name: "See all" })).toBeVisible();
    }
  };
  await expectVisible();
  return {
    showHome: (show: boolean) => rerender(page(show)),
    respondWith: (nextStatus: number) => {
      status = nextStatus;
    },
    anotherListRead: (release: () => void) => {
      readAgain = release;
    },
    refresh: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: homeWatchlistQuery().queryKey }),
        client.invalidateQueries({ queryKey: homeActivityQuery().queryKey }),
      ]),
    expectHidden: async (settled = true) => {
      for (const { name, film } of rows) {
        if (settled) await screen.findByRole("region", { name });
        const region = screen.queryByRole("region", { name });
        if (region) {
          const row = within(region);
          expect(
            row.queryByRole("link", { name: film }),
          ).not.toBeInTheDocument();
          expect(
            row.queryByRole("link", { name: "See all" }),
          ).not.toBeInTheDocument();
          if (settled)
            expect(
              await row.findByRole("button", { name: "Retry" }),
            ).toBeEnabled();
        }
      }
    },
    expectVisible,
  };
}

it.each([
  { session: "provider", refusal: 403 },
  { session: "demo", refusal: 401 },
] as const)(
  "keeps private rows hidden across a failed retry and a return to Home ($session)",
  async ({ session, refusal }) => {
    const rows = await openPrivateHomeRows(session);
    rows.respondWith(503);
    await act(rows.refresh);
    await rows.expectVisible();

    for (const failure of [refusal, 503]) {
      rows.respondWith(failure);
      await act(rows.refresh);
      await rows.expectHidden();
    }
    rows.showHome(false);
    rows.showHome(true);
    await rows.expectHidden();
    rows.respondWith(200);
    await act(rows.refresh);
    await rows.expectVisible();
  },
);

it("keeps an endpoint refusal while renewal waits and Home unmounts", async () => {
  const renewing = gate();
  const renewal = gate();
  onTestFinished(renewal.release);
  const rows = await openPrivateHomeRows("demo", async () => {
    renewing.release();
    await renewal.wait;
    return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
  });
  rows.respondWith(401);
  await act(async () => {
    void rows.refresh();
    await renewing.wait;
  });

  await waitFor(() => rows.expectHidden(false));
  rows.showHome(false);
  rows.respondWith(503);
  renewal.release();
  rows.showHome(true);
  await rows.expectHidden();
});

it("keeps readable rows when renewal is refused before the endpoint is reached", async () => {
  const renewal = gate();
  const rows = await openPrivateHomeRows("demo", () => {
    renewal.release();
    return HttpResponse.json({ detail: "Unavailable" }, { status: 403 });
  });
  const endpoint = vi.fn();
  rows.anotherListRead(endpoint);
  setAuthTokens(demoToken(1));
  await act(rows.refresh);
  await renewal.wait;
  expect(endpoint).not.toHaveBeenCalled();
  await rows.expectVisible();
});

it("keeps an endpoint refusal when another tab resets this account's lists", async () => {
  const rows = await openPrivateHomeRows("provider");
  rows.respondWith(403);
  await act(rows.refresh);
  await rows.expectHidden();

  const refreshed = gate();
  rows.respondWith(429);
  rows.anotherListRead(refreshed.release);
  const otherTab = new BroadcastChannel(signOutChannel);
  onTestFinished(() => otherTab.close());
  await act(async () => {
    otherTab.postMessage({ type: "settled" });
    await refreshed.wait;
  });
  await rows.expectHidden();
});

// Home chooses its page once, so a list it can't read yet must not pass for an empty one
it.each([
  { unread: "watchlist", read: "viewings", section: "Your watchlist" },
  { unread: "viewings", read: "watchlist", section: "Recently watched" },
] as const)(
  "holds signed-in Home offline until its $unread can be read",
  async ({ unread, read, section }) => {
    setAuthTokens(token());
    const viewings = unread === "viewings" ? [viewing] : [];
    server.use(
      http.get(libraryUrl, () =>
        HttpResponse.json(
          createMockMoviePage(unread === "watchlist" ? [savedFilm] : []),
        ),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/entries`, () =>
        HttpResponse.json({
          page: 1,
          total_pages: viewings.length,
          total_results: viewings.length,
          results: viewings,
        }),
      ),
    );
    onTestFinished(() => onlineManager.setOnline(true));
    const { rerender } = render(
      <AuthContextProvider>
        <ReadAhead list={read} />
      </AuthContextProvider>,
    );
    expect(await screen.findByText("Read ahead")).toBeVisible();
    act(() => onlineManager.setOnline(false));
    rerender(
      <AuthContextProvider>
        <ReadAhead list={read} />
        <Home />
      </AuthContextProvider>,
    );
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
    expect(
      await screen.findByText("Loading...", {}, { timeout: 3000 }),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    act(() => onlineManager.setOnline(true));
    // the section keeps its name when its read fails, so look for the film in it
    const films = await screen.findByRole("region", { name: section });
    expect(
      await within(films).findByRole("link", { name: homeFilm.title }),
    ).toBeVisible();
  },
);
