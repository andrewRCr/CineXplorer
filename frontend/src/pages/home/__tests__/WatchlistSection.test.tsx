import { useState } from "react";
import { Box } from "@chakra-ui/react";
import {
  QueryClient,
  QueryClientProvider,
  useIsMutating,
  useQuery,
} from "@tanstack/react-query";
import { beforeEach, afterEach, it, expect, onTestFinished, vi } from "vitest";
import {
  render,
  screen,
  within,
  fireEvent,
  act,
  waitFor,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { apiBaseUrl } from "@/config/baseUrls";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  mockMovieSave,
  mockEntryCreate,
  createMockMovieListItem,
  createMockMoviePage,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import {
  Toaster,
  toaster,
  priorityToaster,
} from "@/components/core/chakra/toaster";
import { WatchlistSection } from "@/pages/home/WatchlistSection";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";
import Watchlist from "@/pages/user/Watchlist";
import { prepareLibrary, renderLibrary } from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { homeWindowQuery, homeWatchlistQuery } from "@/lib/queries";
import type { EntryCreateInput } from "@/services/userMovieDataService";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import Home from "@/pages/home/Home";
import { homeHandlers } from "./homeFixtures";

const movie = (id: number, { saved = true, nextUp = false } = {}) =>
  createMockMovieListItem({
    tmdb_id: id,
    title: `Film ${id}`,
    backdrop_path: null,
    user_movie_data: createMockUserMovieData({
      tmdb_id: id,
      user_on_watchlist: saved,
      user_next_up: nextUp,
    }),
  });
const filmOneName = /(?:^|\s)Film 1(?:\s|$)/;

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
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
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
});
afterEach(() =>
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  }),
);
it.each([1, 3])(
  "leads with the first film’s still and shows only the rest in a row (%s films)",
  async (count) => {
    server.use(
      http.get(`${apiBaseUrl}/user-movie-data/movies`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(Object.fromEntries(params)).toEqual({
          watchlist: "true",
          sort: "queue",
          page: "1",
          page_size: "20",
        });
        expect(request.headers.has("X-Pagination-Context")).toBe(false);
        return HttpResponse.json(
          createMockMoviePage(
            Array.from({ length: count }, (_, i) => ({
              ...movie(i + 1),
              backdrop_path: `/still-${i + 1}.jpg`,
            })),
          ),
        );
      }),
    );
    render(
      <AuthContextProvider>
        <ReadWatchlistSection />
      </AuthContextProvider>,
    );
    const region = await screen.findByRole("region", {
      name: "Your watchlist",
    });
    expect(
      await within(region).findByRole("link", { name: filmOneName }),
    ).toHaveAccessibleName(filmOneName);
    expect(
      within(region).getByRole("link", { name: "See all" }),
    ).toHaveAttribute("href", "/watchlist");
    if (count === 1) {
      expect(within(region).queryByRole("list")).not.toBeInTheDocument();
      expect(within(region).queryByRole("button")).not.toBeInTheDocument();
    } else
      expect(within(region).getAllByRole("listitem")).toHaveLength(count - 1);
  },
);
it("puts a first film without a still at the head of the ordinary-card row", async () => {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
      HttpResponse.json(
        createMockMoviePage([
          movie(1),
          { ...movie(2), backdrop_path: "/later-still.jpg" },
        ]),
      ),
    ),
  );
  render(
    <AuthContextProvider>
      <ReadWatchlistSection />
    </AuthContextProvider>,
  );
  const region = within(
    await screen.findByRole("region", { name: "Your watchlist" }),
  );
  const row = within(await region.findByRole("list"));
  expect(row.getAllByRole("article")).toEqual([
    row.getByRole("article", { name: "Film 1" }),
    row.getByRole("article", { name: "Film 2" }),
  ]);
  expect(region.getByRole("link", { name: "Film 1" })).toBe(
    row.getByRole("link", { name: "Film 1" }),
  );
});

it("keeps the large card while its still loads and retries a new path and the next film after failures", async () => {
  const first = { ...movie(1), backdrop_path: "/first-still.jpg" };
  const second = { ...movie(2), backdrop_path: "/second-still.jpg" };
  let films = [first, second];
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
      HttpResponse.json(createMockMoviePage(films)),
    ),
  );
  render(
    <AuthContextProvider>
      <Box data-testid="field-color" bg="layer-01" />
      <ReadWatchlistSection refreshable />
    </AuthContextProvider>,
  );

  const region = within(
    await screen.findByRole("region", { name: "Your watchlist" }),
  );
  const link = await region.findByRole("link", { name: filmOneName });
  const field = getComputedStyle(
    screen.getByTestId("field-color"),
  ).backgroundColor;
  expect(field).toMatch(/^rgba?\(/);
  expect(field).not.toBe("rgba(0, 0, 0, 0)");
  const panel = within(link);
  const height = getComputedStyle(link).height;
  expect(height).toMatch(/^(260|320)px$/);
  const expectFieldAndPanel = () => {
    expect(getComputedStyle(link).backgroundColor).toBe(field);
    expect(getComputedStyle(link).height).toBe(height);
    expect(panel.getByText("On your watchlist")).toBeVisible();
  };
  const expectStill = async (path: string) => {
    const image = await panel.findByAltText("");
    expect(image).toHaveAttribute(
      "src",
      `https://image.tmdb.org/t/p/w1280${path}`,
    );
    return image;
  };
  const refresh = async () => {
    await userEvent.click(
      screen.getByRole("button", { name: "Refresh watchlist" }),
    );
  };

  expectFieldAndPanel();
  const initial = await expectStill(first.backdrop_path);
  link.focus();
  fireEvent.error(initial);
  expect(initial).not.toBeInTheDocument();
  expectFieldAndPanel();
  expect(link).toHaveFocus();
  expect(region.getByRole("link", { name: filmOneName })).toBe(link);
  expect(link).toHaveAttribute("href", "/movie/1?from=home");

  const refreshed = { ...first, runtime: 125 };
  films = [refreshed, second];
  await refresh();
  expect(await panel.findByText(/125 min/)).toBeVisible();
  expect(panel.queryByAltText("")).not.toBeInTheDocument();

  films = [{ ...refreshed, backdrop_path: "/replacement.jpg" }, second];
  await refresh();
  const replacement = await expectStill("/replacement.jpg");
  fireEvent.load(replacement);
  expect(replacement).toBeInTheDocument();
  expect(region.getByRole("link", { name: filmOneName })).toBe(link);
  fireEvent.error(replacement);
  expect(replacement).not.toBeInTheDocument();

  films = [second];
  await refresh();
  expect(
    await region.findByRole("link", { name: /(?:^|\s)Film 2(?:\s|$)/ }),
  ).toBe(link);
  expect(link).toHaveAttribute("href", "/movie/2?from=home");
  const next = await expectStill(second.backdrop_path);
  fireEvent.load(next);
  expect(next).toBeInTheDocument();
  expectFieldAndPanel();
});

it("omits the bookmark only in Home's watchlist row for the same wanted film", async () => {
  const wanted = movie(2);
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
      HttpResponse.json(createMockMoviePage([movie(1), wanted])),
    ),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(createMockMoviePage([wanted])),
    ),
  );
  render(
    <AuthContextProvider>
      <ReadWatchlistSection />
      <PosterRowSection
        title="Popular in theaters"
        query={homeWindowQuery("now-playing")}
      />
    </AuthContextProvider>,
  );

  const section = within(
    await screen.findByRole("region", { name: "Your watchlist" }),
  );
  const row = within(await section.findByRole("list"));
  const card = within(row.getByRole("article", { name: "Film 2" }));
  expect(card.getAllByRole("img")).toEqual([
    card.getByRole("img", { name: "Film 2" }),
  ]);

  const theaters = within(
    await screen.findByRole("region", { name: "Popular in theaters" }),
  );
  const sameFilm = within(
    await theaters.findByRole("article", { name: "Film 2" }),
  );
  expect(
    sameFilm.getByRole("img", { name: "On your watchlist" }),
  ).toBeVisible();
});

it("leads with Next Up and keeps the remaining films in queue order", async () => {
  const firstInQueue = {
    ...movie(1, { nextUp: true }),
    backdrop_path: "/lead.jpg",
  };
  const secondInQueue = movie(2, { nextUp: true });
  const olderPoolFilm = movie(3);
  const newerPoolFilm = movie(4);
  const queueOrder = [
    firstInQueue,
    secondInQueue,
    newerPoolFilm,
    olderPoolFilm,
  ];
  const newestFirst = [
    newerPoolFilm,
    olderPoolFilm,
    secondInQueue,
    firstInQueue,
  ];
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, ({ request }) => {
      const sort = new URL(request.url).searchParams.get("sort");
      return HttpResponse.json(
        createMockMoviePage(sort === "queue" ? queueOrder : newestFirst),
      );
    }),
  );
  render(
    <AuthContextProvider>
      <ReadWatchlistSection />
    </AuthContextProvider>,
  );

  const region = await screen.findByRole("region", { name: "Your watchlist" });
  const lead = await within(region).findByRole("link", { name: filmOneName });
  expect(lead).toHaveAccessibleName(filmOneName);
  expect(lead).toHaveTextContent("Next up on your watchlist");
  const row = within(within(region).getByRole("list"));
  expect(row.getAllByRole("article")).toEqual([
    row.getByRole("article", { name: "Film 2" }),
    row.getByRole("article", { name: "Film 4" }),
    row.getByRole("article", { name: "Film 3" }),
  ]);
});
it("updates the leading film and removes saved films through real card saves", async () => {
  let ids = [1];
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
      HttpResponse.json(createMockMoviePage(ids.map((id) => movie(id)))),
    ),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(
        createMockMoviePage([movie(2, { saved: false }), movie(1)]),
      ),
    ),
    http.patch(
      `${apiBaseUrl}/user-movie-data/:id`,
      async ({ params, request }) => {
        const body = await request.json();
        const id = Number(params.id);
        const wasOnWatchlist = ids.includes(id);
        const saved =
          typeof body === "object" &&
          body !== null &&
          "user_on_watchlist" in body &&
          body.user_on_watchlist === true;
        ids = saved
          ? [id, ...ids.filter((value) => value !== id)]
          : ids.filter((value) => value !== id);
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({ tmdb_id: id, user_on_watchlist: saved }),
            { user_on_watchlist: wasOnWatchlist },
          ),
        );
      },
    ),
  );
  render(
    <AuthContextProvider>
      <ReadWatchlistSection />
      <PosterRowSection
        title="Theaters"
        query={homeWindowQuery("now-playing")}
      />
    </AuthContextProvider>,
  );
  const watchlist = within(
    await screen.findByRole("region", { name: "Your watchlist" }),
  );
  const expectLead = async (title: string) => {
    const row = within(await watchlist.findByRole("list"));
    await waitFor(() =>
      expect(row.getAllByRole("article")[0]).toHaveAccessibleName(title),
    );
  };
  await expectLead("Film 1");
  const theaters = screen.getByRole("region", { name: "Theaters" });
  const user = userEvent.setup();
  await user.click(
    within(
      await within(theaters).findByRole("group", {
        name: "Your actions for Film 2",
      }),
    ).getByRole("button", { name: "Watchlist", pressed: false }),
  );
  await expectLead("Film 2");
  const second = within(
    within(theaters).getByRole("group", { name: "Your actions for Film 2" }),
  ).getByRole("button", { name: "Watchlist", pressed: true });
  await user.click(second);
  await expectLead("Film 1");
  await user.click(
    within(
      within(theaters).getByRole("group", { name: "Your actions for Film 1" }),
    ).getByRole("button", { name: "Watchlist", pressed: true }),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("region", { name: "Your watchlist" }),
    ).not.toBeInTheDocument(),
  );
});
function WatchlistAndHome() {
  const [showHome, setShowHome] = useState(false);
  const pending = useIsMutating();
  return (
    <>
      <button onClick={() => setShowHome(true)}>Open Home</button>
      <output aria-label="Pending film saves">{pending}</output>
      {showHome ? <ReadWatchlistSection /> : <Watchlist />}
    </>
  );
}

it.each([
  { write: "a move", newLead: 2 },
  { write: "a refused move", newLead: 3 },
  { write: "a join at the end", newLead: 3 },
])(
  "shows the new Home lead when its first read overlaps $write",
  async ({ write, newLead }) => {
    prepareLibrary();
    mockViewport(1280, 800, false);
    supplyListGeometry({ x: 800 });
    const save = gate();
    const firstHome = gate();
    const homeStarted = gate();
    onTestFinished(() => {
      save.release();
      firstHome.release();
    });
    const refused = write === "a refused move";
    const join = write === "a join at the end";
    const filmId = join ? 3 : 2;
    const first = movie(1, { nextUp: !join });
    const second = movie(2, { nextUp: !join });
    const pool = movie(3);
    const ranked = movie(3, { nextUp: true });
    let films = refused ? [first, ranked, second] : [first, second, pool];
    let homeReads = 0;
    const requests: unknown[] = [];
    const url = `${apiBaseUrl}/user-movie-data`;
    server.use(
      http.get(`${url}/movies`, async ({ request }) => {
        const response = libraryMoviesResponse(request, films);
        if (
          new URL(request.url).searchParams.get("sort") === "queue" &&
          ++homeReads === 1
        ) {
          homeStarted.release();
          await firstHome.wait;
        }
        return response;
      }),
      http.put(`${url}/${filmId}/place`, async ({ request }) => {
        requests.push(await request.json());
        await save.wait;
        if (refused) {
          films = [
            // another tab removed the moved film and reordered the remaining ones
            ranked,
            first,
            movie(2, { saved: false }),
          ];
          return HttpResponse.json(
            { detail: "The film has left the list." },
            { status: 409 },
          );
        }
        films = [second, first, pool];
        return HttpResponse.json(second.user_movie_data);
      }),
      http.patch(`${url}/${filmId}`, async ({ request }) => {
        requests.push(await request.json());
        await save.wait;
        films = [ranked, first, second];
        return HttpResponse.json(
          mockMovieSave(ranked.user_movie_data!, pool.user_movie_data),
        );
      }),
    );

    renderLibrary(<WatchlistAndHome />);
    const list = await screen.findByRole("region", {
      name: join ? "Rest of your watchlist" : "Next Up",
    });
    const user = userEvent.setup();
    let inBar = false;
    if (join) {
      const card = await within(list).findByRole("article", {
        name: `Film ${filmId}`,
      });
      const add = within(card).getByRole("button", {
        name: `Add Film ${filmId} to Next Up`,
      });
      const bar = within(card).getByRole("group", {
        name: `Your actions for Film ${filmId}`,
      });
      inBar = bar.contains(add);
      await user.hover(card);
      await user.click(add);
    } else {
      await user.click(
        await within(list).findByRole("button", {
          name: `Place of Film ${filmId} in Next Up: ${refused ? 3 : 2}`,
        }),
      );
      const field = within(list).getByRole("textbox", {
        name: `Place of Film ${filmId} in Next Up`,
      });
      await user.clear(field);
      await user.type(field, "1{Enter}");
    }
    await waitFor(() =>
      expect(requests).toEqual([
        join
          ? {
              user_next_up: true,
              time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            }
          : { list: "next_up", position: 1 },
      ]),
    );
    await user.click(screen.getByRole("button", { name: "Open Home" }));
    await homeStarted.wait;
    save.release();
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Pending film saves" }),
      ).toHaveTextContent("0"),
    );
    firstHome.release();

    const home = within(
      await screen.findByRole("region", { name: "Your watchlist" }),
    );
    const row = within(await home.findByRole("list"));
    expect(row.getAllByRole("article")[0]).toHaveAccessibleName(
      `Film ${newLead}`,
    );
    expect(homeReads).toBe(2);
    expect(inBar).toBe(false);
  },
);

it("shows a section failure without the global error toast", async () => {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
      HttpResponse.json({ detail: "Unavailable" }, { status: 500 }),
    ),
  );
  render(
    <AuthContextProvider>
      <ReadWatchlistSection />
      <Toaster />
    </AuthContextProvider>,
  );
  expect(
    await screen.findByText("Couldn't load these films."),
  ).toBeInTheDocument();
  expect(screen.queryByText("Server error")).not.toBeInTheDocument();
});

function ReadWatchlistSection({
  refreshable = false,
}: {
  refreshable?: boolean;
}) {
  const result = useQuery(homeWatchlistQuery());
  return (
    <>
      {refreshable && (
        <button onClick={() => void result.refetch()}>Refresh watchlist</button>
      )}
      <WatchlistSection result={result} />
    </>
  );
}

it("uses the measured row count for watchlist loading placeholders", async () => {
  mockViewport(332, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(316);
  const pending = gate();
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, async () => {
      await pending.wait;
      return HttpResponse.json(
        createMockMoviePage([movie(1), movie(2), movie(3)]),
      );
    }),
  );
  try {
    render(
      <AuthContextProvider>
        <ReadWatchlistSection />
      </AuthContextProvider>,
    );
    const status = await screen.findByRole("status");
    expect(
      within(status).getAllByRole("listitem", { hidden: true }),
    ).toHaveLength(1);
    pending.release();
    const region = screen.getByRole("region", { name: "Your watchlist" });
    const row = within(await within(region).findByRole("list"));
    expect(row.getAllByRole("article")[0]).toHaveAccessibleName("Film 1");
    expect(row.getAllByRole("listitem")).toHaveLength(3);
  } finally {
    pending.release();
    vi.restoreAllMocks();
  }
});

const still = (id: number) => ({ ...movie(id), backdrop_path: `/${id}.jpg` });

function visitHomeWatchlist(
  initial: ReturnType<typeof movie>[],
  waitForUpdate?: Promise<void>,
) {
  homeHandlers();
  let films = initial;
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, async () => {
      if (films !== initial) await waitForUpdate;
      return HttpResponse.json(createMockMoviePage(films));
    }),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(createMockMoviePage([movie(1)])),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AuthContextProvider>
        <EntryDialogHost>
          <Home />
          <button>Elsewhere on Home</button>
        </EntryDialogHost>
      </AuthContextProvider>
    </QueryClientProvider>,
  );
  return {
    user: userEvent.setup(),
    setFilms(next: typeof films) {
      films = next;
    },
    async refresh() {
      await act(async () => {
        await client.refetchQueries({
          queryKey: homeWatchlistQuery().queryKey,
        });
      });
    },
  };
}

const homeWatchlist = () =>
  screen.findByRole("region", { name: "Your watchlist" });
const rowCard = (region: HTMLElement, id: number) =>
  within(region).getByRole("article", { name: `Film ${id}` });
const filmLink = (region: HTMLElement, id: number) =>
  within(region).getByRole("link", {
    name: new RegExp(`(?:^|\\s)Film ${id}(?:\\s|$)`),
  });

const removalCases = [
  {
    destination: "the next film's control",
    initial: [movie(1), movie(2), movie(3)],
    next: [movie(2), movie(3)],
    removed: 1,
    target: 2,
    control: true,
  },
  {
    destination: "the previous film's control",
    initial: [movie(1), movie(2)],
    next: [movie(1)],
    removed: 2,
    target: 1,
    control: true,
  },
  {
    destination: "the new large card's link",
    initial: [movie(1), still(2), movie(3)],
    next: [still(2), movie(3)],
    removed: 1,
    target: 2,
    control: false,
  },
  {
    destination: "the first replacement film's link",
    initial: [movie(1), movie(2)],
    next: [movie(3), still(4)],
    removed: 1,
    target: 3,
    control: false,
  },
  {
    destination: "the first replacement film's large link",
    initial: [movie(1), movie(2)],
    next: [still(3), movie(4)],
    removed: 1,
    target: 3,
    control: false,
  },
  {
    destination: "Home's main heading",
    initial: [movie(1)],
    next: [],
    removed: 1,
    target: null,
    control: false,
  },
];

function removalTarget(
  region: HTMLElement,
  target: number | null,
  control?: string,
) {
  if (target === null) return screen.getByRole("heading", { level: 1 });
  if (control)
    return within(rowCard(region, target)).getByRole("button", {
      name: control,
    });
  return filmLink(region, target);
}

function markWatched(id: number, saved: () => void | Promise<void>) {
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/${id}`, async () => {
      await saved();
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({
            tmdb_id: id,
            user_watched: true,
            user_on_watchlist: false,
          }),
          { user_on_watchlist: true },
        ),
      );
    }),
  );
}

it.each(removalCases)(
  "focuses $destination after marking a film watched",
  async ({ initial, next, removed, target, control }) => {
    const home = visitHomeWatchlist(initial);
    markWatched(removed, () => home.setFilms(next));
    const region = await homeWatchlist();
    const card = rowCard(region, removed);
    await home.user.click(
      within(card).getByRole("button", { name: "Watched" }),
    );
    await waitFor(() => expect(card).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        removalTarget(region, target, control ? "Watched" : undefined),
      ).toHaveFocus(),
    );
  },
);

it("closes a removed film's menu and focuses the next film's menu button", async () => {
  mockViewport(390, 800, true);
  const home = visitHomeWatchlist([movie(1), movie(2)]);
  markWatched(1, () => home.setFilms([movie(2)]));
  const region = await homeWatchlist();
  await home.user.click(
    within(region).getByRole("button", { name: "Actions for Film 1" }),
  );
  const menu = await screen.findByRole("menu");
  await home.user.click(
    within(menu).getByRole("menuitemcheckbox", { name: "Watched" }),
  );
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  expect(
    within(region).getByRole("button", { name: "Actions for Film 2" }),
  ).toHaveFocus();
});

function answerLog(id: number, saved: () => void | Promise<void>) {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/${id}/entries`, () =>
      HttpResponse.json({ record: movie(id).user_movie_data, entries: [] }),
    ),
    http.post<never, EntryCreateInput>(
      `${apiBaseUrl}/user-movie-data/${id}/entries`,
      async ({ request }) => {
        const data = await request.json();
        await saved();
        return HttpResponse.json(
          mockEntryCreate(
            {
              entry: {
                id: 7,
                tmdb_id: id,
                watched_on: data.watched_on ?? null,
                rating: null,
                review: null,
                rewatch: false,
              },
              record: createMockUserMovieData({
                tmdb_id: id,
                user_watched: true,
                user_on_watchlist: false,
                has_entries: true,
                last_logged_on: data.watched_on,
              }),
            },
            { user_on_watchlist: true },
          ),
          { status: 201 },
        );
      },
    ),
  );
}

const logButton = (card: HTMLElement) =>
  within(card).getByRole("button", { name: "Review or log" });
const logDialog = { name: "Review or log" };

it.each(
  removalCases.flatMap((scenario) => [
    { ...scenario, timing: "before" },
    { ...scenario, timing: "after" },
  ]),
)(
  "focuses $destination when the watchlist refreshes $timing Log closes",
  async ({ initial, next, removed, target, control, timing }) => {
    const write = gate();
    const written = gate();
    const read = gate();
    const home = visitHomeWatchlist(
      initial,
      timing === "after" ? read.wait : undefined,
    );
    onTestFinished(() => {
      write.release();
      read.release();
    });
    answerLog(removed, async () => {
      home.setFilms(next);
      written.release();
      if (timing === "before") await write.wait;
    });
    const region = await homeWatchlist();
    const card = rowCard(region, removed);
    const opener = logButton(card);
    await home.user.click(opener);
    const dialog = await screen.findByRole("dialog", logDialog);
    const save = within(dialog).getByRole("button", { name: "Save" });
    await waitFor(() => expect(save).toBeEnabled());
    await home.user.click(save);
    await written.wait;

    if (timing === "before") {
      const cancel = within(dialog).getByRole("button", { name: "Cancel" });
      cancel.focus();
      await home.refresh();
      await waitFor(() => expect(card).not.toBeInTheDocument());
      expect(dialog).toBeVisible();
      expect(cancel).toHaveFocus();
      write.release();
    } else {
      await waitFor(() =>
        expect(screen.queryByRole("dialog", logDialog)).not.toBeInTheDocument(),
      );
      await waitFor(() => expect(opener).toHaveFocus());
      read.release();
    }

    await waitFor(() => expect(card).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        removalTarget(region, target, control ? "Review or log" : undefined),
      ).toHaveFocus(),
    );
  },
);

it.each(["another control", "the same film in another section"])(
  "keeps the visitor's focus on %s when a late refresh removes the watched film",
  async (destination) => {
    const home = visitHomeWatchlist([movie(1), movie(2)]);
    const write = gate();
    onTestFinished(() => write.release());
    markWatched(1, async () => {
      await write.wait;
      home.setFilms([movie(2)]);
    });
    const region = await homeWatchlist();
    const card = rowCard(region, 1);
    await home.user.click(
      within(card).getByRole("button", { name: "Watched" }),
    );
    const elsewhere =
      destination === "another control"
        ? screen.getByRole("button", { name: "Elsewhere on Home" })
        : filmLink(
            await screen.findByRole("region", { name: "Popular in theaters" }),
            1,
          );
    elsewhere.focus();
    expect(elsewhere).toHaveFocus();
    write.release();
    await waitFor(() => expect(card).not.toBeInTheDocument());
    expect(elsewhere).toHaveFocus();
  },
);

it.each(["large card", "row"])(
  "follows a focused film to its link when it moves to the %s",
  async (destination) => {
    const promote = destination === "large card";
    const home = visitHomeWatchlist([promote ? movie(1) : still(1), movie(2)]);
    const region = await homeWatchlist();
    if (promote) logButton(rowCard(region, 1)).focus();
    else filmLink(region, 1).focus();
    home.setFilms([promote ? still(1) : movie(1), movie(2)]);
    await home.refresh();
    await waitFor(() =>
      expect(within(region).getAllByRole("listitem")).toHaveLength(
        promote ? 1 : 2,
      ),
    );
    expect(filmLink(region, 1)).toHaveFocus();
  },
);

it("returns focus to the large card's link when its film moved while Log was open", async () => {
  const home = visitHomeWatchlist([movie(1), movie(2)]);
  answerLog(1, () => {});
  const region = await homeWatchlist();
  const card = rowCard(region, 1);
  await home.user.click(logButton(card));
  const dialog = await screen.findByRole("dialog", logDialog);
  const save = within(dialog).getByRole("button", { name: "Save" });
  await waitFor(() => expect(save).toBeEnabled());
  const cancel = within(dialog).getByRole("button", { name: "Cancel" });
  cancel.focus();
  home.setFilms([still(1), movie(2)]);
  await home.refresh();
  await waitFor(() => expect(card).not.toBeInTheDocument());
  expect(cancel).toHaveFocus();
  await home.user.click(cancel);
  await waitFor(() => expect(filmLink(region, 1)).toHaveFocus());
});

it("returns Log focus to the next film in the order just before removal", async () => {
  const home = visitHomeWatchlist([movie(1), movie(3)]);
  answerLog(1, () => {});
  const region = await homeWatchlist();
  const card = rowCard(region, 1);
  await home.user.click(logButton(card));
  const dialog = await screen.findByRole("dialog", logDialog);
  home.setFilms([movie(1), movie(2), movie(3)]);
  await home.refresh();
  await within(region).findByRole("article", { name: "Film 2", hidden: true });

  home.setFilms([movie(2), movie(3)]);
  await home.refresh();
  await waitFor(() => expect(card).not.toBeInTheDocument());
  await home.user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(logButton(rowCard(region, 2))).toHaveFocus());
});
