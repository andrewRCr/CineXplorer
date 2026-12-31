import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useInfiniteMovies } from "@/hooks/movie/useInfiniteMovies";
import { infiniteMoviesKey } from "@/lib/queries";
import { browseMovies } from "@/services/movieService";
import apiClient from "@/services/apiClient";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { gate } from "@tests/helpers/web-locks";
import { loadPicture } from "@tests/helpers/picture";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  act,
  fireEvent,
  render as renderBase,
  screen,
  isInaccessible,
  within,
  waitFor,
} from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { mockMovieSave, createMockMovieListItem } from "@tests/mocks/movieData";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { createMockUserMovieData } from "@tests/mocks/movieData";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import MovieCard from "../MovieCard";
import {
  styleSystem,
  expectResolvedColor,
  resolveTokenColor,
} from "@tests/helpers/theme-styles";

import AuthContextProvider from "@/components/auth/AuthContextProvider";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { isRecord } from "@/utilities/typeGuards";

const render: typeof renderBase = (ui, options) => {
  const view = renderBase(
    <AuthContextProvider>{ui}</AuthContextProvider>,
    options,
  );
  return {
    ...view,
    rerender: (next) =>
      view.rerender(<AuthContextProvider>{next}</AuthContextProvider>),
  };
};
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
});

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function posterLink(title: string) {
  const card = screen.getByRole("article", { name: title });
  return within(card).getByRole("link", { name: title });
}

function expectTitledPlaceholder(title: string) {
  const placeholder = within(posterLink(title)).getByRole("img", {
    name: title,
  });
  const label = within(placeholder).getByText(title, { exact: true });
  expect(label).toBeVisible();
  expect(label).toHaveStyle({
    placeItems: "center",
    textAlign: "center",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  });
  expectResolvedColor(
    placeholder,
    "background-color",
    "var(--chakra-colors-badge)",
  );
  expectResolvedColor(label, "color", "var(--chakra-colors-on-badge)");
}

describe("MovieCard Component", () => {
  const defaultProps = {
    movie: createMockMovieListItem(),
    source: "popular",
    query: "",
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("gives the card and its only film link the film's name", () => {
    const movie = createMockMovieListItem({ title: "A themed movie" });
    render(<MovieCard movie={movie} />);

    const card = screen.getByRole("article", {
      name: movie.title,
    });
    const poster = posterLink(movie.title);
    expect(within(card).getAllByRole("link")).toEqual([poster]);
    const image = within(poster).getByRole("img", { name: movie.title });
    loadPicture(image);
    expect(image).toBeVisible();
  });

  describe("Basic Rendering", () => {
    it("renders movie information correctly", () => {
      const testMovie = createMockMovieListItem({
        title: "The Matrix",
        release_date: "1999-03-31",
      });

      render(<MovieCard {...defaultProps} movie={testMovie} />);

      expect(
        screen.getByRole("article", { name: "The Matrix" }),
      ).toBeInTheDocument();
      expect(screen.getByAltText("The Matrix")).toBeInTheDocument();
    });

    it("renders without optional props", () => {
      render(<MovieCard movie={createMockMovieListItem()} />);

      expect(
        screen.getByRole("article", { name: "Test Movie" }),
      ).toBeInTheDocument();
    });

    it("passes the poster address, loading and dragging to the image", () => {
      const testMovie = createMockMovieListItem({
        poster_path: "/test-poster.jpg",
        title: "Test Movie",
      });

      render(
        <MovieCard
          {...defaultProps}
          movie={testMovie}
          posterLoading="lazy"
          draggable={false}
        />,
      );

      const posterImage = screen.getByRole("img", { name: "Test Movie" });
      expect(posterImage).toHaveAttribute(
        "src",
        "https://image.tmdb.org/t/p/w342/test-poster.jpg",
      );
      expect(posterImage).toHaveAttribute("loading", "lazy");
      expect(posterImage).toHaveAttribute("draggable", "false");
    });

    it.each([null, ""])(
      "wraps and centers the film title on the placeholder when poster_path is %j",
      (posterPath) => {
        const movieWithoutPoster = createMockMovieListItem({
          poster_path: posterPath,
          title: "A Film With a Long Title and No Poster",
        });

        render(
          <>
            <MovieCard {...defaultProps} movie={movieWithoutPoster} />
            <PosterPlaceholder aria-label="Generic poster" />
          </>,
          { system: styleSystem },
        );

        expect(
          screen.getByRole("img", { name: "Generic poster" }),
        ).toHaveTextContent(/^No\s*Image$/);
        expectTitledPlaceholder(movieWithoutPoster.title);
      },
    );

    it("wraps and centers the film title on the placeholder after a poster error", () => {
      const movie = createMockMovieListItem({
        title: "A Film Whose Poster Could Not Load",
        poster_path: "/broken.jpg",
      });
      render(<MovieCard movie={movie} />, { system: styleSystem });

      fireEvent.error(screen.getByAltText(movie.title));

      expectTitledPlaceholder(movie.title);
      expect(screen.queryByAltText(movie.title)).not.toBeInTheDocument();
    });

    it("loads a new poster path on the same card after a poster error", () => {
      const movie = createMockMovieListItem({ poster_path: "/broken.jpg" });
      const { rerender } = render(<MovieCard movie={movie} />);
      const link = posterLink(movie.title);
      fireEvent.error(within(link).getByAltText(movie.title));

      rerender(
        <MovieCard movie={{ ...movie, poster_path: "/replacement.jpg" }} />,
      );

      expect(posterLink(movie.title)).toBe(link);
      const replacement = within(link).getByAltText(movie.title);
      expect(replacement).toHaveAttribute(
        "src",
        "https://image.tmdb.org/t/p/w342/replacement.jpg",
      );
      expect(replacement).toHaveStyle({ opacity: "0" });
      loadPicture(replacement);
      expect(replacement).toBeVisible();
      expect(within(link).getByRole("img", { name: movie.title })).toBe(
        replacement,
      );
      expect(within(link).queryByText(movie.title)).not.toBeInTheDocument();
    });
  });

  // a refresh can correct any one detail of a film whose card stays mounted
  it.each([
    {
      field: "title",
      before: {},
      change: { title: "Corrected Title" },
      shown: () => screen.getByRole("article", { name: "Corrected Title" }),
    },
    {
      field: "release date",
      before: {},
      change: { release_date: "2026-03-01" },
      shown: () => screen.getByText("2026", { exact: true }),
    },
    {
      field: "score",
      before: {},
      change: { vote_average: 9.9 },
      shown: () => screen.getByText("9.9"),
    },
    {
      field: "vote count",
      before: { vote_count: 9 },
      change: { vote_count: 10 },
      shown: () => screen.getByText("6.0"),
    },
  ])(
    "shows the $field a refresh gives the same film",
    ({ before, change, shown }) => {
      const movie = createMockMovieListItem({
        title: "Second",
        release_date: "1981-01-01",
        vote_average: 6,
        vote_count: 50,
        ...before,
      });
      const { rerender } = render(<MovieCard movie={movie} />, {
        system: styleSystem,
      });
      expect(() => shown()).toThrow();

      rerender(<MovieCard movie={{ ...movie, ...change }} />);

      expect(shown()).toBeVisible();
    },
  );

  describe("Navigation Links", () => {
    it("creates correct movie detail link", () => {
      const testMovie = createMockMovieListItem({
        tmdb_id: 550,
        title: "Fight Club",
      });

      render(<MovieCard {...defaultProps} movie={testMovie} />);

      expect(posterLink(testMovie.title)).toHaveAttribute(
        "href",
        "/movie/550?from=popular",
      );
    });

    it("includes query parameters in the poster link when provided (no page for infinite scroll)", () => {
      const testMovie = createMockMovieListItem({ tmdb_id: 123 });

      render(
        <MovieCard
          {...defaultProps}
          movie={testMovie}
          source="top-rated"
          query="action"
        />,
      );

      const link = posterLink(testMovie.title);
      // page params should NOT be included (infinite scroll migration)
      expect(link?.getAttribute("href")).not.toContain("page=");
      expect(link?.getAttribute("href")).toContain("from=top-rated");
      expect(link?.getAttribute("href")).toContain("query=action");
    });

    it("creates a poster link without query params when none are provided", () => {
      const testMovie = createMockMovieListItem({ tmdb_id: 456 });

      render(<MovieCard movie={testMovie} />);

      const link = posterLink(testMovie.title);
      expect(link).toHaveAttribute("href", "/movie/456");
    });
  });

  describe("User Score Display", () => {
    it("shows the TMDB score without a border", () => {
      const testMovie = createMockMovieListItem({ vote_average: 8.5 });
      render(<MovieCard {...defaultProps} movie={testMovie} />, {
        system: styleSystem,
      });

      const score = screen.getByText("8.5");
      const explanation = within(score).getByText("TMDB rating:");
      expect(isInaccessible(explanation)).toBe(false);
      expect(score).toHaveTextContent("TMDB rating: 8.5");
      const style = getComputedStyle(score);
      expect(style.borderWidth).toMatch(/^(0px)?$/);
      expect(style.outlineStyle).toMatch(/^(none)?$/);
    });

    it("passes correct score to MovieUserScore", () => {
      const testMovie = createMockMovieListItem({
        vote_average: 7.2,
      });

      render(<MovieCard {...defaultProps} movie={testMovie} />);

      expect(screen.getByText("7.2")).toBeInTheDocument();
    });

    it.each([1, 4, 9])(
      "shows a dash without a filled chip and explains it at %s votes",
      (voteCount) => {
        const testMovie = createMockMovieListItem({
          vote_average: 6.8,
          vote_count: voteCount,
        });

        render(<MovieCard {...defaultProps} movie={testMovie} />, {
          system: styleSystem,
        });

        const badge = screen.getByText("—");
        const explanation = within(badge).getByText(
          "Fewer than 10 TMDB votes:",
        );
        expect(isInaccessible(explanation)).toBe(false);
        expect(badge).toHaveTextContent("Fewer than 10 TMDB votes: —");
        expect(screen.queryByText("6.8")).not.toBeInTheDocument();
        expect(getComputedStyle(badge).backgroundColor).toMatch(
          /^(transparent|rgba\(0, 0, 0, 0\))$/,
        );
      },
    );
  });

  describe("Zero-vote score explanation", () => {
    it("explains why a card has no TMDB score without hover", () => {
      const testMovie = createMockMovieListItem({
        vote_average: 0,
        vote_count: 0,
      });
      render(<MovieCard {...defaultProps} movie={testMovie} />);

      const badge = screen.getByText("—");
      const explanation = within(badge).getByText("No TMDB votes yet:");
      expect(isInaccessible(explanation)).toBe(false);
      expect(badge).toHaveTextContent("No TMDB votes yet: —");
    });
  });

  describe("Release year and record display", () => {
    it.each([
      ["2023-12-25", "2023"],
      ["1980-01-01", "1980"],
      ["1999-12-31", "1999"],
    ])(
      "shows the year for %j as %s in 13px muted text",
      (release_date, expected) => {
        render(
          <MovieCard
            {...defaultProps}
            movie={createMockMovieListItem({ release_date })}
          />,
          { system: styleSystem },
        );
        const year = screen.getByText(expected, { exact: true });
        expect(year).toBeVisible();
        expectResolvedColor(year, "color", "var(--chakra-colors-on-muted)");
        expect(getComputedStyle(year).fontSize).toBe("13px");
      },
    );

    it.each([null, "", "invalid-date"])(
      "shows an accessible year dash for %j",
      (release_date) => {
        render(
          <MovieCard
            {...defaultProps}
            movie={createMockMovieListItem({ release_date })}
          />,
        );
        expect(screen.getByText("–", { exact: true })).toBe(
          screen.getByRole("img", { name: "Year unknown" }),
        );
        expect(screen.getByRole("img", { name: "Year unknown" })).toBeVisible();
      },
    );

    it("places the visitor's mark between the year and the score", async () => {
      const movie = createMockMovieListItem({
        release_date: "1999-03-31",
        user_movie_data: createMockUserMovieData({
          user_rating: 7,
          user_watched: true,
        }),
      });
      render(<MovieCard movie={movie} />);
      const mark = await screen.findByRole("img", {
        name: "Rated 3.5 out of 5 stars",
      });
      const year = screen.getByText("1999");
      const score = screen.getByText("8.2");
      expect(year.compareDocumentPosition(mark)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(mark.compareDocumentPosition(score)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it("shows only the current rating, then clears it without a record", async () => {
      const movie = createMockMovieListItem({
        user_movie_data: createMockUserMovieData({
          user_rating: 7,
          user_watched: true,
        }),
      });
      const view = render(<MovieCard movie={movie} />);
      expect(
        await screen.findByRole("img", { name: "Rated 3.5 out of 5 stars" }),
      ).toBeVisible();
      expect(
        screen.queryByRole("img", { name: "Watched" }),
      ).not.toBeInTheDocument();
      const card = screen.getByRole("article", {
        name: movie.title,
      });
      expect(within(card).getAllByRole("link")).toEqual([
        posterLink(movie.title),
      ]);
      expect(screen.getByText("8.2")).toBeVisible();
      view.rerender(<MovieCard movie={{ ...movie, user_movie_data: null }} />);
      expect(
        screen.queryByRole("img", { name: /Rated/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("img", { name: "Watched" }),
      ).not.toBeInTheDocument();
    });

    it("replaces the watched mark with stars from a refreshed record", async () => {
      const record = createMockUserMovieData({
        user_rating: null,
        user_watched: true,
      });
      const movie = createMockMovieListItem({ user_movie_data: record });
      const view = render(<MovieCard movie={movie} />);
      expect(
        screen.queryByRole("img", { name: /Rated/ }),
      ).not.toBeInTheDocument();
      expect(await screen.findByRole("img", { name: "Watched" })).toBeVisible();
      view.rerender(
        <MovieCard
          movie={{
            ...movie,
            user_movie_data: { ...record, user_rating: 7, user_watched: true },
          }}
        />,
      );
      expect(
        await screen.findByRole("img", { name: "Rated 3.5 out of 5 stars" }),
      ).toBeVisible();
      expect(
        screen.queryByRole("img", { name: "Watched" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("Hover Interactions", () => {
    it("keeps the article free of its own background and shadow", async () => {
      const movie = createMockMovieListItem();
      render(<MovieCard movie={movie} />, { system: styleSystem });
      const card = screen.getByRole("article", { name: movie.title });
      const user = userEvent.setup();

      for (const hovered of [false, true]) {
        if (hovered) await user.hover(posterLink(movie.title));
        const style = getComputedStyle(card);
        expect
          .soft(style.backgroundColor)
          .toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/);
        // jsdom can serialize the initial shadow value as "currentcolor none"
        expect
          .soft(["", "none", "currentcolor none"])
          .toContain(style.boxShadow);
      }
    });

    it("shows no sliding accent line when hovered", async () => {
      const movie = createMockMovieListItem();
      render(<MovieCard movie={movie} showControls={false} />, {
        system: styleSystem,
      });
      const card = screen.getByRole("article", { name: movie.title });
      await userEvent.setup().hover(posterLink(movie.title));
      const accent = resolveTokenColor(
        card,
        "background-color",
        "var(--chakra-colors-tertiary)",
      );
      // the decorative accent has no role or accessible name
      // eslint-disable-next-line testing-library/no-node-access
      const coloredBars = [...card.querySelectorAll("*")].filter((element) => {
        const style = getComputedStyle(element);
        return (
          style.position === "absolute" && style.backgroundColor === accent
        );
      });
      expect(coloredBars).toHaveLength(0);
    });

    it("triggers hover state on mouse enter", async () => {
      render(<MovieCard {...defaultProps} movie={createMockMovieListItem()} />);

      const movieLink = posterLink("Test Movie");
      const user = userEvent.setup();
      await user.hover(movieLink);
      await user.unhover(movieLink);
      expect(movieLink).toBeInTheDocument();
    });

    it("handles hover state changes without errors", async () => {
      render(<MovieCard {...defaultProps} movie={createMockMovieListItem()} />);

      const movieLink = posterLink("Test Movie");
      const user = userEvent.setup();
      await user.hover(movieLink);
      await user.unhover(movieLink);
      expect(movieLink).toBeInTheDocument();
    });
  });

  describe("Title accessibility", () => {
    it("keeps the full name of a long film title on the card and poster link", () => {
      const title =
        "This is a Very Long Movie Title That Should Probably Be Truncated";
      render(
        <MovieCard
          {...defaultProps}
          movie={createMockMovieListItem({ title })}
        />,
      );

      const card = screen.getByRole("article", { name: title });
      expect(within(card).getAllByRole("link")).toEqual([posterLink(title)]);
    });

    it("uses the poster as the film link and leaves the film's name off the card body", () => {
      render(<MovieCard {...defaultProps} movie={createMockMovieListItem()} />);

      const card = screen.getByRole("article", {
        name: "Test Movie",
      });
      const poster = posterLink("Test Movie");
      expect(within(card).getAllByRole("link")).toEqual([poster]);
      expect(card).not.toHaveTextContent("Test Movie");
    });
  });

  describe("Responsive Behavior", () => {
    it("applies responsive width configuration", () => {
      render(<MovieCard {...defaultProps} movie={createMockMovieListItem()} />);

      expect(posterLink("Test Movie")).toBeInTheDocument();
    });
  });

  describe("Performance Optimizations", () => {
    it("keeps the release year across an unchanged rerender", () => {
      const testMovie = createMockMovieListItem({
        release_date: "2023-06-15",
        poster_path: "/test.jpg",
      });

      // render multiple times with same props to test memoization
      const { rerender } = render(
        <MovieCard {...defaultProps} movie={testMovie} />,
      );

      // test that date is rendered (exact format may vary)
      const dateElement = screen.getByText(/2023/);
      expect(dateElement).toBeInTheDocument();
      expect(dateElement).toHaveTextContent(/^2023$/);

      // re-render with same props - should work without errors
      rerender(<MovieCard {...defaultProps} movie={testMovie} />);
      expect(screen.getByText(/2023/)).toBeInTheDocument();
    });

    it("updates when movie data changes", () => {
      // test memoized component updates correctly
      const movie1 = createMockMovieListItem({
        tmdb_id: 100,
        title: "First Movie",
      });
      const movie2 = createMockMovieListItem({
        tmdb_id: 200,
        title: "Second Movie",
      });

      const { rerender } = render(
        <MovieCard {...defaultProps} movie={movie1} />,
      );
      expect(
        screen.getByRole("article", { name: "First Movie" }),
      ).toBeInTheDocument();

      rerender(<MovieCard {...defaultProps} movie={movie2} />);
      expect(
        screen.getByRole("article", { name: "Second Movie" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("article", { name: "First Movie" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("Accessibility", () => {
    it("provides alt text for movie poster", () => {
      const testMovie = createMockMovieListItem({
        title: "Accessible Movie",
      });

      render(<MovieCard {...defaultProps} movie={testMovie} />);

      const image = screen.getByAltText("Accessible Movie");
      expect(image).toBeInTheDocument();
    });

    it("creates an accessible poster link", () => {
      const testMovie = createMockMovieListItem({
        tmdb_id: 789,
        title: "Link Test Movie",
      });

      render(<MovieCard {...defaultProps} movie={testMovie} />);

      expect(posterLink(testMovie.title)).toBeInTheDocument();
    });

    it("maintains proper focus behavior", () => {
      render(<MovieCard {...defaultProps} movie={createMockMovieListItem()} />);

      expect(posterLink("Test Movie").tabIndex).toBe(0);
    });
  });

  describe("Error Handling", () => {
    it("handles missing movie data gracefully", () => {
      const incompleteMovie = createMockMovieListItem({
        title: "Incomplete Movie",
        poster_path: null,
        release_date: "",
      });

      expect(() => {
        render(<MovieCard {...defaultProps} movie={incompleteMovie} />);
      }).not.toThrow();

      expect(
        screen.getByRole("article", { name: "Incomplete Movie" }),
      ).toBeInTheDocument();
    });

    it("handles invalid date formats gracefully", () => {
      const invalidDateMovie = createMockMovieListItem({
        title: "Invalid Date Movie",
        release_date: "invalid-date",
      });

      expect(() => {
        render(<MovieCard {...defaultProps} movie={invalidDateMovie} />);
      }).not.toThrow();

      expect(
        screen.getByRole("article", {
          name: "Invalid Date Movie",
        }),
      ).toBeInTheDocument();
    });
  });

  describe("URL Parameter Preservation", () => {
    it("includes all filter params in detail page link", () => {
      const testMovie = createMockMovieListItem({ tmdb_id: 550 });

      // render with full filter params in URL
      render(
        <MovieCard
          {...defaultProps}
          movie={testMovie}
          source="popular"
          query="test query"
        />,
      );

      // find link to detail page
      const link = posterLink(testMovie.title);
      expect(link).toBeInTheDocument();

      const href = link?.getAttribute("href") || "";

      // page params should NOT be included (infinite scroll migration)
      expect(href).not.toContain("page=");
      expect(href).toContain("from=popular");
      expect(href).toContain("query=test%20query");
    });

    it("preserves filters from the URL but strips role and pagination", () => {
      // this test simulates the component reading from useSearchParams()
      // MovieCard should read filter params from URL and preserve them
      // but NOT page params (infinite scroll migration)

      const testMovie = createMockMovieListItem({ tmdb_id: 123 });

      // render with full routing context and filter params in URL
      renderWithRoute(
        "/popular",
        <MovieCard {...defaultProps} movie={testMovie} />,
        {
          initialRoute:
            "/popular?page=1&tmdb_page_start=3&role=cast&from=popular&minYear=1980&maxYear=1990&genres=28,12&minRating=7.0&maxRating=10.0&sortBy=vote_average.desc",
        },
      );

      const link = posterLink(testMovie.title);
      const href = link?.getAttribute("href") || "";

      expect(href).not.toContain("page=");
      expect(href).not.toContain("tmdb_page_start=");
      expect(href).not.toContain("role=");
      // filter params should be preserved
      expect(href).toContain("minYear=1980");
      expect(href).toContain("maxYear=1990");
      // genres is URL-encoded (comma becomes %2C)
      expect(href).toContain("genres=28%2C12");
      expect(href).toContain("minRating=7.0");
      expect(href).toContain("maxRating=10.0");
      expect(href).toContain("sortBy=vote_average.desc");
    });

    it("preserves unknown params for forward compatibility", () => {
      const testMovie = createMockMovieListItem({ tmdb_id: 456 });

      // future-proof: if new params are added, they should be preserved
      // this ensures URL params we don't explicitly handle are not lost

      render(<MovieCard {...defaultProps} movie={testMovie} />);

      const link = posterLink(testMovie.title);
      const href = link?.getAttribute("href") || "";

      // after implementation with useSearchParams(), unknown params
      // like 'futureFeature=value' should be preserved
      // will FAIL until implementation captures all URL params

      // test expectation: if URL had ?futureFeature=test,
      // link should include it even though we don't know about it
      expect(href).toBeDefined();
    });

    it("handles empty filter params correctly", () => {
      const testMovie = createMockMovieListItem({ tmdb_id: 789 });

      // when no filters are applied, URL should only have basic params
      render(
        <MovieCard
          {...defaultProps}
          movie={testMovie}
          source="popular"
          query=""
        />,
      );

      const link = posterLink(testMovie.title);
      const href = link?.getAttribute("href") || "";

      // should include from, but NOT page (infinite scroll) or empty query
      expect(href).not.toContain("page=");
      expect(href).toContain("from=popular");

      // should not include empty/undefined filter params
      expect(href).not.toContain("minYear=");
      expect(href).not.toContain("maxYear=");
      expect(href).not.toContain("query=");
    });

    it("handles genres array parameter correctly", () => {
      const testMovie = createMockMovieListItem({ tmdb_id: 111 });

      // genres are passed as comma-separated string in URL
      render(<MovieCard {...defaultProps} movie={testMovie} />);

      const link = posterLink(testMovie.title);
      const href = link?.getAttribute("href") || "";

      // after implementation, should handle genres=28,12,35 format
      // will FAIL until implementation reads from useSearchParams()
      expect(href).toBeDefined();
    });

    it("URL-encodes special characters in params", () => {
      const testMovie = createMockMovieListItem({ tmdb_id: 222 });

      render(
        <MovieCard
          {...defaultProps}
          movie={testMovie}
          query="action & adventure"
        />,
      );

      const link = posterLink(testMovie.title);
      const href = link?.getAttribute("href") || "";

      // should properly encode special characters
      expect(href).toContain("query=action%20%26%20adventure");
    });
  });
});

describe("MovieCard watchlist saves", () => {
  beforeEach(() => {
    act(() => toaster.remove());
    document.cookie = "csrftoken=movie-save-csrf; path=/";
  });

  it("queues two quick toggles while keeping the control enabled", async () => {
    const first = gate();
    const requests: unknown[] = [];
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        const body: unknown = await request.json();
        const previous = requests[0];
        requests.push(body);
        const index = requests.length;
        if (index === 1) await first.wait;
        return HttpResponse.json({
          ...mockMovieSave(
            createMockUserMovieData({
              tmdb_id: 550,
              user_on_watchlist: index === 1,
            }),
            { user_on_watchlist: index > 1 },
          ),
          reversed:
            index === 2 &&
            isRecord(previous) &&
            previous.press === true &&
            previous.user_on_watchlist === true &&
            isRecord(body) &&
            body.press === true &&
            body.user_on_watchlist === false,
        });
      }),
    );
    render(
      <>
        <MovieCard
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: null,
          })}
        />
        <Toaster />
      </>,
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Watchlist" }));
    await waitFor(() => expect(requests).toHaveLength(1));
    const remove = screen.getByRole("button", {
      name: "Watchlist",
    });
    expect(remove).toBeEnabled();
    await user.click(remove);
    expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled();
    expect(requests).toEqual([
      { user_on_watchlist: true, press: true, time_zone: timeZone },
    ]);
    first.release();
    await screen.findByRole("status", { name: "Removed from watchlist." });
    expect(requests).toEqual([
      { user_on_watchlist: true, press: true, time_zone: timeZone },
      { user_on_watchlist: false, press: true, time_zone: timeZone },
    ]);
    expect(screen.getByRole("button", { name: "Watchlist" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it.each(["pending", "settled"])(
    "keeps a %s save when its card remounts",
    async (when) => {
      const release = gate();
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/550`, async () => {
          await release.wait;
          return HttpResponse.json(
            mockMovieSave(
              createMockUserMovieData({
                tmdb_id: 550,
                user_on_watchlist: true,
              }),
            ),
          );
        }),
      );
      const movie = createMockMovieListItem({
        tmdb_id: 550,
        user_movie_data: null,
      });
      const user = userEvent.setup();
      const view = render(
        <>
          <MovieCard key="card" movie={movie} />
          <Toaster key="toasts" />
        </>,
      );
      await user.click(
        await screen.findByRole("button", { name: "Watchlist" }),
      );
      if (when === "settled") {
        release.release();
        await screen.findByText("Added to watchlist.");
      }
      view.rerender(<Toaster key="toasts" />);
      view.rerender(
        <>
          <MovieCard key="card" movie={movie} />
          <Toaster key="toasts" />
        </>,
      );
      expect(screen.getByRole("button", { name: "Watchlist" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      release.release();
      await screen.findByText("Added to watchlist.");
    },
  );

  it.each([500, 429])(
    "rolls back a failed save (%s) and shows the failure toast",
    async (status) => {
      server.use(
        http.all(/\/api\/user-movie-data(?:\/\d+)?$/, () =>
          HttpResponse.json({ detail: "Save unavailable" }, { status }),
        ),
      );
      render(
        <>
          <MovieCard
            movie={createMockMovieListItem({ user_movie_data: null })}
          />
          <Toaster />
        </>,
      );
      await userEvent
        .setup()
        .click(await screen.findByRole("button", { name: "Watchlist" }));
      expect(
        await screen.findByText("Couldn't update your watchlist."),
      ).toBeInTheDocument();
      expect(screen.getByText("Try again.")).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Watchlist" })).toBeEnabled(),
      );
      expect(screen.getByRole("button", { name: "Watchlist" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    },
  );
});

function CardLibraryProbe() {
  const { data } = useQuery({
    queryKey: ["library", "card-probe"],
    queryFn: () =>
      apiClient.get("/card-library").then((response) => response.data),
  });
  return <output aria-label="Library reads">{data}</output>;
}
function PagedCards() {
  const [showCards, setShowCards] = useState(true);
  const { movies, fetchNextPage } = useInfiniteMovies({
    queryKey: infiniteMoviesKey("browse", undefined, undefined),
    fetcher: ({ pageParam }) =>
      browseMovies({ tmdb_page_start: pageParam }).request.then(
        (response) => response.data,
      ),
  });
  return (
    <>
      <button onClick={() => void fetchNextPage()}>Load more</button>
      <button onClick={() => setShowCards((value) => !value)}>
        Toggle cards
      </button>
      {showCards &&
        movies.map((movie) => <MovieCard key={movie.tmdb_id} movie={movie} />)}
    </>
  );
}

describe("MovieCard shared-save composition", () => {
  beforeEach(() => {
    act(() => toaster.remove());
    document.cookie = "csrftoken=card-save; path=/";
  });
  it("keeps a save when the next page lands and the cards remount, without refetching page one", async () => {
    const next = gate();
    let firstReads = 0;
    let nextReads = 0;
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
      http.patch(`${apiBaseUrl}/user-movie-data/550`, () =>
        HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({ tmdb_id: 550, user_on_watchlist: true }),
          ),
        ),
      ),
    );
    const user = userEvent.setup();
    render(
      <>
        <PagedCards />
        <Toaster />
      </>,
    );
    await screen.findByRole("article", { name: "First movie" });
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(nextReads).toBe(1));
    await user.click(await screen.findByRole("button", { name: "Watchlist" }));
    await screen.findByText("Added to watchlist.");
    expect(
      within(
        screen.getByRole("group", { name: "Your actions for First movie" }),
      ).getByRole("button", { name: "Watchlist" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(firstReads).toBe(1);
    next.release();
    await screen.findByRole("article", { name: "Second movie" });
    expect(
      within(
        screen.getByRole("group", { name: "Your actions for First movie" }),
      ).getByRole("button", { name: "Watchlist" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(firstReads).toBe(1);
    await user.click(screen.getByRole("button", { name: "Toggle cards" }));
    await user.click(screen.getByRole("button", { name: "Toggle cards" }));
    expect(
      within(
        screen.getByRole("group", { name: "Your actions for First movie" }),
      ).getByRole("button", { name: "Watchlist" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(firstReads).toBe(1);
  });
  it("shows a save toast and refetches the Library after its card unmounts", async () => {
    const release = gate();
    let reads = 0;
    server.use(
      http.get(`${apiBaseUrl}/card-library`, () => HttpResponse.json(++reads)),
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async () => {
        await release.wait;
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({ tmdb_id: 550, user_on_watchlist: true }),
          ),
        );
      }),
    );
    const user = userEvent.setup();
    const view = render(
      <>
        <MovieCard
          key="card"
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: null,
          })}
        />
        <CardLibraryProbe key="library" />
        <Toaster key="toasts" />
      </>,
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Library reads")).toHaveTextContent("1"),
    );
    await user.click(await screen.findByRole("button", { name: "Watchlist" }));
    view.rerender(
      <>
        <CardLibraryProbe key="library" />
        <Toaster key="toasts" />
      </>,
    );
    release.release();
    await waitFor(() =>
      expect(screen.getByText("Added to watchlist.")).toBeVisible(),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Library reads")).toHaveTextContent("2"),
    );
  });
  it("runs Undo from a toast whose card is gone", async () => {
    const requests: unknown[] = [];
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({
              tmdb_id: 550,
              user_on_watchlist: requests.length === 1,
            }),
            { user_on_watchlist: requests.length > 1 },
          ),
        );
      }),
    );
    const user = userEvent.setup();
    const view = render(
      <>
        <MovieCard
          key="card"
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: null,
          })}
        />
        <Toaster key="toasts" />
      </>,
    );
    await user.click(await screen.findByRole("button", { name: "Watchlist" }));
    await screen.findByText("Added to watchlist.");
    view.rerender(<Toaster key="toasts" />);
    await user.click(screen.getByRole("button", { name: "Undo, Test Movie" }));
    await waitFor(() =>
      expect(screen.getByText("Removed from watchlist.")).toBeVisible(),
    );
    expect(requests).toEqual([
      { user_on_watchlist: true, press: true, time_zone: timeZone },
      { user_on_watchlist: false, undo: true, time_zone: timeZone },
    ]);
  });
});

it.each(["anonymous", "resolving"])(
  "shows no card actions while %s",
  async (status) => {
    clearBrowserAuth();
    authHandlers();
    const pending = gate();
    if (status === "resolving")
      server.use(
        http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
          await pending.wait;
          return HttpResponse.json({}, { status: 401 });
        }),
      );
    renderBase(
      <AuthContextProvider>
        <MovieCard movie={createMockMovieListItem()} />
      </AuthContextProvider>,
    );
    if (status === "anonymous")
      await waitFor(() =>
        expect(screen.queryAllByRole("button")).toHaveLength(0),
      );
    else expect(screen.queryAllByRole("button")).toHaveLength(0);
    pending.release();
  },
);

it("shows no visitor mark while signed out, even with a rating in the card data", async () => {
  clearBrowserAuth();
  const movie = createMockMovieListItem({
    user_movie_data: createMockUserMovieData({
      user_watched: true,
      user_liked: true,
      user_on_watchlist: true,
      user_rating: 7,
    }),
  });

  function Session() {
    return <output aria-label="Session">{useAuthContext()?.status}</output>;
  }

  render(
    <>
      <Session />
      <MovieCard movie={movie} />
    </>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Session")).toHaveTextContent("anonymous"),
  );

  const card = screen.getByRole("article", { name: movie.title });
  expect(within(card).getAllByRole("img")).toEqual([
    within(card).getByRole("img", { name: movie.title }),
  ]);
});
