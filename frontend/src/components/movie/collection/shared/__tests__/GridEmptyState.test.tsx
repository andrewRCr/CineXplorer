import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it } from "vitest";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import { apiBaseUrl } from "@/config/baseUrls";
import Browse from "@/pages/movie/Browse";
import SearchResults from "@/pages/movie/SearchResults";
import { TestProviders } from "@tests/helpers/test-providers";
import { createMockMoviePage } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

/** Explore or Search, with no films to show */
function renderEmpty(address: string) {
  server.use(
    ...["browse", "search"].map((list) =>
      http.get(`${apiBaseUrl}/movies/${list}`, () =>
        HttpResponse.json(createMockMoviePage([])),
      ),
    ),
  );
  render(
    <TestProviders>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route element={<MovieCollectionLayout renderPageHeader={false} />}>
            <Route path="/browse" element={<Browse />} />
            <Route path="/search" element={<SearchResults />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </TestProviders>,
  );
}

it("names the words a search failed with, then offers another search", async () => {
  renderEmpty("/search?query=%20alein%20%26%20co%20");
  const message = await screen.findByText("No films match “alein & co”.");
  expect(message).toBeVisible();
  const advice = screen.getByText("Check the spelling, or try fewer words.");
  const again = screen.getByRole("button", { name: "Search again" });
  expect(message.compareDocumentPosition(advice)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(advice.compareDocumentPosition(again)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(screen.queryByText(/filters/)).not.toBeInTheDocument();
});

it("speaks of filters on Explore, with no button", async () => {
  renderEmpty("/browse?minYear=2030");
  expect(await screen.findByText("No films match your filters.")).toBeVisible();
  expect(screen.getByText("Try fewer or different filters.")).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
