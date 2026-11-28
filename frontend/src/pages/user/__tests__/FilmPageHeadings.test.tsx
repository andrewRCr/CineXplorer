import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { apiBaseUrl } from "@/config/baseUrls";
import Library from "@/pages/user/Library";
import LibraryHistory from "@/pages/user/LibraryHistory";
import Watchlist from "@/pages/user/Watchlist";
import { historyEntry, historyPage } from "@tests/helpers/history";
import {
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const url = `${apiBaseUrl}/user-movie-data`;

beforeEach(prepareLibrary);

function film(
  id: number,
  changes: Partial<ReturnType<typeof createMockUserMovieData>>,
) {
  const movie = storedFilm(id);
  return {
    ...movie,
    user_movie_data: createMockUserMovieData({
      ...movie.user_movie_data,
      ...changes,
    }),
  };
}

function answerFilms({
  beforeGrid,
  watched = 3,
  later = true,
}: {
  beforeGrid?: Promise<void>;
  watched?: number;
  later?: boolean;
} = {}) {
  const films = [
    film(1, { user_next_up: true, user_favorite: true }),
    film(2, { user_next_up: true, user_favorite: true, user_rating: null }),
    ...(later
      ? [film(3, { user_watched: false, user_liked: false, user_rating: null })]
      : []),
    ...Array.from({ length: watched - 2 }, (_, index) =>
      film(index + 4, {
        user_on_watchlist: false,
        user_liked: false,
        user_rating: index < 2 ? 8 : null,
      }),
    ),
  ];
  server.use(
    http.get(`${url}/movies`, async ({ request }) => {
      if (new URL(request.url).searchParams.get("sort") !== "place")
        await beforeGrid;
      return libraryMoviesResponse(request, films);
    }),
    http.patch(`${url}/:id`, async ({ params, request }) => {
      const movie = films.find(({ tmdb_id }) => String(tmdb_id) === params.id);
      const body = await request.json();
      if (
        !movie ||
        typeof body !== "object" ||
        !body ||
        !("user_favorite" in body) ||
        body.user_favorite !== false
      )
        return HttpResponse.json({ detail: "Invalid save" }, { status: 422 });
      const before = movie.user_movie_data;
      movie.user_movie_data = { ...before, user_favorite: false };
      return HttpResponse.json(mockMovieSave(movie.user_movie_data, before));
    }),
    http.get(`${url}/history`, () =>
      HttpResponse.json(historyPage([historyEntry(1)])),
    ),
  );
}

function expectBefore(first: HTMLElement, second: HTMLElement) {
  expect(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
}

function expectPageHeading(name: string, screenReaderOnly: boolean) {
  const heading = screen.getByRole("heading", { name, level: 1 });
  expect(screen.getAllByRole("heading", { level: 1 })).toEqual([heading]);
  const style = getComputedStyle(heading);
  expect(style.clip.startsWith("rect(")).toBe(screenReaderOnly);
  if (screenReaderOnly) expect(style.position).toBe("absolute");
  else expect(heading).toBeVisible();
  return heading;
}

function expectGridCount(heading: HTMLElement, count: string) {
  const label = screen.getByText(count, { exact: true });
  expect(label).toBeVisible();
  expectBefore(heading, label);
  expectBefore(label, screen.getByRole("combobox", { name: "Sort by" }));
}

const sizes = [
  { width: 1023, breakpoint: "below lg", screenReaderOnly: false },
  { width: 1024, breakpoint: "at lg", screenReaderOnly: true },
];

it.each(sizes)(
  "shows Watchlist, Next Up and Later in order $breakpoint",
  async ({ width, screenReaderOnly }) => {
    mockViewport(width, 800);
    answerFilms();
    renderLibrary(<Watchlist />);

    const row = await screen.findByRole("region", { name: "Next Up" });
    const nextUp = within(row).getByRole("heading", {
      name: "Next Up",
      level: 2,
    });
    expect(within(row).getByRole("button", { name: "Arrange" })).toBeVisible();
    await screen.findByRole("article", { name: "Film 3" });
    const heading = expectPageHeading("Watchlist", screenReaderOnly);
    const later = screen.getByRole("heading", { name: "Later", level: 2 });
    expectBefore(heading, nextUp);
    expectBefore(nextUp, later);
    expectBefore(later, screen.getByRole("combobox", { name: "Sort by" }));
    expectGridCount(later, "1 film");
  },
);

it.each(sizes)(
  "shows Library, Favorites and Watched in order $breakpoint",
  async ({ width, screenReaderOnly }) => {
    mockViewport(width, 800);
    answerFilms();
    renderLibrary(<Library />, "/library");

    const row = await screen.findByRole("region", { name: "Favorites" });
    const favorites = within(row).getByRole("heading", {
      name: "Favorites",
      level: 2,
    });
    expect(within(row).getByRole("button", { name: "Arrange" })).toBeVisible();
    await screen.findByRole("article", { name: "Film 4" });
    const heading = expectPageHeading("Library", screenReaderOnly);
    const watched = await screen.findByRole("heading", {
      name: "Watched",
      level: 2,
    });
    expectBefore(heading, favorites);
    expectBefore(favorites, watched);
    expectBefore(watched, screen.getByRole("combobox", { name: "Sort by" }));
    expectGridCount(watched, "3 films");
  },
);

it.each(sizes)(
  "shows History before its timeline $breakpoint",
  async ({ width, screenReaderOnly }) => {
    mockViewport(width, 800);
    answerFilms();
    renderLibrary(<LibraryHistory />, "/history");

    const month = await screen.findByRole("heading", {
      name: "November 2026",
      level: 2,
    });
    const heading = expectPageHeading("History", screenReaderOnly);
    expectBefore(heading, month);
  },
);

it("shows the Later heading before the first read and the count after it", async () => {
  const response = gate();
  onTestFinished(response.release);
  answerFilms({ beforeGrid: response.wait, later: false });
  renderLibrary(<Watchlist />);
  await screen.findByRole("heading", { name: "Next Up", level: 2 });
  await screen.findByRole("status", { name: "Loading films" });

  const later = screen.getByRole("heading", { name: "Later", level: 2 });
  expect(screen.queryByText(/^[\d,]+ films?$/)).not.toBeInTheDocument();
  response.release();
  await screen.findByText("Films you add to your watchlist land here.");
  expectGridCount(later, "0 films");
});

it("counts all Watched results with each filter on and off", async () => {
  answerFilms({ watched: 101 });
  renderLibrary(<Library />, "/library");
  const watched = await screen.findByRole("heading", {
    name: "Watched",
    level: 2,
  });
  const user = userEvent.setup();
  await waitFor(() => expectGridCount(watched, "101 films"));
  for (const [filter, count] of [
    ["Liked", "2 films"],
    ["Rated", "1 film"],
    ["Liked", "3 films"],
    ["Rated", "101 films"],
  ] as const) {
    await user.click(screen.getByRole("button", { name: filter }));
    await waitFor(() => expectGridCount(watched, count));
  }
});

it("keeps the Watched count when a film leaves Favorites", async () => {
  mockViewport(390, 800);
  supplyListGeometry({ x: 374, y: 800 });
  answerFilms();
  renderLibrary(<Library />, "/library");
  const watched = await screen.findByRole("heading", {
    name: "Watched",
    level: 2,
  });
  await waitFor(() => expectGridCount(watched, "3 films"));
  const row = await screen.findByRole("region", { name: "Favorites" });
  const user = userEvent.setup();
  await user.click(within(row).getByRole("button", { name: "Arrange" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Arrange Favorites",
  });
  await user.click(
    within(dialog).getByRole("button", {
      name: "Remove Film 1 from Favorites",
    }),
  );
  await user.click(within(dialog).getByRole("button", { name: "Done" }));

  const grid = screen.getByRole("grid", { name: "Films" });
  expect(within(grid).getByRole("article", { name: "Film 1" })).toBeVisible();
  expect(within(row).getByRole("article", { name: "Film 2" })).toBeVisible();
  await waitFor(() =>
    expect(
      within(row).queryByRole("article", { name: "Film 1" }),
    ).not.toBeInTheDocument(),
  );
  expectGridCount(watched, "3 films");
});
