import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { onlineManager, useQueryClient } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import {
  createMemoryRouter,
  Link,
  Outlet,
  RouterProvider,
  useNavigate,
} from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { TestProviders } from "@tests/helpers/test-providers";
import { server } from "@tests/mocks/server";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { ShellProvider } from "@/components/layout/shell/ShellProvider";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import { apiBaseUrl } from "@/config/baseUrls";
import { announce } from "@/lib/announcer";
import Browse from "@/pages/movie/Browse";
import NowPlaying from "@/pages/movie/NowPlaying";
import SearchResults from "@/pages/movie/SearchResults";
import Upcoming from "@/pages/movie/Upcoming";
import type { MovieListResponse } from "@/types/movie";
import {
  browsePage,
  holdBrowsePage,
} from "@/components/movie/collection/__tests__/grids/grid-test-utils";

const films = "1,970 films";
const empty = "No films match";
const failed = "Films didn't load";
const notice = "Email verified.";
const history = ["Back", "Forward"] as const;

/** everything the announcer has said since the page was drawn */
let said: string[] = [];
let listener: MutationObserver | undefined;

beforeEach(() => {
  sessionStorage.clear();
  measuredCollectionGeometry();
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);
  vi.stubGlobal("innerHeight", 400);
});

afterEach(() => {
  listener?.disconnect();
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

function Navigation() {
  const navigate = useNavigate();
  const client = useQueryClient();
  return (
    <>
      <Link to="/browse?genres=18&sortBy=invalid">Browse Drama</Link>
      <Link to="/search?query=two">Search for two</Link>
      {history.map((name, index) => (
        <button key={name} onClick={() => void navigate(index === 0 ? -1 : 1)}>
          {name}
        </button>
      ))}
      <button onClick={() => void client.invalidateQueries()}>
        Reload results
      </button>
      <Outlet />
    </>
  );
}

function visit(entries = ["/browse"]) {
  const router = createMemoryRouter(
    [
      {
        element: <Navigation />,
        children: [
          {
            path: "/browse",
            element: (
              <MovieCollectionLayout
                showBrowseControls
                renderPageHeader={false}
              />
            ),
            children: [
              { index: true, element: <Browse /> },
              { path: "now-playing", element: <NowPlaying /> },
              { path: "upcoming", element: <Upcoming /> },
            ],
          },
          {
            path: "/search",
            element: <MovieCollectionLayout renderPageHeader={false} />,
            children: [{ index: true, element: <SearchResults /> }],
          },
          { path: "/", element: <h1>Home</h1> },
        ],
      },
    ],
    { initialEntries: entries },
  );
  render(
    <TestProviders>
      <ShellProvider>
        <RouterProvider router={router} />
      </ShellProvider>
      <LiveAnnouncer />
    </TestProviders>,
  );
  said = [];
  listener = new MutationObserver(() => {
    const words = liveRegion().textContent;
    if (words) said.push(words);
  });
  listener.observe(liveRegion(), {
    childList: true,
    characterData: true,
    subtree: true,
  });
  return { user: userEvent.setup(), router };
}

function serve(
  response: (
    params: URLSearchParams,
  ) => MovieListResponse | undefined | Promise<MovieListResponse | undefined>,
  endpoint = "browse",
) {
  server.use(
    http.get(`${apiBaseUrl}/movies/${endpoint}`, async ({ request }) => {
      const page = await response(new URL(request.url).searchParams);
      return page
        ? HttpResponse.json(page)
        : HttpResponse.json({ detail: "Server error" }, { status: 500 });
    }),
  );
}

const movie = (id: number) =>
  screen.findByRole("article", { name: `Movie ${id}` });
const liveRegion = () => screen.getByRole("status", { name: "" });
const spoken = (words: string) =>
  waitFor(() => expect(liveRegion()).toHaveProperty("textContent", words));

/** the announcer clears what it said before it speaks again, so the same words said twice show only here */
async function saidInAll(...words: string[]) {
  const end = Date.now() + 250;
  // `act` would draw a clear and the same words after it as one change, and hide that they were said again
  await waitFor(() => expect(Date.now()).toBeGreaterThan(end));
  expect(said).toEqual(words);
}

async function preserveNotice() {
  act(() => announce(notice));
  await spoken(notice);
}

async function openSheet(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^Filters/ }));
  const dialog = within(screen.getByRole("dialog", { name: "Filters" }));
  await user.click(dialog.getByRole("button", { name: /^Genre / }));
  return dialog;
}

async function drama(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await openSheet(user);
  await user.click(dialog.getByRole("checkbox", { name: "Drama" }));
  return dialog;
}

async function sort(user: ReturnType<typeof userEvent.setup>, name = "Newest") {
  await user.click(screen.getByRole("combobox", { name: "Sort by" }));
  await user.click(await screen.findByRole("option", { name }));
}

const outcomes = [
  [films, browsePage(21, 3, 1970), "Show 1,970 films"],
  ["1 film", browsePage(21, 1), "Show 1 film"],
  [empty, browsePage(21, 0), empty],
  [failed, undefined, failed],
] as const;

it.each(outcomes)(
  "announces %s after a filter choice with the sheet open",
  async (words, page, button) => {
    serve((params) => (params.has("genres") ? page : browsePage(1, 1)));
    const { user } = visit();
    await movie(1);

    const dialog = await drama(user);
    expect(await dialog.findByRole("button", { name: button })).toBeVisible();
    await spoken(words);
    await user.click(dialog.getByRole("button", { name: button }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Filters" }),
      ).not.toBeInTheDocument(),
    );
    await saidInAll(words);
  },
);

it.each(outcomes)(
  "announces %s after a sort choice with the sheet closed",
  async (words, page) => {
    serve((params) =>
      params.get("sort_by") === "release_date.desc" ? page : browsePage(1, 1),
    );
    const { user } = visit();
    await movie(1);

    await sort(user);
    if (!page) await screen.findByRole("button", { name: "Try again" });
    else if (page.results?.length) await movie(21);
    else await screen.findByText("No films match your filters.");
    await spoken(words);
    await saidInAll(words);
  },
);

it.each([
  ["10,000+ films", browsePage(21, 3, 12000), browsePage(41, 3, 13000)],
  [failed, undefined, undefined],
] as const)(
  "writes %s again for a different list with the same words",
  async (words, first, second) => {
    const next = holdBrowsePage(second);
    serve((params) => {
      const order = params.get("sort_by");
      if (order === "release_date.desc") return first;
      if (order === "release_date.asc") return next.response;
      return browsePage(1, 1);
    });
    const { user } = visit();
    await movie(1);
    try {
      await sort(user);
      await spoken(words);
      await sort(user, "Oldest");
      expect(await screen.findByText("Loading results...")).toBeVisible();
      expect(liveRegion()).toHaveTextContent(words);
      next.release();
      await waitFor(() => expect(liveRegion()).toBeEmptyDOMElement());
      await spoken(words);
      await saidInAll(words, words);
    } finally {
      next.release();
    }
  },
);

it("announces already read lists on Back and Forward within Browse", async () => {
  serve((params) =>
    params.has("genres") ? browsePage(21, 3, 1970) : browsePage(1, 1),
  );
  const { user } = visit(["/browse", "/browse?genres=18"]);
  await movie(21);
  await user.click(screen.getByRole("button", { name: "Back" }));
  await movie(1);
  await spoken("1 film");

  const refresh = holdBrowsePage(browsePage(21, 3, 1970));
  serve(() => refresh.response);
  try {
    await user.click(screen.getByRole("button", { name: "Forward" }));
    await movie(21);
    await spoken(films);
    await saidInAll("1 film", films);
  } finally {
    refresh.release();
  }
});

it("waits in silence for a choice made offline, and announces its films once they are read", async () => {
  serve((params) =>
    params.has("genres") ? browsePage(21, 3, 1970) : browsePage(1, 1),
  );
  const { user } = visit();
  await movie(1);
  await preserveNotice();
  act(() => onlineManager.setOnline(false));

  const dialog = await drama(user);
  expect(
    await dialog.findByRole("button", { name: "Show films" }),
  ).toBeVisible();
  expect(screen.getByText("Loading results...")).toBeVisible();
  expect(screen.getAllByTestId(/^skeleton-loader-/)).toHaveLength(20);
  expect(
    screen.queryByText("No films match your filters."),
  ).not.toBeInTheDocument();
  expect(liveRegion()).toHaveTextContent(notice);

  act(() => onlineManager.setOnline(true));
  expect(
    await dialog.findByRole("button", { name: "Show 1,970 films" }),
  ).toBeVisible();
  expect(
    screen.getByRole("article", { name: "Movie 21", hidden: true }),
  ).toBeInTheDocument();
  await spoken(films);
  await saidInAll(notice, films);
});

it("announces a choice made before the page's first list finishes", async () => {
  const first = holdBrowsePage(browsePage(1, 3, 87));
  serve((params) =>
    params.get("sort_by") === "release_date.desc"
      ? browsePage(21, 3, 1970)
      : first.response,
  );
  const { user } = visit();
  try {
    expect(screen.getByText("Loading results...")).toBeVisible();
    await sort(user);
    await movie(21);
    await spoken(films);
  } finally {
    first.release();
  }
  await saidInAll(films);
});

it("keeps a slow abandoned list silent when its response arrives", async () => {
  const pending = holdBrowsePage(browsePage(21, 3, 87));
  let requested = () => {};
  let delivered = () => {};
  const request = new Promise<void>((resolve) => {
    requested = resolve;
  });
  const response = new Promise<void>((resolve) => {
    delivered = resolve;
  });
  const observeResponse = ({ request }: { request: Request }) => {
    if (
      new URL(request.url).searchParams.get("sort_by") === "release_date.desc"
    )
      delivered();
  };
  serve((params) => {
    if (params.get("sort_by") === "release_date.desc") {
      requested();
      return pending.response;
    }
    return params.get("sort_by") === "release_date.asc"
      ? browsePage(41, 3, 1970)
      : browsePage(1, 1);
  });
  const { user } = visit();
  server.events.on("response:mocked", observeResponse);
  try {
    await movie(1);
    await sort(user);
    await act(() => request);
    await sort(user, "Oldest");
    await movie(41);
    await spoken(films);
    await act(async () => {
      pending.release();
      await response;
    });
    serve(() => browsePage(42, 3, 1971));
    await user.click(screen.getByRole("button", { name: "Reload results" }));
    await movie(42);
    await saidInAll(films);
  } finally {
    server.events.removeListener("response:mocked", observeResponse);
    pending.release();
  }
});

it("keeps a corrected address silent on arrival", async () => {
  serve(() => browsePage(21, 1));
  const { user, router } = visit(["/"]);
  await preserveNotice();
  await user.click(screen.getByRole("link", { name: "Browse Drama" }));
  await movie(21);
  expect(router.state.location.search).toBe("?genres=18");
  await saidInAll(notice);
});

it("keeps opening release windows silent, and announces changes within them", async () => {
  serve(() => browsePage(1, 1));
  serve(
    (params) =>
      params.has("genres") ? browsePage(21, 3, 1970) : browsePage(21, 1),
    "now-playing",
  );
  serve(
    (params) =>
      params.get("sort_by") === "release_date.desc"
        ? browsePage(41, 3, 270)
        : browsePage(41, 3, 87),
    "upcoming",
  );
  const { user } = visit();
  await movie(1);
  await preserveNotice();
  await user.click(screen.getByRole("link", { name: "In theaters" }));
  await movie(21);
  expect(liveRegion()).toHaveTextContent(notice);

  const dialog = await drama(user);
  await spoken(films);
  await user.click(dialog.getByRole("button", { name: "Close" }));
  await user.click(screen.getByRole("link", { name: "Coming soon" }));
  await movie(41);
  expect(liveRegion()).toHaveTextContent(films);
  await sort(user);
  await spoken("270 films");

  await user.click(screen.getByRole("link", { name: "All films" }));
  await movie(1);
  await saidInAll(notice, films, "270 films");
});

it("keeps changed Search results silent", async () => {
  serve(
    (params) =>
      params.get("query") === "one"
        ? browsePage(1, 1)
        : browsePage(21, 3, 1970),
    "search",
  );
  const { user } = visit(["/search?query=one"]);
  await movie(1);
  await preserveNotice();
  await user.click(screen.getByRole("link", { name: "Search for two" }));
  await movie(21);
  await saidInAll(notice);
});

it("keeps a later page, its failure, and its retry silent", async () => {
  const refused = holdBrowsePage(undefined);
  const retried = holdBrowsePage(browsePage(41, 1, 1970, 8));
  const last = holdBrowsePage(browsePage(42, 1, 1970));
  serve((params) => {
    if (params.has("tmdb_page_start")) return refused.response;
    return params.has("genres") ? browsePage(21, 1, 1970, 7) : browsePage(1, 1);
  });
  const { user } = visit();
  await movie(1);
  try {
    const dialog = await drama(user);
    await spoken(films);
    await user.click(dialog.getByRole("button", { name: "Close" }));
    await screen.findByText("Loading more...");
    refused.release();
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(liveRegion()).toHaveTextContent(films);

    serve((params) =>
      params.get("tmdb_page_start") === "8" ? last.response : retried.response,
    );
    await user.click(retry);
    await screen.findByText("Loading more...");
    retried.release();
    await movie(41);
    expect(liveRegion()).toHaveTextContent(films);

    await screen.findByText("Loading more...");
    last.release();
    await movie(42);
    await saidInAll(films);
  } finally {
    refused.release();
    retried.release();
    last.release();
  }
});

it("keeps a refresh silent even when the total changes", async () => {
  serve(() => browsePage(1, 1));
  const { user } = visit();
  await movie(1);
  await preserveNotice();

  serve(() => browsePage(21, 3, 1970));
  await user.click(screen.getByRole("button", { name: "Reload results" }));
  await movie(21);
  await saidInAll(notice);
});

it("keeps a failed first list silent, and announces its films once a retry brings them", async () => {
  serve(() => undefined);
  const { user } = visit();
  const retry = await screen.findByRole("button", { name: "Try again" });
  await saidInAll();

  const pending = holdBrowsePage(browsePage(21, 3, 1970));
  serve(() => pending.response);
  try {
    await user.click(retry);
    expect(await screen.findByText("Loading results...")).toBeVisible();
    await saidInAll();
  } finally {
    pending.release();
  }
  await movie(21);
  await spoken(films);
  await saidInAll(films);
});

it("keeps a failed refresh of an empty list silent and speaks when each retry ends", async () => {
  serve(() => browsePage(1, 0));
  const { user } = visit();
  await screen.findByText("No films match your filters.");
  await preserveNotice();

  serve(() => undefined);
  await user.click(screen.getByRole("button", { name: "Reload results" }));
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(liveRegion()).toHaveTextContent(notice);

  const pending = holdBrowsePage(undefined);
  serve(() => pending.response);
  try {
    await user.click(retry);
    expect(liveRegion()).toHaveTextContent(notice);
    pending.release();
    await spoken(failed);
  } finally {
    pending.release();
  }

  serve(() => browsePage(21, 0));
  await user.click(retry);
  await screen.findByText("No films match your filters.");
  await spoken(empty);
  await saidInAll(notice, failed, empty);
});
