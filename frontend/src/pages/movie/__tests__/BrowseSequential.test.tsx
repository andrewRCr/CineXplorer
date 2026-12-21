import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { TestProviders } from "@tests/helpers/test-providers";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import { apiBaseUrl } from "@/config/baseUrls";
import type { MovieListResponse } from "@/types/movie";
import BrowseSequential from "../BrowseSequential";

const browseUrl = `${apiBaseUrl}/movies/browse`;

const browsePage = (
  titles: string[],
  firstId: number,
  nextCursor: number | null,
  totals = { total_pages: 13, total_results: 260 },
): MovieListResponse => ({
  page: 1,
  results: titles.map((title, index) =>
    createMockMovieListItem({
      tmdb_id: firstId + index,
      title,
      runtime: 0,
      user_movie_data: null,
    }),
  ),
  ...totals,
  next_tmdb_page_start: nextCursor,
});

// each short page with a continuation reads six TMDB pages. the third request
// reaches the end of the upstream results on page 13.
const pagesByCursor = new Map<string | null, MovieListResponse>([
  [null, browsePage(["Alpha One", "Alpha Two", "Alpha Three"], 1, 7)],
  ["7", browsePage(["Bravo One", "Bravo Two"], 4, 13)],
  ["13", browsePage(["Charlie One", "Charlie Two"], 6, null)],
]);

const renderSequentialBrowse = () =>
  render(
    <TestProviders>
      <MemoryRouter initialEntries={["/browse/sequential"]}>
        <Routes>
          <Route
            path="/browse/sequential"
            element={
              <MovieCollectionLayout showBrowseControls renderPageHeader />
            }
          >
            <Route index element={<BrowseSequential />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </TestProviders>,
  );

describe("BrowseSequential", () => {
  it("counts the results range from the pages before, whatever their sizes", async () => {
    server.use(
      http.get(browseUrl, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("tmdb_page_start");
        const page = pagesByCursor.get(cursor);
        return page
          ? HttpResponse.json(page)
          : HttpResponse.json({ detail: "Unexpected cursor" }, { status: 400 });
      }),
    );
    const user = userEvent.setup();
    renderSequentialBrowse();

    expect(
      await screen.findByRole("article", { name: "Alpha Three" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Showing 1-3 of 260 results").length,
    ).toBeGreaterThan(0);

    const showNextPage = async () => {
      const [nextButton] = screen.getAllByRole("button", { name: "Next page" });
      if (!nextButton) throw new Error("No next page button");
      await user.click(nextButton);
    };

    await showNextPage();
    expect(
      await screen.findByRole("article", { name: "Bravo Two" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Showing 4-5 of 260 results").length,
    ).toBeGreaterThan(0);

    // pages of 3 and 2 come before, so the third page holds results 6-7
    await showNextPage();
    expect(
      await screen.findByRole("article", { name: "Charlie Two" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Showing 6-7 of 260 results").length,
    ).toBeGreaterThan(0);
  });
});

it("keeps its Browse title without release-window tabs", async () => {
  server.use(
    http.get(browseUrl, () =>
      HttpResponse.json(
        browsePage(["Alpha One"], 1, null, {
          total_pages: 1,
          total_results: 1,
        }),
      ),
    ),
  );
  renderSequentialBrowse();
  await screen.findByRole("article", { name: "Alpha One" });
  expect(screen.getByText("Browse")).toBeVisible();
  expect(
    screen.queryByRole("navigation", { name: "Release windows" }),
  ).not.toBeInTheDocument();
});

it("shows empty results guidance with pagination controls hidden and inert", async () => {
  server.use(
    http.get(browseUrl, () =>
      HttpResponse.json({
        page: 1,
        results: [],
        total_pages: 0,
        total_results: 0,
        next_tmdb_page_start: null,
      } satisfies MovieListResponse),
    ),
  );
  renderSequentialBrowse();
  expect(
    await screen.findByText("No movies found matching your filters."),
  ).toBeVisible();
  expect(
    screen.getByText("Try adjusting your search criteria or filters."),
  ).toBeVisible();
  for (const control of screen.getAllByRole("button", {
    name: "Next page",
    hidden: true,
  })) {
    expect(control).not.toBeVisible();
    expect(getComputedStyle(control).pointerEvents).toBe("none");
  }
});
