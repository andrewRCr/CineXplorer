import { settleToastSubscriptions } from "@tests/helpers/toast";
import userEvent from "@testing-library/user-event";
import { render as renderWithoutRouter } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router";
import { TestProviders } from "@tests/helpers/test-providers";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  mockMovieSave,
  createMockMovieListItem,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { Toaster } from "@/components/core/chakra/toaster";
import MovieCard from "@/components/movie/MovieCard";
import { useInfiniteMovies } from "@/hooks/movie/useInfiniteMovies";
import { infiniteMoviesKey, movieDetailQuery } from "@/lib/queries";
import { useQueryClient } from "@tanstack/react-query";
import { browseMovies } from "@/services/movieService";
import { siteOrigin } from "@/config/baseUrls";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { act, screen, waitFor, within } from "@tests/helpers/test-renderer";
import {
  renderWithRoute,
  renderWithRoutes,
} from "@tests/helpers/test-renderer-with-routes";
import MovieDetail from "../MovieDetail";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import type { MovieDetail as MovieDetailType } from "@/types/movie";

import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { mockViewport } from "@tests/helpers/viewport";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { toaster } from "@/components/core/chakra/toaster";

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/:id/entries`, ({ params }) =>
      HttpResponse.json({
        record: createMockUserMovieData({ tmdb_id: Number(params.id) }),
        entries: [],
      }),
    ),
  );
  act(() => toaster.remove());
});
afterEach(() => act(() => toaster.remove()));

function AuthStatus() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}

// helper to render MovieDetail with router and URL params
const renderMovieDetailWithRoute = async (
  movieId: string,
  searchParams: string = "",
) => {
  const initialRoute = `/movie/${movieId}${searchParams}`;

  const view = renderWithRoute(
    "/movie/:id",
    <>
      <AuthContextProvider>
        <AuthStatus />
        <MovieDetail />
      </AuthContextProvider>
      <Toaster />
    </>,
    { initialRoute },
  );
  await settleToastSubscriptions();
  return view;
};

describe("MovieDetail - Back Button URL Construction", () => {
  const mockMovie: MovieDetailType = createMockMovieDetail({
    tmdb_id: 550,
    title: "Fight Club",
    overview: "An insomniac office worker...",
    release_date: "1999-10-15",
  });

  beforeEach(() => {
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, () => HttpResponse.json(mockMovie)),
    );
  });

  describe("Basic Back URL Construction", () => {
    it("reads all params from URL correctly", async () => {
      const searchParams = "?page=2&from=popular&query=action";
      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = screen.getByRole("link", { name: "Back to Results" });
      expect(backLink).toBeInTheDocument();
    });

    it("constructs back URL with filter params but NOT page params", async () => {
      // full set of filter params - page params should be stripped for infinite scroll
      const searchParams =
        "?page=3&tmdb_page_start=9&from=browse&minYear=1980&maxYear=1990&genres=28,12&minRating=7.0&maxRating=10.0&sortBy=vote_average.desc";

      await renderMovieDetailWithRoute("550", searchParams);
      // the loading state's back link is replaced once the film arrives
      await screen.findByRole("heading", { level: 1, name: "Fight Club" });

      const backLink = screen.getByRole("link", { name: "Back to Results" });

      expect(backLink).toBeInTheDocument();

      const href = backLink?.getAttribute("href") || "";

      // page params should NOT be included (infinite scroll migration)
      expect(href).not.toContain("page=");

      expect(href).not.toContain("tmdb_page_start=");

      // filter params should be preserved
      expect(href).toContain("minYear=1980");

      expect(href).toContain("maxYear=1990");

      // genres are URL-encoded (comma becomes %2C)
      expect(href).toContain("genres=28%2C12");

      expect(href).toContain("minRating=7.0");

      expect(href).toContain("maxRating=10.0");

      expect(href).toContain("sortBy=vote_average.desc");
    });

    it("parses genres array correctly from URL", async () => {
      // genres come as comma-separated string: "28,12,35"
      const searchParams = "?page=1&from=popular&genres=28,12,35";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // should preserve genres exactly as received (URL-encoded)
      expect(href).toContain("genres=28%2C12%2C35");

      // page should NOT be preserved
      expect(href).not.toContain("page=");
    });

    it("preserves filters but strips pagination params", async () => {
      const originalURL =
        "?page=2&from=browse&minYear=1990&maxYear=2000&minRating=8.0";

      await renderMovieDetailWithRoute("550", originalURL);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // back URL should have route and filters, but NOT pagination
      expect(href).toContain("/browse");

      expect(href).not.toContain("page=");

      expect(href).toContain("minYear=1990");

      expect(href).toContain("maxYear=2000");

      expect(href).toContain("minRating=8.0");
    });
  });

  describe("Search vs Collection Routes", () => {
    it("constructs search back URL correctly without page", async () => {
      const searchParams = "?page=1&from=search&query=inception";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // search route: /search?query=X (no page)
      expect(href).toContain("/search");

      expect(href).toContain("query=inception");

      expect(href).not.toContain("page=");
    });

    it("constructs browse back URL correctly", async () => {
      const searchParams = "?page=2&from=browse";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // collection route: /browse (no page params)
      expect(href).toContain("/browse");

      expect(href).not.toContain("page=");
    });

    it("constructs now-playing back URL correctly", async () => {
      const searchParams = "?page=3&from=now-playing";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      expect(href).toContain("/now-playing");

      expect(href).not.toContain("page=");
    });

    it("constructs upcoming back URL correctly", async () => {
      const searchParams = "?page=1&from=upcoming";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      expect(href).toContain("/upcoming");

      expect(href).not.toContain("page=");
    });
  });

  describe("Filter Combinations", () => {
    it("handles year range filters", async () => {
      const searchParams = "?page=1&from=browse&minYear=1980&maxYear=1983";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      expect(href).toContain("minYear=1980");

      expect(href).toContain("maxYear=1983");

      expect(href).not.toContain("page=");
    });

    it("handles rating filters", async () => {
      const searchParams = "?page=1&from=browse&minRating=7.0&maxRating=10.0";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      expect(href).toContain("minRating=7.0");

      expect(href).toContain("maxRating=10.0");

      expect(href).not.toContain("page=");
    });

    it("handles combined filters without pagination", async () => {
      // all filters applied at once
      const searchParams =
        "?page=2&from=browse&minYear=1990&maxYear=2000&genres=28,12&minRating=8.0&maxRating=10.0&sortBy=vote_count.desc";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // all filters should be preserved (URL-encoded)
      expect(href).not.toContain("page=");

      expect(href).toContain("minYear=1990");

      expect(href).toContain("maxYear=2000");

      // genres are URL-encoded
      expect(href).toContain("genres=28%2C12");

      expect(href).toContain("minRating=8.0");

      expect(href).toContain("maxRating=10.0");

      expect(href).toContain("sortBy=vote_count.desc");
    });

    it("handles search with filters", async () => {
      const searchParams =
        "?page=1&from=search&query=action&minYear=2000&genres=28&minRating=7.0";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // search URL with filters, no page
      expect(href).toContain("/search");

      expect(href).toContain("query=action");

      expect(href).toContain("minYear=2000");

      expect(href).toContain("genres=28");

      expect(href).toContain("minRating=7.0");

      expect(href).not.toContain("page=");
    });
  });

  describe("Edge Cases", () => {
    it("handles minimal params without adding page to URL", async () => {
      // minimal params: just from
      const searchParams = "?from=browse";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      expect(href).toContain("/browse");

      expect(href).not.toContain("page=");

      // should not include undefined/null params
      expect(href).not.toContain("minYear=undefined");

      expect(href).not.toContain("query=null");
    });

    it("defaults to now-playing when from param missing", async () => {
      // no 'from' param in URL
      const searchParams = "?page=1";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // should default to now-playing (current implementation behavior)
      expect(href).toContain("/now-playing");

      expect(href).not.toContain("page=");
    });

    it("URL-encodes special characters in params", async () => {
      const searchParams = "?page=1&from=search&query=action%20%26%20adventure";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // should preserve URL encoding
      expect(href).toContain("query=action%20%26%20adventure");

      expect(href).not.toContain("page=");
    });

    it("handles empty string params correctly", async () => {
      // empty query param
      const searchParams = "?page=1&from=browse&query=";

      await renderMovieDetailWithRoute("550", searchParams);

      const backLink = await screen.findByRole("link", {
        name: "Back to Results",
      });

      const href = backLink?.getAttribute("href") || "";

      // empty query should not be included in URL
      expect(href).not.toContain("query=");

      expect(href).not.toContain("page=");
    });
  });

  describe("Loading and Error States", () => {
    it("shows back button even while loading", async () => {
      const release = gate();
      server.use(
        http.get(`${apiBaseUrl}/movies/550`, async () => {
          await release.wait;
          return HttpResponse.json(mockMovie);
        }),
      );

      await renderMovieDetailWithRoute("550", "?page=2&from=browse");

      // back button should be visible immediately
      expect(
        screen.getByRole("link", { name: "Back to Results" }),
      ).toBeInTheDocument();
      act(() => release.release());
    });

    it("keeps keyboard focus on Back to Results as the film replaces the loading state", async () => {
      const release = gate();
      server.use(
        http.get(`${apiBaseUrl}/movies/550`, async () => {
          await release.wait;
          return HttpResponse.json(mockMovie);
        }),
      );
      renderWithRoutes(
        [
          {
            path: "/movie/:id",
            element: (
              <AuthContextProvider>
                <MovieDetail />
              </AuthContextProvider>
            ),
          },
          { path: "/browse", element: <h1>Browse</h1> },
        ],
        { initialRoute: "/movie/550?from=browse" },
      );
      const user = userEvent.setup();
      await user.tab();
      expect(
        screen.getByRole("link", { name: "Back to Results" }),
      ).toHaveFocus();

      act(() => release.release());
      await screen.findByRole("heading", { level: 1, name: "Fight Club" });
      expect(
        screen.getByRole("link", { name: "Back to Results" }),
      ).toHaveFocus();
      await user.keyboard("{Enter}");
      expect(
        await screen.findByRole("heading", { level: 1, name: "Browse" }),
      ).toBeVisible();
    });

    it("leaves focus where it is when the loading state's Back to Results no longer holds it", async () => {
      const release = gate();
      server.use(
        http.get(`${apiBaseUrl}/movies/550`, async () => {
          await release.wait;
          return HttpResponse.json(mockMovie);
        }),
      );
      await renderMovieDetailWithRoute("550", "?from=browse");
      const user = userEvent.setup();
      await user.tab();
      act(() => screen.getByRole("link", { name: "Back to Results" }).blur());

      act(() => release.release());
      await screen.findByRole("heading", { level: 1, name: "Fight Club" });
      expect(document.body).toHaveFocus();
    });

    it("shows back button on error", async () => {
      server.use(
        http.get(`${apiBaseUrl}/movies/550`, () =>
          HttpResponse.json({}, { status: 500 }),
        ),
      );

      await renderMovieDetailWithRoute("550", "?page=2&from=browse");

      await screen.findByRole("heading", { name: "Error Loading Movie" });
      // back button should still work on error
      expect(
        screen.getByRole("link", { name: "Back to Results" }),
      ).toBeInTheDocument();
    });
  });
});

describe("MovieDetail - TMDB Score", () => {
  const mockMovieDetail = (overrides: Partial<MovieDetailType>) => {
    server.use(
      http.get(`${apiBaseUrl}/movies/1`, () =>
        HttpResponse.json(createMockMovieDetail(overrides)),
      ),
    );
  };

  it('shows "Not yet rated" for a movie with no votes', async () => {
    mockMovieDetail({ vote_average: 0, vote_count: 0 });

    await renderMovieDetailWithRoute("1");

    expect(await screen.findByText("Not yet rated")).toBeInTheDocument();
  });

  it("shows the average with its vote count below 10 votes", async () => {
    mockMovieDetail({ vote_average: 6.8, vote_count: 4 });

    await renderMovieDetailWithRoute("1");

    expect(await screen.findByText("6.8 · 4 votes")).toBeInTheDocument();
  });

  it("shows the score for a movie with 10 or more votes", async () => {
    mockMovieDetail({});

    await renderMovieDetailWithRoute("1");

    expect(await screen.findByText("8.2")).toBeInTheDocument();
  });
});

function RefreshMovieDetail() {
  const client = useQueryClient();
  return (
    <button
      onClick={() =>
        void client.invalidateQueries({
          queryKey: movieDetailQuery(550).queryKey,
        })
      }
    >
      Refresh movie
    </button>
  );
}

describe("MovieDetail query and shared saves", () => {
  beforeEach(() => mockViewport(1280, 900));

  it("replaces cached details and save controls when a refetch returns 404", async () => {
    setAuthTokens(token());
    let reads = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, () => {
        if (++reads > 1)
          return HttpResponse.json({ detail: "Not found" }, { status: 404 });
        return HttpResponse.json(
          createMockMovieDetail({ tmdb_id: 550, title: "Cached movie" }),
        );
      }),
    );
    renderWithRoute(
      "/movie/:id",
      <AuthContextProvider>
        <RefreshMovieDetail />
        <MovieDetail />
      </AuthContextProvider>,
      { initialRoute: "/movie/550" },
    );
    await screen.findByRole("heading", { name: "Cached movie" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled(),
    );
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Refresh movie" }));
    await screen.findByRole("heading", { name: "Movie Not Found" });
    expect(
      screen.queryByRole("heading", { name: "Cached movie" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Watchlist" }),
    ).not.toBeInTheDocument();
    expect(reads).toBe(2);
  });

  it.each([404, 500])(
    "shows the status-specific failure for %s",
    async (status) => {
      server.use(
        http.get(`${apiBaseUrl}/movies/550`, () =>
          HttpResponse.json({ detail: "Unavailable" }, { status }),
        ),
      );
      await renderMovieDetailWithRoute("550");
      await screen.findByRole("heading", {
        name: status === 404 ? "Movie Not Found" : "Error Loading Movie",
      });
    },
  );
  it("reads the movie once without requesting separate user state", async () => {
    setAuthTokens(token());
    let movies = 0;
    let userReads = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, () => {
        movies++;
        return HttpResponse.json(
          createMockMovieDetail({ tmdb_id: 550, user_movie_data: null }),
        );
      }),
      http.get(`${apiBaseUrl}/user-movie-data/550`, () => {
        userReads++;
        return HttpResponse.json(createMockUserMovieData({ tmdb_id: 550 }));
      }),
    );
    await renderMovieDetailWithRoute("550");
    await screen.findByRole("heading", { name: "Test Movie" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled(),
    );
    expect(movies).toBe(1);
    expect(userReads).toBe(0);
  });
  it("shows the payload's watchlist state", async () => {
    setAuthTokens(token());
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, () =>
        HttpResponse.json(
          createMockMovieDetail({
            tmdb_id: 550,
            user_movie_data: createMockUserMovieData({
              tmdb_id: 550,
              user_on_watchlist: true,
            }),
          }),
        ),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/550`, () =>
        HttpResponse.json(createMockUserMovieData({ tmdb_id: 550 })),
      ),
    );
    await renderMovieDetailWithRoute("550");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Watchlist" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
  });
  it("keeps its save enabled and shows save toasts with Undo", async () => {
    setAuthTokens(token());
    const release = gate();
    let saves = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, () =>
        HttpResponse.json(
          createMockMovieDetail({ tmdb_id: 550, user_movie_data: null }),
        ),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/550`, () =>
        HttpResponse.json(createMockUserMovieData({ tmdb_id: 550 })),
      ),
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async () => {
        const index = ++saves;
        if (index === 1) await release.wait;
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({
              tmdb_id: 550,
              user_on_watchlist: index === 1,
            }),
            { user_on_watchlist: index > 1 },
          ),
        );
      }),
    );
    const user = userEvent.setup();
    await renderMovieDetailWithRoute("550");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Watchlist" }));
    await waitFor(() => expect(saves).toBe(1));
    expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled();
    release.release();
    await waitFor(() =>
      expect(screen.getByText("Added to watchlist")).toBeVisible(),
    );
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(screen.getByText("Removed from watchlist")).toBeVisible(),
    );
    expect(saves).toBe(2);
    expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled();
  });
  it.each(["resolving", "anonymous"])(
    "keeps saves inert while %s and explains anonymous sign-in",
    async (status) => {
      const release = gate();
      if (status === "resolving")
        server.use(
          http.get(
            `${siteOrigin}/_allauth/browser/v1/auth/session`,
            async () => {
              await release.wait;
              return HttpResponse.json({ status: 401 }, { status: 401 });
            },
          ),
        );
      server.use(
        http.get(`${apiBaseUrl}/movies/550`, () =>
          HttpResponse.json(
            createMockMovieDetail({ tmdb_id: 550, user_movie_data: null }),
          ),
        ),
      );
      await renderMovieDetailWithRoute("550");
      await screen.findByRole("button", { name: "Watchlist" });
      await waitFor(() =>
        expect(screen.getByLabelText("Session")).toHaveTextContent(status),
      );
      const control = screen.getByRole("button", { name: "Watchlist" });
      expect(control).toHaveAttribute("aria-disabled", "true");
      await userEvent.setup().click(control);
      if (status === "anonymous")
        expect(screen.getByRole("link", { name: "Sign in" })).toBeVisible();
      else
        expect(
          screen.queryByRole("link", { name: "Sign in" }),
        ).not.toBeInTheDocument();
      act(() => release.release());
    },
  );
  it("aborts the movie request when its page unmounts", async () => {
    const entered = gate();
    const release = gate();
    let incoming: Request | undefined;
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, async ({ request }) => {
        incoming = request;
        entered.release();
        await release.wait;
        return HttpResponse.json(createMockMovieDetail());
      }),
    );
    const view = await renderMovieDetailWithRoute("550");
    await entered.wait;
    view.unmount();
    await waitFor(() => expect(incoming?.signal.aborted).toBe(true));
    release.release();
  });
});

function CachedDetailCards() {
  const { movies, fetchNextPage } = useInfiniteMovies({
    queryKey: infiniteMoviesKey("browse", undefined, undefined),
    fetcher: ({ pageParam }) =>
      browseMovies({ tmdb_page_start: pageParam }).request.then(
        (response) => response.data,
      ),
  });
  return (
    <>
      <button onClick={() => void fetchNextPage()}>Load next page</button>
      {movies.map((movie) => (
        <MovieCard key={movie.tmdb_id} movie={movie} source="browse" />
      ))}
    </>
  );
}
it("shows a card save over a previously cached detail after the next list page lands", async () => {
  setAuthTokens(token());
  mockViewport(1280, 900, false);
  const next = gate();
  let firstReads = 0;
  let nextReads = 0;
  let detailReads = 0;
  server.use(
    http.get(`${apiBaseUrl}/movies/browse`, async ({ request }) => {
      const second =
        new URL(request.url).searchParams.get("tmdb_page_start") === "2";
      if (second) {
        nextReads++;
        await next.wait;
      } else firstReads++;
      return HttpResponse.json({
        page: second ? 2 : 1,
        total_pages: 2,
        total_results: 2,
        next_tmdb_page_start: second ? null : 2,
        results: [
          createMockMovieListItem({
            tmdb_id: second ? 551 : 550,
            title: second ? "Second movie" : "First movie",
            user_movie_data: null,
          }),
        ],
      });
    }),
    http.get(`${apiBaseUrl}/movies/550`, () => {
      detailReads++;
      return HttpResponse.json(
        createMockMovieDetail({
          tmdb_id: 550,
          title: "First movie",
          user_movie_data: createMockUserMovieData({ tmdb_id: 550 }),
        }),
      );
    }),
    http.get(`${apiBaseUrl}/user-movie-data/550`, () =>
      HttpResponse.json(createMockUserMovieData({ tmdb_id: 550 })),
    ),
    http.patch(`${apiBaseUrl}/user-movie-data/550`, () =>
      HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({ tmdb_id: 550, user_on_watchlist: true }),
        ),
      ),
    ),
  );
  const user = userEvent.setup();
  renderWithoutRouter(
    <TestProviders>
      <MemoryRouter initialEntries={["/browse"]}>
        <AuthContextProvider>
          <Routes>
            <Route path="/browse" element={<CachedDetailCards />} />
            <Route path="/movie/:id" element={<MovieDetail />} />
          </Routes>
          <Toaster />
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
  await user.click(await screen.findByText("First movie", { selector: "a" }));
  await screen.findByRole("heading", { name: "First movie" });
  expect(detailReads).toBe(1);
  await user.click(screen.getByRole("link", { name: "Back to Results" }));
  await screen.findByText("First movie", { selector: "a" });
  await waitFor(() => expect(firstReads).toBe(2));
  await user.click(screen.getByRole("button", { name: "Load next page" }));
  await waitFor(() => expect(nextReads).toBe(1));
  await user.click(screen.getByRole("button", { name: "Watchlist" }));
  await waitFor(() =>
    expect(screen.getByText("Added to watchlist")).toBeVisible(),
  );
  expect(firstReads).toBe(2);
  next.release();
  await screen.findByText("Second movie", { selector: "a" });
  await user.click(screen.getByText("First movie", { selector: "a" }));
  await screen.findByRole("heading", { name: "First movie" });
  await waitFor(() => expect(detailReads).toBe(2));
  expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled();
  expect(firstReads).toBe(2);
});

it("shows the signed-in film log beneath its tracking panel", async () => {
  mockViewport(1280, 900);
  setAuthTokens(token());
  const record = createMockUserMovieData({
    tmdb_id: 550,
    user_watched: true,
    has_entries: true,
    last_logged_on: "2026-11-14",
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () =>
      HttpResponse.json(
        createMockMovieDetail({ tmdb_id: 550, user_movie_data: record }),
      ),
    ),
    http.get(`${apiBaseUrl}/user-movie-data/550/entries`, () =>
      HttpResponse.json({
        record,
        entries: [
          {
            id: 8,
            tmdb_id: 550,
            watched_on: "2026-11-14",
            rating: 7,
            review: "A private film log",
            rewatch: false,
          },
        ],
      }),
    ),
  );
  await renderMovieDetailWithRoute("550");
  const panel = await screen.findByRole("region", { name: "Your film" });
  const log = await screen.findByRole("region", { name: "Your log" });
  expect(await within(log).findByText("A private film log")).toBeVisible();
  expect(
    panel.compareDocumentPosition(log) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it("deleting the film's only entry updates the panel and returns focus to Review or log", async () => {
  mockViewport(1280, 900);
  setAuthTokens(token());
  const entry = {
    id: 8,
    tmdb_id: 550,
    watched_on: "2026-11-14",
    rating: 7,
    review: "Last viewing",
    rewatch: false,
  };
  const record = createMockUserMovieData({
    tmdb_id: 550,
    user_watched: true,
    user_rating: null,
    has_entries: true,
    last_logged_on: entry.watched_on,
  });
  const returned = { ...record, has_entries: false, last_logged_on: null };
  let deleted = false;
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () =>
      HttpResponse.json(
        createMockMovieDetail({ tmdb_id: 550, user_movie_data: record }),
      ),
    ),
    http.get(`${apiBaseUrl}/user-movie-data/550/entries`, () =>
      HttpResponse.json({
        record: deleted ? returned : record,
        entries: deleted ? [] : [entry],
      }),
    ),
    http.delete(`${apiBaseUrl}/user-movie-data/550/entries/8`, () => {
      deleted = true;
      return HttpResponse.json({ entry, record: returned });
    }),
  );
  await renderMovieDetailWithRoute("550");
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Delete entry 1, Nov 14, 2026" }),
  );
  await user.click(
    within(
      await screen.findByRole("alertdialog", { name: "Delete this entry?" }),
    ).getByRole("button", { name: "Delete" }),
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Review or log" })).toHaveFocus(),
  );
  expect(
    screen.queryByRole("region", { name: "Your log" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Watched" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByRole("button", { name: "Watched" })).not.toHaveAttribute(
    "aria-disabled",
    "true",
  );
});
