import useAuthContext from "@/hooks/auth/useAuthContext";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { toaster, Toaster } from "@/components/core/chakra/toaster";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { prepareLibrary, storedFilm } from "@tests/helpers/library";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { orderedMovieListQuery } from "@/lib/queries";
import type { MovieListItem } from "@/types/movie";
import Watchlist from "../Watchlist";

const url = `${apiBaseUrl}/user-movie-data/movies`;
beforeEach(prepareLibrary);
afterEach(() => {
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
  const { status } = useQuery({
    ...orderedMovieListQuery("next_up"),
    enabled: false,
  });
  return <output aria-label="Next Up read">{status}</output>;
}
function page(entry = "/watchlist", observeNextUp = false) {
  return renderWithRoutes(
    [
      {
        path: "/watchlist",
        element: (
          <AuthContextProvider>
            <AuthStatus />
            <Watchlist />
            {observeNextUp && <NextUpReadStatus />}
            <Toaster />
            <Location />
          </AuthContextProvider>
        ),
      },
      { path: "/browse", element: <h1>Catalog</h1> },
    ],
    { initialEntries: ["/browse", entry] },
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
  // The toast mounts hidden and shows a frame later.
  await waitFor(() => expect(screen.getByText("Server error")).toBeVisible());
  failed = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  expect(
    (await screen.findAllByRole("link", { name: "Film 1" }))[0],
  ).toBeVisible();
});
it("removes a card after its watchlist save refetches the list", async () => {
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
});

it("opens films with the Watchlist source and sort", async () => {
  answerMovies(storedFilm(1));
  page("/watchlist?sort=title");
  for (const link of await screen.findAllByRole("link", { name: "Film 1" })) {
    const destination = new URL(
      link.getAttribute("href") ?? "",
      "http://localhost",
    );
    expect(destination.pathname).toBe("/movie/1");
    expect(Object.fromEntries(destination.searchParams)).toEqual({
      from: "watchlist",
      sort: "title",
    });
  }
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
  expect(screen.getByText("Your watchlist is empty")).toBeVisible();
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

it("leaves out the Next Up row when no film is ranked", async () => {
  answerMovies(storedFilm(1));
  page("/watchlist", true);
  await screen.findByRole("article", { name: "Film 1" });
  await waitFor(() =>
    expect(screen.getByLabelText("Next Up read")).toHaveTextContent("success"),
  );
  expect(
    screen.queryByRole("region", { name: "Next Up" }),
  ).not.toBeInTheDocument();
});
