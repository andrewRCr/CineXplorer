import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  within,
  waitFor,
  act,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  createMockCatalogueFilm,
  createMockMoviePage,
  createMockUserMovieData,
  mockReleaseDate,
} from "@tests/mocks/movieData";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { gate } from "@tests/helpers/web-locks";
import {
  Toaster,
  priorityToaster,
  toaster,
} from "@/components/core/chakra/toaster";
import { homeWindowQuery } from "@/lib/queries";
import { getHomePaginationContextId } from "@/services/paginationContext";
import { mockViewport } from "@tests/helpers/viewport";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";

afterEach(() => vi.restoreAllMocks());

it("holds the heading and placeholders until films arrive, then caps a named list at twenty", async () => {
  mockViewport(332, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(316);
  const pending = gate();
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, async ({ request }) => {
      expect(request.headers.get("X-Pagination-Context")).toBe(
        getHomePaginationContextId(),
      );
      await pending.wait;
      const films = Array.from({ length: 25 }, (_, i) =>
        createMockCatalogueFilm({ tmdb_id: i + 1, title: `Film ${i}` }),
      );
      return HttpResponse.json({
        ...createMockMoviePage(films),
        total_pages: 2,
        total_results: 26,
      });
    }),
  );
  render(
    <PosterRowSection
      title="Popular in theaters"
      seeAll="/browse/now-playing"
      query={homeWindowQuery("now-playing")}
    />,
  );
  const section = screen.getByRole("region", { name: "Popular in theaters" });
  expect(within(section).getByRole("status")).toBeInTheDocument();
  const status = within(section).getByRole("status");
  const [loadingCard] = within(status).getAllByRole("listitem", {
    hidden: true,
  });
  expect(loadingCard).toHaveStyle({ aspectRatio: "2 / 3" });
  expect(loadingCard).toHaveStyle({ paddingBottom: "28px" });
  expect(
    within(section).getByRole("link", { name: "See all" }),
  ).toHaveAttribute("href", "/browse/now-playing");
  pending.release();
  const card = await within(section).findByRole("article", {
    name: "Film 0",
  });
  expect(within(section).getAllByRole("listitem")).toHaveLength(20);
  expect(within(card).getByRole("img", { name: "Film 0" })).toBeInTheDocument();
  expect(within(card).getByRole("link", { name: "Film 0" })).toHaveAttribute(
    "href",
    "/movie/1?from=home",
  );
});

it("shows the bookmark on a film only wanted in a regular Home row", async () => {
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
  const film = createMockCatalogueFilm({
    title: "Wanted film",
    user_movie_data: createMockUserMovieData({ user_on_watchlist: true }),
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(createMockMoviePage([film])),
    ),
  );
  render(
    <AuthContextProvider>
      <PosterRowSection
        title="Popular in theaters"
        query={homeWindowQuery("now-playing")}
      />
    </AuthContextProvider>,
  );

  const card = within(await screen.findByRole("article", { name: film.title }));
  expect(card.getByRole("img", { name: "On your watchlist" })).toBeVisible();
});

it("hides an empty section", async () => {
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(createMockMoviePage([])),
    ),
  );
  render(
    <PosterRowSection
      title="Empty films"
      query={homeWindowQuery("now-playing")}
    />,
  );
  await waitFor(() =>
    expect(screen.queryByRole("region")).not.toBeInTheDocument(),
  );
});

it("retries only its failed read and keeps failures out of the global toast", async () => {
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
  let reads = 0;
  let siblings = 0;
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      ++reads === 1
        ? HttpResponse.json(
            { detail: "Internal server error" },
            { status: 500 },
          )
        : HttpResponse.json(
            createMockMoviePage([
              createMockCatalogueFilm({ title: "Recovered" }),
            ]),
          ),
    ),
    http.get(`${apiBaseUrl}/movies/upcoming`, ({ request }) => {
      expect(request.headers.get("X-Pagination-Context")).toBe(
        getHomePaginationContextId(),
      );
      siblings++;
      return HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({
            title: "Sibling",
            release_date: mockReleaseDate(7),
          }),
        ]),
      );
    }),
  );
  render(
    <>
      <PosterRowSection
        title="Theaters"
        query={homeWindowQuery("now-playing")}
      />
      <PosterRowSection title="Upcoming" query={homeWindowQuery("upcoming")} />
      <Toaster />
    </>,
  );
  expect(
    await screen.findByText("Couldn't load these films."),
  ).toBeInTheDocument();
  expect(screen.queryByText("Something went wrong.")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "See all" }),
  ).not.toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("article", { name: "Recovered" });
  expect(reads).toBe(2);
  expect(siblings).toBe(1);
});
