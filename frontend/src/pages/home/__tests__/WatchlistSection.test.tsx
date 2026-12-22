import { useState } from "react";
import { Box } from "@chakra-ui/react";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { it, expect, onTestFinished, vi } from "vitest";
import {
  render,
  screen,
  within,
  fireEvent,
  waitFor,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  mockMovieSave,
  createMockCatalogueFilm,
  createMockMoviePage,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster } from "@/components/core/chakra/toaster";
import { WatchlistSection } from "@/pages/home/WatchlistSection";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";
import Watchlist from "@/pages/user/Watchlist";
import { prepareLibrary, renderLibrary } from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { homeWindowQuery, homeWatchlistQuery } from "@/lib/queries";
import { movie, prepareWatchlistTests } from "./watchlistSectionTestSupport";

const filmOneName = /(?:^|\s)Film 1(?:\s|$)/;

prepareWatchlistTests();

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
    expect(panel.getByText("Latest addition")).toBeVisible();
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
      HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({
            tmdb_id: wanted.tmdb_id,
            title: wanted.title,
            user_movie_data: wanted.user_movie_data,
          }),
        ]),
      ),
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
  expect(within(lead).getByText("Next up")).toBeVisible();
  const row = within(within(region).getByRole("list"));
  expect(row.getAllByRole("article")).toEqual([
    row.getByRole("article", { name: "Film 2" }),
    row.getByRole("article", { name: "Film 4" }),
    row.getByRole("article", { name: "Film 3" }),
  ]);
});
/** Home's watchlist above a row of films in theaters, whose saves the list answers with */
async function visitAboveTheaters(
  listed: number[],
  inTheaters: number[],
  readAgain: Promise<void> = Promise.resolve(),
) {
  let ids = listed;
  const list = () =>
    createMockMoviePage(ids.map((id) => movie(id, { saved: true })));
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, async () => {
      if (ids !== listed) await readAgain;
      return HttpResponse.json(list());
    }),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(
        createMockMoviePage(
          inTheaters
            .map((id) => movie(id, { saved: listed.includes(id) }))
            .map(({ tmdb_id, title, user_movie_data }) =>
              createMockCatalogueFilm({ tmdb_id, title, user_movie_data }),
            ),
        ),
      ),
    ),
    http.patch(
      `${apiBaseUrl}/user-movie-data/:id`,
      async ({ params, request }) => {
        const body = await request.json();
        const id = Number(params.id);
        const wasSaved = ids.includes(id);
        const saved =
          typeof body === "object" &&
          body !== null &&
          "user_on_watchlist" in body &&
          body.user_on_watchlist === true;
        const others = ids.filter((value) => value !== id);
        ids = saved ? [id, ...others] : others;
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({ tmdb_id: id, user_on_watchlist: saved }),
            { user_on_watchlist: wasSaved },
          ),
        );
      },
    ),
  );
  function Visit() {
    const [away, setAway] = useState(false);
    return (
      <AuthContextProvider>
        <Toaster />
        <button onClick={() => setAway((value) => !value)}>
          {away ? "Return Home" : "Leave Home"}
        </button>
        {!away && (
          <>
            <ReadWatchlistSection />
            <PosterRowSection
              title="Theaters"
              query={homeWindowQuery("now-playing")}
            />
          </>
        )}
      </AuthContextProvider>
    );
  }
  render(<Visit />);
  const user = userEvent.setup();
  const pressWatchlist = async (section: string, id: number) => {
    const region = await screen.findByRole("region", { name: section });
    await user.click(
      within(
        await within(region).findByRole("group", {
          name: `Your actions for Film ${id}`,
        }),
      ).getByRole("button", { name: "Watchlist" }),
    );
  };
  const watchlist = () => {
    const region = screen.queryByRole("region", { name: "Your watchlist" });
    return region
      ? within(region)
          .getAllByRole("article")
          .map((card) => card.getAttribute("aria-label"))
      : [];
  };
  await waitFor(() => expect(watchlist()).toHaveLength(listed.length));
  return {
    user,
    pressWatchlist,
    watchlist,
    async returnHome() {
      await user.click(screen.getByRole("button", { name: "Leave Home" }));
      await user.click(screen.getByRole("button", { name: "Return Home" }));
    },
  };
}

const expectRead = (films: string) =>
  waitFor(() =>
    expect(screen.getByTestId("watchlist-as-read")).toHaveTextContent(films),
  );

it("stays as it was while films further down are marked, and has caught up on the next visit", async () => {
  const home = await visitAboveTheaters([1, 3], [2, 3]);
  await home.pressWatchlist("Theaters", 2);
  await expectRead("Film 2, Film 1, Film 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  await home.pressWatchlist("Theaters", 3);
  await expectRead("Film 2, Film 1");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  await home.returnHome();
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 2", "Film 1"]));
});

it("stays away while its first film is added further down, until the next visit", async () => {
  const home = await visitAboveTheaters([], [2]);
  await home.pressWatchlist("Theaters", 2);
  await expectRead("Film 2");
  expect(home.watchlist()).toEqual([]);
  await home.returnHome();
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 2"]));
});

it("lets a film go as it is marked there, and takes it back on Undo", async () => {
  const home = await visitAboveTheaters([1, 3], [2]);
  await home.pressWatchlist("Your watchlist", 1);
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 3"]));
  await home.user.click(await screen.findByRole("button", { name: "Undo" }));
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 1", "Film 3"]));
});

it("goes when its last film is marked there", async () => {
  const home = await visitAboveTheaters([1], [2]);
  await home.pressWatchlist("Your watchlist", 1);
  await waitFor(() => expect(home.watchlist()).toEqual([]));
});

it("lets a film go that was marked there just before one further down", async () => {
  const read = gate();
  onTestFinished(() => read.release());
  const home = await visitAboveTheaters([1, 3], [2], read.wait);
  await home.pressWatchlist("Your watchlist", 1);
  await screen.findByText("Removed from watchlist");
  await home.pressWatchlist("Theaters", 2);
  await screen.findByText("Added to watchlist");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  read.release();
  await waitFor(() => expect(home.watchlist()).not.toContain("Film 1"));
});

it("keeps its films when they can't be read again after a mark further down", async () => {
  const home = await visitAboveTheaters([1], [2]);
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
      HttpResponse.json({ detail: "Unavailable" }, { status: 503 }),
    ),
  );
  await home.pressWatchlist("Theaters", 2);
  await expectRead("failed");
  expect(home.watchlist()).toEqual(["Film 1"]);
  expect(
    screen.queryByRole("button", { name: "Retry" }),
  ).not.toBeInTheDocument();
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
      <p data-testid="watchlist-as-read">
        {result.isError
          ? "failed"
          : result.data?.results?.map(({ title }) => title).join(", ")}
      </p>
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
