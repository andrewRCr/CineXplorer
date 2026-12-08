import { useLayoutEffect } from "react";
import {
  useIsFetching,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import { libraryKey } from "@/lib/queries";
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
import Library from "@/pages/user/Library";
import Watchlist from "@/pages/user/Watchlist";

const pages = [
  {
    name: "Watchlist",
    Component: Watchlist,
    path: "/watchlist",
    list: "Next Up",
    listFilter: "next_up",
    grid: "Later",
    gridFilter: "watchlist",
    gridError: "Couldn't load your watchlist.",
    stripTitle: "What do you want to see next?",
    stripText:
      "Put films here in the order you want to see them. Add any film below, or search for one above.",
    emptyTitle: "Your watchlist is empty",
    emptyText: "Add a film you want to see, or explore films to find one.",
  },
  {
    name: "Library",
    Component: Library,
    path: "/library",
    list: "Favorites",
    listFilter: "favorite",
    grid: "Watched",
    gridFilter: "watched",
    gridError: "Couldn't load your films.",
    stripTitle: "Your favorite films, in your own order",
    stripText:
      "Search for any film above to keep it here. A favorite is also liked and marked watched.",
    emptyTitle: "Your Library is empty",
    emptyText:
      "Films you watch land here. Add a favorite, log a film, or explore films to find one.",
  },
] as const;
type FilmPage = (typeof pages)[number];
type Read = "list" | "grid";

beforeEach(() => {
  prepareLibrary();
  mockViewport(390, 800);
  supplyListGeometry({ x: 374, y: 800 });
});

function ReadObserver({ capture }: { capture: (client: QueryClient) => void }) {
  const client = useQueryClient();
  useLayoutEffect(() => capture(client), [capture, client]);
  const reads = useIsFetching({ queryKey: libraryKey });
  return <output aria-label="Film reads in progress">{reads}</output>;
}

function visit({ Component, path }: FilmPage, search = "") {
  let client: QueryClient | undefined;
  const { container } = renderLibrary(
    <EntryDialogHost>
      <Component />
      <ReadObserver
        capture={(current) => {
          client = current;
        }}
      />
    </EntryDialogHost>,
    path + search,
  );
  const refresh = () => {
    if (!client) throw new Error("Missing query client");
    return client.invalidateQueries({ queryKey: libraryKey });
  };
  return { container, refresh };
}

function readsInProgress(count: number) {
  return waitFor(() =>
    expect(screen.getByLabelText("Film reads in progress")).toHaveTextContent(
      String(count),
    ),
  );
}

function answer(
  page: FilmPage,
  reply: (read: Read, request: Request) => Response | Promise<Response>,
) {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      if (
        params.get(page.listFilter) === "true" &&
        params.get("sort") === "place"
      )
        return reply("list", request);
      if (params.get(page.gridFilter) === "true") return reply("grid", request);
      return undefined;
    }),
  );
}

function holdReads() {
  const reads = { list: gate(), grid: gate() };
  onTestFinished(() => {
    reads.list.release();
    reads.grid.release();
  });
  return reads;
}

function unavailable() {
  return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
}

function rankedFilm(id: number) {
  const film = storedFilm(id);
  return {
    ...film,
    user_movie_data: createMockUserMovieData({
      ...film.user_movie_data,
      user_next_up: true,
      user_favorite: true,
      user_rating: null,
    }),
  };
}

function expectEmptyPage(page: FilmPage) {
  expect(screen.getByText(page.emptyTitle)).toBeVisible();
  expect(screen.getByText(page.emptyText)).toBeVisible();
  expect(screen.getByRole("link", { name: "Explore films" })).toHaveAttribute(
    "href",
    "/browse",
  );
  if (page.name === "Library") {
    expect(screen.getByRole("button", { name: "Log a film" })).toBeVisible();
  }
  for (const name of [page.list, page.grid]) {
    expect(
      screen.queryByRole("heading", { name, level: 2 }),
    ).not.toBeInTheDocument();
  }
  expect(
    screen.getByRole("heading", { name: page.name, level: 1 }),
  ).toBeInTheDocument();
}

for (const page of pages) {
  it(`waits for an empty ${page.list} before showing its strip and ${page.grid}`, async () => {
    const held = holdReads();
    answer(page, async (read, request) => {
      await held[read].wait;
      return libraryMoviesResponse(request, [storedFilm(1)]);
    });
    visit(page);
    await readsInProgress(2);
    held.grid.release();
    await readsInProgress(1);
    expect(
      screen.queryByRole("heading", { name: page.grid, level: 2 }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("grid", { name: "Films" }),
    ).not.toBeInTheDocument();
    held.list.release();

    const list = await screen.findByRole("region", { name: page.list });
    expect(
      within(list).getByRole("heading", { name: page.list, level: 2 }),
    ).toBeVisible();
    expect(within(list).getByText(page.stripTitle)).toBeVisible();
    expect(within(list).getByText(page.stripText)).toBeVisible();
    const grid = screen.getByRole("heading", { name: page.grid, level: 2 });
    expect(list.compareDocumentPosition(grid)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(
      await screen.findByRole("article", { name: "Film 1" }),
    ).toBeVisible();
  });

  for (const last of ["list", "grid"] as const) {
    it(`shows the ${page.name} empty page after the ${last} answers empty last`, async () => {
      mockViewport(1024, 800);
      const held = holdReads();
      answer(page, async (read, request) => {
        await held[read].wait;
        return libraryMoviesResponse(request, []);
      });
      visit(page);
      await readsInProgress(2);
      held[last === "list" ? "grid" : "list"].release();
      await readsInProgress(1);
      expect(screen.queryByText(page.emptyTitle)).not.toBeInTheDocument();
      held[last].release();
      await screen.findByText(page.emptyTitle);
      expectEmptyPage(page);
      expect(
        getComputedStyle(
          screen.getByRole("heading", { name: page.name, level: 1 }),
        ).clip,
      ).toMatch(/^rect\(/);
    });
  }

  it(`shows ${page.name} sections and Retry when a first read fails`, async () => {
    const failedRead = gate();
    onTestFinished(failedRead.release);
    let fail = true;
    answer(page, async (read, request) => {
      if (fail && read === "list") {
        await failedRead.wait;
        return unavailable();
      }
      return libraryMoviesResponse(request, []);
    });
    visit(page);
    await readsInProgress(1);
    failedRead.release();
    await readsInProgress(0);
    expect(screen.queryByText(page.emptyTitle)).not.toBeInTheDocument();
    expect(
      await screen.findByText(`Couldn't load ${page.list}.`),
    ).toBeVisible();
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(
      screen.getByRole("heading", { name: page.grid, level: 2 }),
    ).toBeVisible();
    fail = false;
    await userEvent.setup().click(retry);
    await screen.findByText(page.emptyTitle);
    expectEmptyPage(page);
  });

  it(`keeps the ${page.list} search focused on touch when a refresh fills the empty page`, async () => {
    mockViewport(390, 800, true);
    let movies: ReturnType<typeof rankedFilm>[] = [];
    answer(page, (_read, request) => libraryMoviesResponse(request, movies));
    const { refresh } = visit(page);
    await screen.findByText(page.emptyTitle);
    const name = `Add a film to ${page.list}`;
    const original = screen.getByRole("combobox", { name });
    const user = userEvent.setup();
    await user.type(original, "Fi");
    expect(original).toHaveFocus();
    expect(original).toHaveAttribute("aria-expanded", "true");

    movies = [rankedFilm(1)];
    await act(refresh);
    const list = within(await screen.findByRole("region", { name: page.list }));
    expect(await list.findByRole("article", { name: "Film 1" })).toBeVisible();
    const replacement = list.getByRole("combobox", { name });
    expect(replacement).toHaveFocus();
    expect(replacement).toHaveValue("Fi");
    expect(replacement).toHaveAttribute("aria-expanded", "true");
  });

  for (const result of ["empty", "film", "error"] as const) {
    it(`keeps the ${page.name} empty page and link focus through a refresh that returns ${result}`, async () => {
      const held = holdReads();
      let refreshing = false;
      answer(page, async (read, request) => {
        if (refreshing) {
          await held[read].wait;
          if (result === "error" && read === "grid") return unavailable();
        }
        return libraryMoviesResponse(
          request,
          refreshing && result === "film" ? [storedFilm(1)] : [],
        );
      });
      const { refresh } = visit(page);
      await screen.findByText(page.emptyTitle);
      const link = screen.getByRole("link", { name: "Explore films" });
      act(() => link.focus());
      expect(link).toHaveFocus();

      refreshing = true;
      let settled = Promise.resolve();
      act(() => {
        settled = refresh();
      });
      await readsInProgress(2);
      expect(link).toHaveFocus();
      expect(screen.getByText(page.emptyTitle)).toBeVisible();

      held.list.release();
      await readsInProgress(1);
      expect(link).toHaveFocus();
      expect(screen.getByText(page.emptyTitle)).toBeVisible();
      await act(async () => {
        held.grid.release();
        await settled;
      });
      if (result === "empty") {
        await readsInProgress(0);
        expect(link).toHaveFocus();
        expectEmptyPage(page);
      } else {
        await readsInProgress(0);
        expect(screen.queryByText(page.emptyTitle)).not.toBeInTheDocument();
        if (result === "film") {
          expect(
            await screen.findByRole("article", { name: "Film 1" }),
          ).toBeVisible();
        } else {
          expect(await screen.findByText(page.gridError)).toBeVisible();
          expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
        }
        expect(
          screen.getByRole("heading", { name: page.list, level: 2 }),
        ).toBeVisible();
        await waitFor(() =>
          expect(
            screen.getByRole("heading", { name: page.name, level: 1 }),
          ).toHaveFocus(),
        );
      }
    });
  }

  it(`moves focus from Arrange ${page.list} to the page heading when both reads empty`, async () => {
    const held = holdReads();
    let refreshing = false;
    answer(page, async (read, request) => {
      if (refreshing) await held[read].wait;
      return libraryMoviesResponse(
        request,
        refreshing ? [] : [rankedFilm(1), rankedFilm(2)],
      );
    });
    const { refresh } = visit(page);
    await readsInProgress(0);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Arrange" }));
    const dialog = await screen.findByRole("dialog", {
      name: `Arrange ${page.list}`,
    });
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Done" }),
      ).toHaveFocus(),
    );

    refreshing = true;
    act(() => {
      void refresh();
    });
    await readsInProgress(2);
    held.grid.release();
    await readsInProgress(1);
    held.list.release();
    await screen.findByText(page.emptyTitle);
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: `Arrange ${page.list}` }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: page.name, level: 1 }),
      ).toHaveFocus();
    });
  });
}

it("shows where films land when the only watchlist film is ranked", async () => {
  const page = pages[0];
  answer(page, (_read, request) =>
    libraryMoviesResponse(request, [rankedFilm(1)]),
  );
  visit(page);
  const list = await screen.findByRole("region", { name: "Next Up" });
  expect(
    await within(list).findByRole("article", { name: "Film 1" }),
  ).toBeVisible();
  await readsInProgress(0);
  expect(screen.queryByText(page.emptyTitle)).not.toBeInTheDocument();
  const later = screen.getByRole("region", { name: "Rest of your watchlist" });
  expect(
    within(later).getByText("Films you add to your watchlist land here."),
  ).toBeVisible();
});

it.each([
  { first: "list", last: "grid", firstAnswer: "Next Up" },
  { first: "grid", last: "list", firstAnswer: "the pool" },
] as const)(
  "keeps the watchlist open when ranking its only film and $firstAnswer answers first",
  async ({ first, last }) => {
    const page = pages[0];
    const held = holdReads();
    const film = storedFilm(1);
    const before = createMockUserMovieData({
      ...film.user_movie_data,
      user_watched: false,
      user_liked: false,
      user_rating: null,
    });
    let record = before;
    answer(page, async (read, request) => {
      if (record.user_next_up) await held[read].wait;
      return libraryMoviesResponse(request, [
        { ...film, user_movie_data: record },
      ]);
    });
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
        const body: unknown = await request.json();
        if (
          typeof body !== "object" ||
          !body ||
          !("user_next_up" in body) ||
          body.user_next_up !== true
        )
          return HttpResponse.json({ detail: "Invalid save" }, { status: 422 });
        record = { ...before, user_next_up: true };
        return HttpResponse.json(mockMovieSave(record, before));
      }),
    );

    const { container } = visit(page);
    const pool = await screen.findByRole("region", {
      name: "Rest of your watchlist",
    });
    const card = await within(pool).findByRole("article", { name: "Film 1" });
    await readsInProgress(0);
    const nextUp = screen.getByRole("region", { name: "Next Up" });
    expect(within(nextUp).getByText(page.stripTitle)).toBeVisible();

    let sawEmptyPage = false;
    const observer = new MutationObserver((records) => {
      sawEmptyPage ||= records.some(({ addedNodes }) =>
        Array.from(addedNodes).some((node) =>
          node.textContent?.includes(page.emptyTitle),
        ),
      );
    });
    observer.observe(container, { childList: true, subtree: true });
    onTestFinished(() => observer.disconnect());
    const user = userEvent.setup();
    await user.click(
      within(card).getByRole("button", { name: "Actions for Film 1" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Add to Next Up" }),
    );

    await readsInProgress(2);
    expect(screen.queryByText(page.emptyTitle)).not.toBeInTheDocument();
    held[first].release();
    await readsInProgress(1);
    expect(screen.queryByText(page.emptyTitle)).not.toBeInTheDocument();
    held[last].release();

    await readsInProgress(0);
    expect(
      await within(nextUp).findByRole("article", { name: "Film 1" }),
    ).toBeVisible();
    expect(
      within(pool).queryByRole("article", { name: "Film 1" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(page.emptyTitle)).not.toBeInTheDocument();
    expect(sawEmptyPage).toBe(false);
  },
);

it("keeps Favorites when no watched films match and clears the filter", async () => {
  const page = pages[1];
  answer(page, (_read, request) =>
    libraryMoviesResponse(request, [rankedFilm(1)]),
  );
  visit(page, "?rated=true");
  expect(await screen.findByText("No films match")).toBeVisible();
  const favorites = screen.getByRole("region", { name: "Favorites" });
  expect(
    within(favorites).getByRole("article", { name: "Film 1" }),
  ).toBeVisible();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Clear filters" }));
  const grid = await screen.findByRole("grid", { name: "Films" });
  expect(within(grid).getByRole("article", { name: "Film 1" })).toBeVisible();
  expect(favorites).toBeVisible();
  expect(screen.getByRole("button", { name: "Rated" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

it("focuses the Favorites add button when the last rated card leaves the filtered grid", async () => {
  const page = pages[1];
  const favorite = rankedFilm(1);
  const film = storedFilm(2);
  let ratedReads = 0;
  answer(page, (read, request) => {
    if (
      read === "grid" &&
      new URL(request.url).searchParams.get("rated") === "true"
    )
      ratedReads++;
    return libraryMoviesResponse(request, [favorite, film]);
  });
  const { refresh } = visit(page, "?rated=true");
  const grid = await screen.findByRole("grid", { name: "Films" });
  const card = within(grid).getByRole("article", { name: "Film 2" });
  const actions = within(card).getByRole("button", {
    name: "Actions for Film 2",
  });
  const user = userEvent.setup();
  for (let step = 0; !actions.matches(":focus") && step < 30; step++)
    await user.tab();
  expect(actions).toHaveFocus();

  // The next read sees a rating cleared elsewhere.
  film.user_movie_data = createMockUserMovieData({
    ...film.user_movie_data,
    user_rating: null,
  });
  await act(refresh);

  expect(await screen.findByText("No films match")).toBeVisible();
  const row = screen.getByRole("region", { name: "Favorites" });
  expect(within(row).getByRole("article", { name: "Film 1" })).toBeVisible();
  expect(
    within(row).getByRole("button", { name: "Add a film to Favorites" }),
  ).toHaveFocus();
  expect(ratedReads).toBe(2);
});
