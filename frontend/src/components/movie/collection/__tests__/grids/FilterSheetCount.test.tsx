import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { TestProviders } from "@tests/helpers/test-providers";
import { mockViewport } from "@tests/helpers/viewport";
import { server } from "@tests/mocks/server";
import { ShellProvider } from "@/components/layout/shell/ShellProvider";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import SequentialMovieGrid from "@/components/movie/collection/SequentialMovieGrid";
import VirtualizedMovieGrid from "@/components/movie/collection/VirtualizedMovieGrid";
import {
  browsePage,
  browseUrl,
  holdBrowsePage,
  serveBrowse,
} from "./grid-test-utils";

beforeEach(() => mockViewport(390, 844));

async function openFilters(
  path: "/browse" | "/browse/sequential" = "/browse",
  grid = <VirtualizedMovieGrid />,
) {
  render(
    <TestProviders>
      <MemoryRouter initialEntries={[path]}>
        <ShellProvider>
          <Routes>
            <Route
              path={path}
              element={<MovieCollectionLayout showBrowseControls />}
            >
              <Route index element={grid} />
            </Route>
          </Routes>
        </ShellProvider>
      </MemoryRouter>
    </TestProviders>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Filters" }));
  await screen.findByRole("dialog", { name: "Filters" });
  // the open sheet takes focus a frame later
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Genre Any" })).toHaveFocus(),
  );
  return user;
}

const failBrowse = () =>
  server.use(
    http.get(browseUrl, () => new HttpResponse(null, { status: 500 })),
  );

describe("the button at the foot of a phone's filters", () => {
  it.each<[string, () => void, string]>([
    [
      "films",
      () => serveBrowse(() => browsePage(1, 20, 1970)),
      "Show 1,970 films",
    ],
    ["one film", () => serveBrowse(() => browsePage(1, 1)), "Show 1 film"],
    [
      "more films than can be counted",
      () => serveBrowse(() => browsePage(1, 20, 12_000)),
      "Show 10,000+ films",
    ],
    [
      "films still loading",
      () => serveBrowse(() => holdBrowsePage(browsePage(1, 20)).response),
      "Show films",
    ],
    ["an error", failBrowse, "Films didn't load"],
    ["no films", () => serveBrowse(() => browsePage(1, 0)), "No films match"],
  ])("with %s says so, and closes the sheet", async (_, serve, words) => {
    serve();
    const user = await openFilters();
    await user.click(await screen.findByRole("button", { name: words }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus(),
    );
  });

  it("follows a choice made in the sheet, through its loading", async () => {
    const drama = holdBrowsePage(browsePage(21, 12));
    serveBrowse((_, params) =>
      params.has("genres") ? drama.response : browsePage(1, 20, 1970),
    );
    const user = await openFilters();
    expect(
      await screen.findByRole("button", { name: "Show 1,970 films" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Genre Any" }));
    await user.click(screen.getByRole("checkbox", { name: "Drama" }));
    expect(
      await screen.findByRole("button", { name: "Show films" }),
    ).toBeVisible();
    drama.release();
    expect(
      await screen.findByRole("button", { name: "Show 12 films" }),
    ).toBeVisible();
  });

  it("gives no number on a page that reports none", async () => {
    serveBrowse(() => browsePage(1, 20, 1970));
    await openFilters("/browse/sequential", <SequentialMovieGrid />);
    // the page has its films, so the words aren't those of a list that loads
    expect(
      await screen.findByRole("article", { name: "Movie 1", hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show films" })).toBeVisible();
  });
});

describe("the foot of a tablet's filters", () => {
  beforeEach(() => mockViewport(768, 720));

  it.each<[string, () => void, string]>([
    ["films", () => serveBrowse(() => browsePage(1, 20, 1970)), "1,970 films"],
    ["one film", () => serveBrowse(() => browsePage(1, 1)), "1 film"],
    [
      "many films",
      () => serveBrowse(() => browsePage(1, 20, 12_000)),
      "10,000+ films",
    ],
    ["an error", failBrowse, "Films didn't load"],
    ["no films", () => serveBrowse(() => browsePage(1, 0)), "No films match"],
  ])("shows %s as plain text", async (_, serve, words) => {
    serve();
    await openFilters();
    const popup = within(screen.getByRole("dialog", { name: "Filters" }));
    expect(await popup.findByText(words, { exact: true })).toBeVisible();
    expect(popup.queryByRole("button", { name: words })).toBeNull();
  });

  it("leaves the count empty until the first films load", async () => {
    const films = holdBrowsePage(browsePage(1, 1));
    serveBrowse(() => films.response);
    await openFilters();
    const dialog = screen.getByRole("dialog", { name: "Filters" });
    expect(dialog).toHaveTextContent(
      /^Genre\s*AnyYear\s*AnyRating\s*AnyCertification\s*AnyLanguage\s*AnyClear all$/,
    );
    films.release();
    expect(await within(dialog).findByText("1 film")).toBeVisible();
  });
});
