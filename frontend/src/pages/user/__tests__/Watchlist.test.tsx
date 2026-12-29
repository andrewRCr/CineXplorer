import useAuthContext from "@/hooks/auth/useAuthContext";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { toaster, Toaster } from "@/components/core/chakra/toaster";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import {
  onlineManager,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import {
  renderWithRoutes,
  type RenderWithRoutesOptions,
} from "@tests/helpers/test-renderer-with-routes";
import {
  expectLoadingCards,
  prepareLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { expectResolvedColor, styleSystem } from "@tests/helpers/theme-styles";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { libraryPagesQuery, orderedMovieListQuery } from "@/lib/queries";
import { gate } from "@tests/helpers/web-locks";
import type { MovieListItem } from "@/types/movie";
import Watchlist from "../Watchlist";

const url = `${apiBaseUrl}/user-movie-data/movies`;
beforeEach(prepareLibrary);
afterEach(() => {
  onlineManager.setOnline(true);
  clearBrowserAuth();
  act(() => toaster.remove());
});
function AuthStatus() {
  return (
    <output aria-label="Sign-in status">{useAuthContext()?.status}</output>
  );
}
function Location() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="Location">
        {location.pathname}
        {location.search}
      </output>
      <button onClick={() => void navigate(-1)}>Browser back</button>
    </>
  );
}
function NextUpReadStatus() {
  const { status, fetchStatus } = useQuery({
    ...orderedMovieListQuery("next_up"),
    enabled: false,
  });
  return (
    <>
      <output aria-label="Next Up read">{status}</output>
      <output aria-label="Next Up network">{fetchStatus}</output>
    </>
  );
}
function PoolReadStatus() {
  const { status } = useInfiniteQuery({
    ...libraryPagesQuery({
      watchlist: true,
      next_up: false,
      sort: "added",
      direction: "desc",
    }),
    enabled: false,
  });
  return <output aria-label="Watchlist pool read">{status}</output>;
}
function page(
  entry = "/watchlist",
  observeReads = false,
  system?: RenderWithRoutesOptions["system"],
) {
  return renderWithRoutes(
    [
      {
        path: "/watchlist",
        element: (
          <AuthContextProvider>
            <AuthStatus />
            <Watchlist />
            {observeReads && (
              <>
                <NextUpReadStatus />
                <PoolReadStatus />
              </>
            )}
            <Toaster />
            <Location />
          </AuthContextProvider>
        ),
      },
      { path: "/browse", element: <h1>Catalog</h1> },
    ],
    { initialEntries: ["/browse", entry], system },
  );
}
const sorts = [
  ["Date added: newest", "added", "desc", ""],
  ["Date added: oldest", "added", "asc", "?direction=asc"],
  ["Title: A–Z", "title", "asc", "?sort=title&direction=asc"],
  ["Title: Z–A", "title", "desc", "?sort=title"],
  ["Release date: newest", "release", "desc", "?sort=release"],
  ["Release date: oldest", "release", "asc", "?sort=release&direction=asc"],
] as const;
function rankedFilm(id: number) {
  const movie = storedFilm(id);
  movie.user_movie_data = createMockUserMovieData({
    ...movie.user_movie_data,
    user_next_up: true,
  });
  return movie;
}
function answerMovies(...movies: MovieListItem[]) {
  server.use(
    http.get(url, ({ request }) => libraryMoviesResponse(request, movies)),
  );
}
function watchlistRead(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("next_up") === "true" && params.get("sort") === "place")
    return "nextUp";
  if (
    params.get("watchlist") === "true" &&
    params.get("next_up") === "false" &&
    params.get("sort") === "added"
  )
    return "pool";
  return undefined;
}
const unavailable = () =>
  HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
function answerSort() {
  server.use(
    http.get(url, ({ request }) => {
      const params = new URL(request.url).searchParams;
      if (params.get("next_up") === "true")
        return libraryMoviesResponse(request, []);
      expect(params.get("watchlist")).toBe("true");
      expect(params.get("page_size")).toBe("100");
      const movie = storedFilm(1);
      movie.title = `${params.get("sort")}/${params.get("direction")}`;
      return libraryMoviesResponse(request, [movie]);
    }),
  );
}
it.each(sorts)(
  "reads %s and keeps its sort in the address",
  async (label, sort, direction, query) => {
    answerSort();
    page();
    await screen.findAllByRole("link", { name: "added/desc" });
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: "Sort by" }));
    await user.click(await screen.findByRole("option", { name: label }));
    expect(
      (await screen.findAllByRole("link", { name: `${sort}/${direction}` }))[0],
    ).toBeVisible();
    expect(screen.getByLabelText("Location")).toHaveTextContent(
      `/watchlist${query}`,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Watchlist" }),
    ).toBeVisible();
  },
);
it.each(["?sort=popularity", "?direction=sideways", "?sort=rating"])(
  "corrects an unsupported sort %s by replacing history",
  async (query) => {
    answerSort();
    page(`/watchlist${query}`);
    await screen.findAllByRole("link", { name: "added/desc" });
    await waitFor(() =>
      expect(screen.getByLabelText("Location")).toHaveTextContent(
        /^\/watchlist$/,
      ),
    );
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Browser back" }));
    expect(screen.getByRole("heading", { name: "Catalog" })).toBeVisible();
  },
);
it("replaces history for every sort choice", async () => {
  answerSort();
  page();
  const user = userEvent.setup();
  await screen.findAllByRole("link", { name: "added/desc" });
  for (const name of ["Title: A–Z", "Release date: newest"]) {
    await user.click(screen.getByRole("combobox", { name: "Sort by" }));
    await user.click(await screen.findByRole("option", { name }));
  }
  await user.click(screen.getByRole("button", { name: "Browser back" }));
  expect(screen.getByRole("heading", { name: "Catalog" })).toBeVisible();
});
it("offers Explore films on an empty watchlist", async () => {
  answerMovies();
  page();
  expect(await screen.findByText("Your watchlist is empty")).toBeVisible();
  expect(screen.getByRole("link", { name: "Explore films" })).toHaveAttribute(
    "href",
    "/browse",
  );
});
it("offers Retry for the pool alone while Next Up shows its film", async () => {
  let failed = true;
  const movies = [rankedFilm(2), storedFilm(1)];
  server.use(
    http.get(url, ({ request }) =>
      failed && new URL(request.url).searchParams.get("next_up") === "false"
        ? HttpResponse.json({ detail: "Unavailable" }, { status: 503 })
        : libraryMoviesResponse(request, movies),
    ),
  );
  page();
  expect(
    await screen.findByText("Couldn't load your watchlist."),
  ).toBeVisible();
  const nextUp = await screen.findByRole("region", { name: "Next Up" });
  expect(within(nextUp).getByRole("article", { name: "Film 2" })).toBeVisible();
  // the toast mounts hidden and shows a frame later
  await waitFor(() =>
    expect(screen.getByText("Something went wrong.")).toBeVisible(),
  );
  failed = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
});
it("focuses the Watchlist heading after removing its last film", async () => {
  let present = true;
  server.use(
    http.get(url, ({ request }) =>
      libraryMoviesResponse(request, present ? [storedFilm(1)] : []),
    ),
    http.patch(`${apiBaseUrl}/user-movie-data/1`, () => {
      present = false;
      const previous = storedFilm(1).user_movie_data;
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({ ...previous, user_on_watchlist: false }),
          previous,
        ),
      );
    }),
  );
  page();
  await screen.findAllByRole("link", { name: "Film 1" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Actions for Film 1" }));
  await user.click(screen.getByRole("menuitemcheckbox", { name: "Watchlist" }));
  expect(await screen.findByText("Your watchlist is empty")).toBeVisible();
  expect(screen.queryAllByRole("link", { name: "Film 1" })).toHaveLength(0);
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Watchlist", level: 1 }),
    ).toHaveFocus(),
  );
});

it("opens films with the Watchlist source and sort", async () => {
  answerMovies(storedFilm(1));
  page("/watchlist?sort=title");
  const link = await screen.findByRole("link", { name: "Film 1" });
  const destination = new URL(
    link.getAttribute("href") ?? "",
    "http://localhost",
  );
  expect(destination.pathname).toBe("/movie/1");
  expect(Object.fromEntries(destination.searchParams)).toEqual({
    from: "watchlist",
    sort: "title",
  });
});

it("makes neither the Next Up nor the pool read for a signed-out visitor", async () => {
  clearBrowserAuth();
  let reads = 0;
  server.use(
    http.get(url, ({ request }) => {
      reads++;
      return libraryMoviesResponse(request, []);
    }),
  );
  page();
  await waitFor(() =>
    expect(screen.getByLabelText("Sign-in status")).toHaveTextContent(
      "anonymous",
    ),
  );
  expect(reads).toBe(0);
});

it("shows a ranked film above the pool without repeating it in the grid", async () => {
  answerMovies(rankedFilm(2), storedFilm(1));
  page();
  const grid = await screen.findByRole("grid", { name: "Films" });
  await within(grid).findByRole("article", { name: "Film 1" });
  expect(
    within(grid).queryByRole("article", { name: "Film 2" }),
  ).not.toBeInTheDocument();
  const row = await screen.findByRole("region", { name: "Next Up" });
  expect(
    within(row).getByRole("heading", { level: 2, name: "Next Up" }),
  ).toBeVisible();
  expect(within(row).getByRole("article", { name: "Film 2" })).toBeVisible();
  const separator = screen.getByRole("separator");
  expect(row.compareDocumentPosition(separator)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(separator.compareDocumentPosition(grid)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
});

it("omits the bookmark in the Watchlist grid and shows a gold eye for a film wanted again", async () => {
  const wanted = storedFilm(1);
  const wantedAgain = storedFilm(2);
  answerMovies(
    {
      ...wanted,
      user_movie_data: createMockUserMovieData({
        tmdb_id: wanted.tmdb_id,
        user_on_watchlist: true,
      }),
    },
    {
      ...wantedAgain,
      user_movie_data: createMockUserMovieData({
        tmdb_id: wantedAgain.tmdb_id,
        user_on_watchlist: true,
        user_watched: true,
      }),
    },
  );
  page("/watchlist", false, styleSystem);

  const grid = within(await screen.findByRole("grid", { name: "Films" }));
  const first = within(
    await grid.findByRole("article", { name: wanted.title }),
  );
  expect(first.getAllByRole("img")).toEqual([
    first.getByRole("img", { name: wanted.title }),
  ]);
  const second = within(grid.getByRole("article", { name: wantedAgain.title }));
  const eye = second.getByRole("img", { name: "Watched" });
  expect(second.getAllByRole("img")).toEqual([
    second.getByRole("img", { name: wantedAgain.title }),
    eye,
  ]);
  expectResolvedColor(eye, "color", "var(--chakra-colors-imdb-gold)");
  expect(getComputedStyle(eye).width).toBe("14px");
  expect(getComputedStyle(eye).height).toBe("14px");
});

it("leaves out the Next Up row when no film is ranked", async () => {
  answerMovies(storedFilm(1));
  page("/watchlist", true);
  await screen.findByRole("article", { name: "Film 1" });
  await waitFor(() =>
    expect(screen.getByLabelText("Next Up read")).toHaveTextContent("success"),
  );
  expect(
    within(screen.getByRole("region", { name: "Next Up" })).queryByRole("list"),
  ).not.toBeInTheDocument();
});

it("shows Next Up above the pool's loading view when Next Up answers first", async () => {
  const held = { nextUp: gate(), pool: gate() };
  const started = { nextUp: gate(), pool: gate() };
  const movies = [rankedFilm(2), storedFilm(1)];
  server.use(
    http.get(url, async ({ request }) => {
      const read = watchlistRead(request);
      if (read) {
        started[read].release();
        await held[read].wait;
      }
      return libraryMoviesResponse(request, movies);
    }),
  );
  page();
  try {
    await act(async () => {
      await Promise.all([started.nextUp.wait, started.pool.wait]);
    });
    expect(screen.getByRole("heading", { name: "Watchlist" })).toBeVisible();
    expectLoadingCards();

    held.nextUp.release();
    const row = await screen.findByRole("region", { name: "Next Up" });
    await within(row).findByRole("article", { name: "Film 2" });
    const skeleton = expectLoadingCards();
    expect(row.compareDocumentPosition(skeleton)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  } finally {
    held.nextUp.release();
    held.pool.release();
  }
  const grid = await screen.findByRole("grid", { name: "Films" });
  expect(
    await within(grid).findByRole("article", { name: "Film 1" }),
  ).toBeVisible();
});

it("waits offline for an unread Watchlist sort and reads it once when online", async () => {
  const sortedReads: string[] = [];
  const films = [rankedFilm(2), storedFilm(1)];
  server.use(
    http.get(url, ({ request }) => {
      const sort = new URL(request.url).searchParams.get("sort");
      if (sort === "title") sortedReads.push(sort);
      return libraryMoviesResponse(
        request,
        sort === "title" ? [storedFilm(3)] : films,
      );
    }),
  );
  page();
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
  const user = userEvent.setup();
  onlineManager.setOnline(false);
  await user.click(screen.getByRole("combobox", { name: "Sort by" }));
  await user.click(await screen.findByRole("option", { name: "Title: A–Z" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Location")).toHaveTextContent(
      "/watchlist?sort=title&direction=asc",
    ),
  );

  expect(screen.getByRole("heading", { name: "Later" })).toBeVisible();
  expectLoadingCards();
  expect(
    screen.queryByText(
      /Your watchlist is empty|Films you add to your watchlist land here|^0 films$/,
    ),
  ).not.toBeInTheDocument();
  expect(sortedReads).toHaveLength(0);

  onlineManager.setOnline(true);
  expect(await screen.findByRole("link", { name: "Film 3" })).toBeVisible();
  expect(
    screen.queryByRole("status", { name: "Loading films" }),
  ).not.toBeInTheDocument();
  expect(sortedReads).toEqual(["title"]);
});

it("shows loading cards in place of an answered pool until the first Next Up read settles", async () => {
  const nextUp = gate();
  const movies = [rankedFilm(2), storedFilm(1)];
  server.use(
    http.get(url, async ({ request }) => {
      if (watchlistRead(request) === "nextUp") await nextUp.wait;
      return libraryMoviesResponse(request, movies);
    }),
  );
  page("/watchlist", true);
  try {
    await waitFor(() =>
      expect(screen.getByLabelText("Watchlist pool read")).toHaveTextContent(
        "success",
      ),
    );
    expect(
      screen.queryByRole("grid", { name: "Films" }),
    ).not.toBeInTheDocument();
    expectLoadingCards();
  } finally {
    nextUp.release();
  }
  const grid = await screen.findByRole("grid", { name: "Films" });
  expect(screen.getByRole("region", { name: "Next Up" })).toBeVisible();
  expect(
    await within(grid).findByRole("article", { name: "Film 1" }),
  ).toBeVisible();
});

it("puts the first Next Up failure in the row's place and leaves the pool visible through Retry", async () => {
  const retryStarted = gate();
  const retryPending = gate();
  let failFirstNextUpRead = true;
  const movies = [rankedFilm(2), storedFilm(1)];
  server.use(
    http.get(url, async ({ request }) => {
      if (watchlistRead(request) === "nextUp") {
        if (failFirstNextUpRead) return unavailable();
        retryStarted.release();
        await retryPending.wait;
      }
      return libraryMoviesResponse(request, movies);
    }),
  );
  page("/watchlist", true);
  const grid = await screen.findByRole("grid", { name: "Films" });
  const poolFilm = await within(grid).findByRole("article", { name: "Film 1" });
  const failedRow = screen.getByRole("region", { name: "Next Up" });
  expect(within(failedRow).getByRole("status")).toHaveTextContent(
    "Couldn't load Next Up.",
  );
  expect(failedRow.compareDocumentPosition(grid)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  failFirstNextUpRead = false;
  try {
    await userEvent
      .setup()
      .click(within(failedRow).getByRole("button", { name: "Retry" }));
    await act(async () => {
      await retryStarted.wait;
    });
    await waitFor(() =>
      expect(screen.getByLabelText("Next Up network")).toHaveTextContent(
        "fetching",
      ),
    );
    expect(poolFilm).toBeVisible();
  } finally {
    retryPending.release();
  }
  await waitFor(() =>
    expect(
      within(screen.getByRole("region", { name: "Next Up" })).getByRole(
        "article",
        { name: "Film 2" },
      ),
    ).toBeVisible(),
  );
});

it("keeps both sets of films during a Next Up refetch and shows its failure alongside the ranked film", async () => {
  const refetchStarted = gate();
  const refetchPending = gate();
  let failNextUpAfterSave = false;
  const movies = [rankedFilm(2), storedFilm(1), storedFilm(3)];
  server.use(
    http.get(url, async ({ request }) => {
      if (watchlistRead(request) === "nextUp" && failNextUpAfterSave) {
        refetchStarted.release();
        await refetchPending.wait;
        return unavailable();
      }
      return libraryMoviesResponse(request, movies);
    }),
    http.patch(`${apiBaseUrl}/user-movie-data/3`, () => {
      const previous = storedFilm(3).user_movie_data;
      const updated = createMockUserMovieData({
        ...previous,
        user_on_watchlist: false,
      });
      movies[2] = { ...storedFilm(3), user_movie_data: updated };
      failNextUpAfterSave = true;
      return HttpResponse.json(mockMovieSave(updated, previous));
    }),
  );
  page("/watchlist", true);
  const grid = await screen.findByRole("grid", { name: "Films" });
  const poolFilm = await within(grid).findByRole("article", { name: "Film 1" });
  const row = await screen.findByRole("region", { name: "Next Up" });
  const ranked = await within(row).findByRole("article", { name: "Film 2" });
  const user = userEvent.setup();
  try {
    await user.click(
      within(grid).getByRole("button", { name: "Actions for Film 3" }),
    );
    await user.click(
      screen.getByRole("menuitemcheckbox", { name: "Watchlist" }),
    );
    await act(async () => {
      await refetchStarted.wait;
    });
    await waitFor(() =>
      expect(screen.getByLabelText("Next Up network")).toHaveTextContent(
        "fetching",
      ),
    );
    expect(poolFilm).toBeVisible();
    expect(ranked).toBeVisible();
  } finally {
    refetchPending.release();
  }
  expect(await screen.findByText("Couldn't load Next Up.")).toBeVisible();
  expect(poolFilm).toBeVisible();
  expect(ranked).toBeVisible();
  expect(within(row).getByRole("status")).toHaveTextContent(
    "Couldn't load Next Up.",
  );
  const retry = within(row).getByRole("button", { name: "Retry" });
  failNextUpAfterSave = false;
  await user.click(retry);
  await waitFor(() => expect(retry).not.toBeInTheDocument());
  expect(ranked).toBeVisible();
});
