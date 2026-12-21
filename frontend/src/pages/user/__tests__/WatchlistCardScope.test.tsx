import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import { apiBaseUrl } from "@/config/baseUrls";
import Home from "@/pages/home/Home";
import { homeHandlers } from "@/pages/home/__tests__/homeFixtures";
import Browse from "@/pages/movie/Browse";
import Library from "@/pages/user/Library";
import LibraryHistory from "@/pages/user/LibraryHistory";
import Watchlist from "@/pages/user/Watchlist";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { historyEntry, historyPage } from "@tests/helpers/history";
import {
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import {
  createMockMoviePage,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { server } from "@tests/mocks/server";

beforeEach(() => {
  prepareLibrary();
  homeHandlers();
  const films = [storedFilm(1), storedFilm(2)];
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, ({ request }) =>
      libraryMoviesResponse(request, films),
    ),
    http.get(`${apiBaseUrl}/movies/browse`, () =>
      HttpResponse.json(createMockMoviePage(films)),
    ),
    http.get(`${apiBaseUrl}/user-movie-data/history`, () =>
      HttpResponse.json(historyPage([historyEntry(2, { title: "Film 2" })])),
    ),
  );
});

function visit(path: string, hover: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(hover: hover)" && hover,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  renderLibrary(
    <Routes>
      <Route index element={<Home />} />
      <Route path="library" element={<Library />} />
      <Route path="watchlist" element={<Watchlist />} />
      <Route path="history" element={<LibraryHistory />} />
      <Route
        path="browse"
        element={<MovieCollectionLayout renderPageHeader={false} />}
      >
        <Route index element={<Browse />} />
      </Route>
    </Routes>,
    path,
  );
  return userEvent.setup();
}

function expectNoListControls(card: HTMLElement) {
  expect(
    within(card).queryByRole("button", { name: /^Place of / }),
  ).not.toBeInTheDocument();
  expect(
    within(card).queryByRole("textbox", { name: /^Place of .* in Next Up$/ }),
  ).not.toBeInTheDocument();
  expect(
    within(card).queryByRole("button", {
      name: /^(Add .* to|Move .* out of) Next Up$/,
    }),
  ).not.toBeInTheDocument();
}

it.each(["/", "/library", "/browse"])(
  "keeps Next Up actions off cards on %s",
  async (path) => {
    const user = visit(path, true);
    const card = await screen.findByRole("article", { name: "Film 2" });
    await user.hover(card);
    await within(card).findByRole("button", { name: "Watchlist" });
    expectNoListControls(card);
  },
);

it.each(["/", "/library", "/browse"])(
  "keeps Next Up items out of card menus on %s",
  async (path) => {
    const user = visit(path, false);
    const card = await screen.findByRole("article", { name: "Film 2" });
    await user.click(
      await within(card).findByRole("button", { name: "Actions for Film 2" }),
    );
    const menu = await screen.findByRole("menu");
    expect(
      within(menu).getByRole("menuitem", { name: "Review or log" }),
    ).toBeVisible();
    expect(
      within(menu).queryByRole("menuitem", {
        name: /^(Add to|Move out of) Next Up$/,
      }),
    ).not.toBeInTheDocument();
  },
);

it("keeps Next Up actions off History entries", async () => {
  const user = visit("/history", true);
  const card = await screen.findByRole("article", { name: "Film 2" });
  await user.hover(card);
  expect(within(card).getByRole("link", { name: "Film 2" })).toBeVisible();
  expectNoListControls(card);
  expect(
    within(card).queryByRole("button", { name: "Actions for Film 2" }),
  ).not.toBeInTheDocument();
});

it("puts the place badge on Next Up cards only", async () => {
  const ranked = storedFilm(1);
  ranked.user_movie_data = createMockUserMovieData({
    ...ranked.user_movie_data,
    user_on_watchlist: true,
    user_next_up: true,
  });
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, ({ request }) =>
      libraryMoviesResponse(request, [ranked, storedFilm(2)]),
    ),
  );
  supplyListGeometry({ x: 800 });
  visit("/watchlist", true);
  const row = await screen.findByRole("region", { name: "Next Up" });
  expect(
    await within(row).findByRole("button", {
      name: "Place of Film 1 in Next Up: 1",
    }),
  ).toBeVisible();
  const pool = screen.getByRole("grid", { name: "Films" });
  const unranked = within(pool).getByRole("article", { name: "Film 2" });
  expect(
    within(unranked).queryByRole("button", { name: /^Place of / }),
  ).not.toBeInTheDocument();
});
