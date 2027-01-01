import { onlineManager } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { Link, useLocation } from "react-router";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  expectLoadingCards,
  filmPage,
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { gate } from "@tests/helpers/web-locks";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { server } from "@tests/mocks/server";
import { createMockUserMovieData } from "@tests/mocks/movieData";
import Library from "@/pages/user/Library";

const url = `${apiBaseUrl}/user-movie-data/movies`;
beforeEach(prepareLibrary);
afterEach(() => onlineManager.setOnline(true));

function readGrid(respond: (params: URLSearchParams) => Response) {
  return http.get(url, ({ request }) => {
    const params = new URL(request.url).searchParams;
    if (params.get("favorite") === "true")
      return HttpResponse.json(filmPage([], 1, 0));
    return params.get("watched") === "true" ? respond(params) : undefined;
  });
}

const watchedFilm = (
  id: number,
  marks: Parameters<typeof createMockUserMovieData>[0] = {},
) => ({
  ...storedFilm(id),
  user_movie_data: createMockUserMovieData({
    tmdb_id: id,
    user_watched: true,
    ...marks,
  }),
});

function Location() {
  const location = useLocation();
  return (
    <output aria-label="Location">
      {location.pathname}
      {location.search}
    </output>
  );
}
function page(query = "") {
  return renderLibrary(
    <>
      <Library />
      <Location />
    </>,
    `/library${query}`,
  );
}
function answerSort() {
  server.use(
    readGrid((params) => {
      expect(params.get("watched")).toBe("true");
      expect(params.get("page_size")).toBe("100");
      return HttpResponse.json({
        ...filmPage([1]),
        results: [
          {
            ...storedFilm(1),
            title: `${params.get("sort")}/${params.get("direction")}`,
          },
        ],
      });
    }),
  );
}
const sorts = [
  ["Date added: newest", "added", "desc", ""],
  ["Date added: oldest", "added", "asc", "?direction=asc"],
  ["Last watched: newest", "watched", "desc", "?sort=watched"],
  ["Last watched: oldest", "watched", "asc", "?sort=watched&direction=asc"],
  ["Your rating: highest", "rating", "desc", "?sort=rating"],
  ["Your rating: lowest", "rating", "asc", "?sort=rating&direction=asc"],
  ["Title: A–Z", "title", "asc", "?sort=title&direction=asc"],
  ["Title: Z–A", "title", "desc", "?sort=title"],
  ["Release date: newest", "release", "desc", "?sort=release"],
  ["Release date: oldest", "release", "asc", "?sort=release&direction=asc"],
] as const;
it.each(sorts)(
  "reads %s and reflects its address",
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
      `/library${query}`,
    );
  },
);
it("combines Liked and Rated and preserves them across sorting", async () => {
  server.use(
    readGrid((params) => {
      return HttpResponse.json({
        ...filmPage([1]),
        results: [
          {
            ...storedFilm(1),
            title: `${params.get("liked")}/${params.get("rated")}/${params.get("sort")}`,
          },
        ],
      });
    }),
  );
  page("?liked=no&rated=false&sort=title");
  const user = userEvent.setup();
  for (const name of ["Liked", "Rated"]) {
    const button = await screen.findByRole("button", { name });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
  }
  expect(
    (await screen.findAllByRole("link", { name: "true/true/title" }))[0],
  ).toBeVisible();
  await user.click(screen.getByRole("combobox", { name: "Sort by" }));
  await user.click(
    await screen.findByRole("option", { name: "Your rating: highest" }),
  );
  expect(
    (await screen.findAllByRole("link", { name: "true/true/rating" }))[0],
  ).toBeVisible();
  const address = screen.getByLabelText("Location").textContent;
  expect(
    new URL(address ?? "", "http://localhost").searchParams.get("liked"),
  ).toBe("true");
  expect(
    new URL(address ?? "", "http://localhost").searchParams.get("rated"),
  ).toBe("true");
  await user.click(screen.getByRole("button", { name: "Liked" }));
  expect(
    (await screen.findAllByRole("link", { name: "null/true/rating" }))[0],
  ).toBeVisible();
});
it("keeps the heart on an unrated film under the Liked filter", async () => {
  const film = storedFilm(1);
  server.use(
    readGrid((params) =>
      HttpResponse.json({
        ...filmPage([1]),
        results: [
          {
            ...film,
            title: params.get("liked") === "true" ? "Liked film" : film.title,
            user_movie_data: createMockUserMovieData({
              tmdb_id: film.tmdb_id,
              user_watched: true,
              user_liked: true,
            }),
          },
        ],
      }),
    ),
  );
  page();

  const filter = await screen.findByRole("button", { name: "Liked" });
  await userEvent.setup().click(filter);
  expect(filter).toHaveAttribute("aria-pressed", "true");
  const card = within(
    await screen.findByRole("article", { name: "Liked film" }),
  );
  expect(card.queryByRole("img", { name: "Watched" })).not.toBeInTheDocument();
  expect(card.getByRole("img", { name: "Liked" })).toBeVisible();
});

it("shows a bookmark for an unrated, unliked film wanted again in the unfiltered Library", async () => {
  const film = storedFilm(1);
  server.use(
    readGrid((params) => {
      if (params.has("liked") || params.has("rated"))
        return HttpResponse.json(filmPage([], 1, 0));
      return HttpResponse.json({
        ...filmPage([1]),
        results: [
          {
            ...film,
            user_movie_data: createMockUserMovieData({
              tmdb_id: film.tmdb_id,
              user_watched: true,
              user_on_watchlist: true,
            }),
          },
        ],
      });
    }),
  );
  page();

  const card = within(await screen.findByRole("article", { name: film.title }));
  expect(card.queryByRole("img", { name: "Watched" })).not.toBeInTheDocument();
  expect(card.getByRole("img", { name: "On your watchlist" })).toBeVisible();
});

function answerWithDatedAndUndatedFilms() {
  const film = storedFilm(1);
  server.use(
    readGrid(() =>
      HttpResponse.json({
        ...filmPage([1, 2]),
        results: [
          {
            ...film,
            user_movie_data: createMockUserMovieData({
              tmdb_id: 1,
              last_logged_on: "2026-11-14",
              has_entries: true,
              user_watched: true,
            }),
          },
          storedFilm(2),
        ],
      }),
    ),
  );
}

it.each([
  ["newest", "?sort=watched"],
  ["oldest", "?sort=watched&direction=asc"],
])(
  "shows only the date and reserves the line on every card for Last watched: %s",
  async (_direction, query) => {
    answerWithDatedAndUndatedFilms();
    page(query);

    const grid = await screen.findByRole("grid", { name: "Films" });
    const datedCard = within(grid).getByRole("gridcell", { name: /Film 1/ });
    const undatedCard = within(grid).getByRole("gridcell", {
      name: /Film 2/,
    });
    const date = within(datedCard).getByText(/Nov 14, 2026$/);
    expect(date).toBeVisible();
    expect.soft(date).toHaveTextContent(/^Nov 14, 2026$/);
    expect.soft(date).toHaveAccessibleName("Last watched Nov 14, 2026");

    const datedSlot = within(datedCard).getByTestId("film-date-slot");
    const undatedSlot = within(undatedCard).getByTestId("film-date-slot");
    expect(datedSlot).toContainElement(date);
    expect(undatedSlot).toBeEmptyDOMElement();
    expect(getComputedStyle(datedSlot).height).toBe("24px");
    expect(getComputedStyle(undatedSlot).height).toBe("24px");
  },
);

it("omits the date and its space when sorted by title", async () => {
  answerWithDatedAndUndatedFilms();
  page("?sort=title&direction=asc");

  const grid = await screen.findByRole("grid", { name: "Films" });
  expect(within(grid).getAllByRole("gridcell")).toHaveLength(2);
  expect.soft(within(grid).queryByText(/Nov 14, 2026/)).not.toBeInTheDocument();
  expect(within(grid).queryAllByTestId("film-date-slot")).toHaveLength(0);
});
it.each(["", "?liked=true&sort=rating", "?rated=true&sort=rating"])(
  "shows the right empty state at %s",
  async (query) => {
    let reads = 0;
    server.use(
      readGrid(() => {
        reads++;
        return HttpResponse.json(filmPage([], 1, 0));
      }),
    );
    page(query);
    if (query) {
      expect(await screen.findByText("No films match")).toBeVisible();
      await userEvent
        .setup()
        .click(screen.getByRole("button", { name: "Clear filters" }));
      await screen.findByText("Your Library is empty");
      expect(screen.getByLabelText("Location")).toHaveTextContent(
        "/library?sort=rating",
      );
      expect(reads).toBe(2);
    } else {
      expect(await screen.findByText("Your Library is empty")).toBeVisible();
      expect(reads).toBe(1);
    }
    expect(screen.getByRole("link", { name: "Explore films" })).toHaveAttribute(
      "href",
      "/browse",
    );
  },
);
it("corrects invalid sorting", async () => {
  answerSort();
  page("?sort=popularity&direction=sideways");
  await screen.findAllByRole("link", { name: "added/desc" });
  await waitFor(() =>
    expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/library$/),
  );
});
it("shows loading cards from the first moment, then Favorites above them, then the films", async () => {
  const favorites = gate();
  const films = gate();
  const saved = [
    watchedFilm(1),
    watchedFilm(2, { user_liked: true, user_favorite: true }),
  ];
  server.use(
    http.get(url, async ({ request }) => {
      const isFavorites =
        new URL(request.url).searchParams.get("favorite") === "true";
      await (isFavorites ? favorites : films).wait;
      return libraryMoviesResponse(request, saved);
    }),
  );
  page();
  const loading = { name: "Loading films" };
  try {
    expect(screen.getByRole("heading", { name: "Library" })).toBeVisible();
    await screen.findByRole("status", loading);
    expectLoadingCards();
    expect(
      screen.queryByRole("article", { name: "Film 2" }),
    ).not.toBeInTheDocument();

    favorites.release();
    const row = await screen.findByRole("region", { name: "Favorites" });
    await within(row).findByRole("article", { name: "Film 2" });
    expect(row.compareDocumentPosition(expectLoadingCards())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  } finally {
    favorites.release();
    films.release();
  }
  const grid = await screen.findByRole("grid", { name: "Films" });
  expect(
    await within(grid).findByRole("article", { name: "Film 1" }),
  ).toBeVisible();
  expect(screen.queryByRole("status", loading)).not.toBeInTheDocument();
});

it("waits offline for an unread Library filter and reads it once when online", async () => {
  const filteredReads: string[] = [];
  const saved = [watchedFilm(1), watchedFilm(2, { user_liked: true })];
  server.use(
    http.get(url, ({ request }) => {
      const liked = new URL(request.url).searchParams.get("liked");
      if (liked !== null) filteredReads.push(liked);
      return libraryMoviesResponse(request, saved);
    }),
  );
  page();
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
  onlineManager.setOnline(false);
  await userEvent.setup().click(screen.getByRole("button", { name: "Liked" }));

  expect(screen.getByRole("heading", { name: "Watched" })).toBeVisible();
  expectLoadingCards();
  expect(
    screen.queryByText(/Your Library is empty|No films match|^0 films$/),
  ).not.toBeInTheDocument();
  expect(filteredReads).toHaveLength(0);

  onlineManager.setOnline(true);
  expect(await screen.findByRole("link", { name: "Film 2" })).toBeVisible();
  expect(
    screen.queryByRole("status", { name: "Loading films" }),
  ).not.toBeInTheDocument();
  expect(filteredReads).toEqual(["true"]);
});

it("leaves an empty Library when navigation opens a sort it has never read", async () => {
  server.use(
    readGrid((params) =>
      HttpResponse.json(filmPage(params.get("sort") === "title" ? [1] : [])),
    ),
  );
  renderLibrary(
    <>
      <Link to="/library?sort=title&direction=asc">Library by title</Link>
      <Library />
    </>,
    "/library",
  );
  expect(await screen.findByText("Your Library is empty")).toBeVisible();

  onlineManager.setOnline(false);
  await userEvent
    .setup()
    .click(screen.getByRole("link", { name: "Library by title" }));
  expect(screen.queryByText("Your Library is empty")).not.toBeInTheDocument();
  expectLoadingCards();

  onlineManager.setOnline(true);
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
});

it("retries a failed first read", async () => {
  let fail = true;
  server.use(
    readGrid(() =>
      fail
        ? HttpResponse.json({ detail: "Unavailable" }, { status: 503 })
        : HttpResponse.json(filmPage([1])),
    ),
  );
  page();
  await screen.findByText("Couldn't load your films.");
  fail = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
});

it("opens films with the Library source, filters and sort", async () => {
  server.use(readGrid(() => HttpResponse.json(filmPage([1]))));
  page("?liked=true&sort=rating&direction=asc");
  const link = await screen.findByRole("link", { name: "Film 1" });
  const destination = new URL(
    link.getAttribute("href") ?? "",
    "http://localhost",
  );
  expect(destination.pathname).toBe("/movie/1");
  expect(Object.fromEntries(destination.searchParams)).toEqual({
    from: "library",
    liked: "true",
    sort: "rating",
    direction: "asc",
  });
});
