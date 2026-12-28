import { ChakraProvider } from "@chakra-ui/react";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { queryClient } from "@/lib/queryClient";
import { getChangeCount } from "@/lib/session";
import { getPaginationContextId } from "@/services/paginationContext";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import { defaultSystem } from "@/theme";
import type { MovieListItem } from "@/types/movie";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { clearBrowserAuth, token } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockMovieListItem,
  createMockMoviePage,
  createMockMovieSuggestion,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { useMovieSuggestions } from "../useMovieSuggestions";
import { useOrderedListPickerItems } from "../useOrderedListPickerItems";
import { saveMutationOptions } from "../useUserMovieState";

const recordsUrl = `${apiBaseUrl}/user-movie-data`;
const libraryUrl = `${recordsUrl}/movies`;
const searchUrl = `${apiBaseUrl}/movies/search`;
const suggestionsUrl = `${apiBaseUrl}/movies/suggestions`;

const watchlistParams = {
  watchlist: "true",
  next_up: "false",
  sort: "added",
  direction: "desc",
  page_size: "10",
};
const favoritesParams = {
  watched: "true",
  favorite: "false",
  sort: "rating",
  direction: "desc",
  page_size: "10",
};

type Marks = NonNullable<MovieListItem["user_movie_data"]>;

function film(
  tmdb_id: number,
  marks: Partial<Marks>,
  title = `Film ${tmdb_id}`,
) {
  return createMockMovieListItem({
    tmdb_id,
    title,
    user_movie_data: createMockUserMovieData({ tmdb_id, ...marks }),
  });
}

function ownFilms() {
  return [
    ...Array.from({ length: 12 }, (_, index) => ({
      movie: film(index + 1, { user_on_watchlist: true }),
      added: 20 - index,
    })),
    {
      movie: film(13, { user_on_watchlist: true, user_next_up: true }),
      added: 21,
    },
    ...Array.from({ length: 12 }, (_, index) => ({
      movie: film(index + 20, {
        user_watched: true,
        user_rating: [5, 9, 7][index] ?? null,
      }),
      added: 30 + index,
    })),
    {
      movie: film(32, {
        user_watched: true,
        user_liked: true,
        user_favorite: true,
        user_rating: 10,
      }),
      added: 42,
    },
  ];
}

function mockLibrary(
  rows = ownFilms(),
  beforeAnswer?: () => Response | undefined,
) {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get(libraryUrl, ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const failure = beforeAnswer?.();
      if (failure) return failure;
      const filters = [
        ["watchlist", "user_on_watchlist", false],
        ["watched", "user_watched", false],
        ["liked", "user_liked", false],
        ["next_up", "user_next_up", true],
        ["favorite", "user_favorite", true],
      ] as const;
      const matches = rows.filter(
        ({ movie }) =>
          filters.every(([param, mark, acceptsFalse]) => {
            const expected = params.get(param);
            return expected === "true"
              ? movie.user_movie_data?.[mark] === true
              : expected !== "false" ||
                  !acceptsFalse ||
                  movie.user_movie_data?.[mark] === false;
          }) &&
          (params.get("rated") !== "true" ||
            movie.user_movie_data?.user_rating != null),
      );
      const sort = params.get("sort") ?? "added";
      if (sort !== "added" && sort !== "rating") {
        return HttpResponse.json(
          { detail: "Unexpected sort" },
          { status: 422 },
        );
      }
      const direction = params.get("direction") === "asc" ? 1 : -1;
      const value = (row: (typeof rows)[number]) =>
        sort === "added"
          ? row.added
          : (row.movie.user_movie_data?.user_rating ?? null);
      matches.sort((left, right) => {
        const a = value(left);
        const b = value(right);
        const byId = direction * (left.movie.tmdb_id - right.movie.tmdb_id);
        if (a === null) return b === null ? byId : 1;
        if (b === null) return -1;
        return direction * (a - b) || byId;
      });
      const page = Number(params.get("page") ?? 1);
      const size = Number(params.get("page_size") ?? 20);
      const total = matches.length;
      return HttpResponse.json({
        ...createMockMoviePage(
          matches
            .slice((page - 1) * size, page * size)
            .map(({ movie }) => movie),
        ),
        page,
        total_pages: Math.ceil(total / size),
        total_results: total,
      });
    }),
  );
  return requests;
}

const searchFilms = [
  ...Array.from({ length: 12 }, (_, index) =>
    index === 1
      ? createMockMovieListItem({
          tmdb_id: 101,
          title: "Ab film 11",
          user_movie_data: null,
        })
      : film(
          100 + index,
          { user_on_watchlist: true, user_next_up: index === 0 },
          `Ab film ${12 - index}`,
        ),
  ),
  film(
    200,
    { user_watched: true, user_favorite: true, user_liked: true },
    "Cd film",
  ),
];

function mockSearch(beforeAnswer?: () => Response | undefined | Promise<void>) {
  const requests: Request[] = [];
  server.use(
    http.get(searchUrl, async ({ request }) => {
      requests.push(request);
      const failure = await beforeAnswer?.();
      if (failure) return failure;
      const params = new URL(request.url).searchParams;
      const text = params.get("query")?.toLowerCase() ?? "";
      const items = searchFilms.filter(({ title }) =>
        title.toLowerCase().includes(text),
      );
      return HttpResponse.json(
        createMockMoviePage(Number(params.get("page") ?? 1) === 1 ? items : []),
      );
    }),
  );
  return requests;
}

const paramsOf = (request: Request) =>
  Object.fromEntries(new URL(request.url).searchParams);
const contextOf = (request: Request | undefined) =>
  request?.headers.get("X-Pagination-Context");
const ids = (films: MovieListItem[]) => films.map(({ tmdb_id }) => tmdb_id);

let client: QueryClient;

beforeEach(() => {
  clearBrowserAuth();
  setAuthTokens(token());
  client = new QueryClient({ defaultOptions: queryClient.getDefaultOptions() });
});

afterEach(() => {
  vi.useRealTimers();
  act(() => toaster.remove());
  client.clear();
  clearBrowserAuth();
});

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function WithToaster({ children }: { children: ReactNode }) {
  return (
    <Wrapper>
      <ChakraProvider value={defaultSystem}>
        {children}
        <Toaster />
      </ChakraProvider>
    </Wrapper>
  );
}

function mount(list: OrderedMovieList, text: string, wrapper = Wrapper) {
  return renderHook(({ text }) => useOrderedListPickerItems(list, text), {
    initialProps: { text },
    wrapper,
  });
}

async function advance(ms: number) {
  await act(async () => vi.advanceTimersByTimeAsync(ms));
}

it.each([
  ["empty input", ""],
  ["one character", "a"],
  ["one character surrounded by spaces", " a "],
])(
  "shows the two lists' own candidates without searching for %s",
  async (_, text) => {
    const library = mockLibrary();
    const search = mockSearch();
    vi.useFakeTimers();
    const { result: watchlist } = mount("next_up", text);
    const { result: favorites } = mount("favorites", text);
    await advance(1000);
    vi.useRealTimers();

    await waitFor(() =>
      expect(ids(watchlist.current.items)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
      ]),
    );
    await waitFor(() =>
      expect(ids(favorites.current.items)).toEqual([
        21, 22, 20, 31, 30, 29, 28, 27, 26, 25,
      ]),
    );
    expect(watchlist.current.items[0]?.user_movie_data).toEqual(
      createMockUserMovieData({ tmdb_id: 1, user_on_watchlist: true }),
    );
    expect(favorites.current.items[9]?.user_movie_data).toEqual(
      createMockUserMovieData({ tmdb_id: 25, user_watched: true }),
    );
    const received = library.map((params) => Object.fromEntries(params));
    expect(received).toHaveLength(2);
    expect(received).toContainEqual(watchlistParams);
    expect(received).toContainEqual(favoritesParams);
    expect(watchlist.current.isSearching).toBe(false);
    expect(favorites.current.isSearching).toBe(false);
    expect(search).toHaveLength(0);
  },
);

it("waits 300 ms, shows search progress and ten marked results, then returns to own films", async () => {
  mockLibrary();
  const reply = gate();
  const search = mockSearch(() => reply.wait);
  const view = mount("next_up", "");
  await waitFor(() => expect(view.result.current.items).toHaveLength(10));
  try {
    vi.useFakeTimers();
    view.rerender({ text: " ab " });
    expect(view.result.current.isSearching).toBe(true);
    await advance(299);
    expect(search).toHaveLength(0);
    await advance(1);
    await advance(10);
    vi.useRealTimers();
    await waitFor(() => expect(search).toHaveLength(1));
    expect(view.result.current.isSearching).toBe(true);
    expect(search.map(paramsOf)).toEqual([{ query: "ab", page: "1" }]);
    expect(contextOf(search[0])).toBeTruthy();
    expect(contextOf(search[0])).not.toBe(getPaginationContextId());
    reply.release();
    await waitFor(() =>
      expect(view.result.current.items).toEqual(searchFilms.slice(0, 10)),
    );
    expect(view.result.current.isSearching).toBe(false);

    view.rerender({ text: "cd" });
    await waitFor(() =>
      expect(view.result.current.items).toEqual([searchFilms[12]]),
    );
    expect(search.map(paramsOf)).toEqual([
      { query: "ab", page: "1" },
      { query: "cd", page: "1" },
    ]);
    expect(contextOf(search[1])).toBe(contextOf(search[0]));
    view.rerender({ text: " c " });
    expect(view.result.current.isSearching).toBe(false);
    expect(ids(view.result.current.items)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  } finally {
    reply.release();
  }
});

it("keeps its search apart from the log picker's suggestions for the same text", async () => {
  mockLibrary();
  const search = mockSearch();
  const suggestionTexts: string[] = [];
  const suggested = searchFilms
    .slice(0, 3)
    .map((movie) =>
      createMockMovieSuggestion({ tmdb_id: movie.tmdb_id, title: movie.title }),
    );
  server.use(
    http.get(suggestionsUrl, ({ request }) => {
      suggestionTexts.push(
        new URL(request.url).searchParams.get("query") ?? "",
      );
      return HttpResponse.json(suggested);
    }),
  );
  const logItems = suggested.map((film) => ({
    tmdbId: film.tmdb_id,
    title: film.title,
    year: String(film.year),
    posterPath: film.poster_path,
    directors: film.directors,
  }));
  const mountLog = () =>
    renderHook(() => useMovieSuggestions("ab"), { wrapper: Wrapper });
  const { result: picker, unmount: unmountPicker } = mount("favorites", "ab");
  await waitFor(() => expect(picker.current.isSearching).toBe(false));
  expect(picker.current.items).toEqual(searchFilms.slice(0, 10));

  const { result: log, unmount: unmountLog } = mountLog();
  await waitFor(() => expect(log.current.items).toEqual(logItems));
  expect({
    searches: search.map(paramsOf),
    suggestions: suggestionTexts,
  }).toEqual({ searches: [{ query: "ab", page: "1" }], suggestions: ["ab"] });
  expect(contextOf(search[0])).not.toBe(getPaginationContextId());

  unmountLog();
  unmountPicker();
  const { result: secondLog } = mountLog();
  const { result: secondPicker } = mount("favorites", "ab");
  await waitFor(() => {
    expect(secondLog.current.items).toEqual(logItems);
    expect(secondPicker.current.isSearching).toBe(false);
  });
  expect(secondPicker.current.items).toEqual(searchFilms.slice(0, 10));
  expect(search).toHaveLength(1);
});

it("refreshes own candidates after a record save adds a film to Next Up", async () => {
  const rows = ownFilms();
  const library = mockLibrary(rows);
  document.cookie = "csrftoken=csrf-test-token; path=/";
  server.use(
    http.patch(`${recordsUrl}/1`, async ({ request }) => {
      const patch: unknown = await request.json();
      if (
        typeof patch !== "object" ||
        !patch ||
        !("user_next_up" in patch) ||
        patch.user_next_up !== true
      ) {
        return HttpResponse.json(
          { detail: "Expected a Next Up save" },
          { status: 422 },
        );
      }
      const row = rows[0];
      if (!row) throw new Error("Missing fixture for the saved film");
      const before = row.movie.user_movie_data;
      const record = createMockUserMovieData({ ...before, user_next_up: true });
      row.movie.user_movie_data = record;
      return HttpResponse.json(mockMovieSave(record, before));
    }),
  );
  const view = renderHook(
    () => ({
      picker: useOrderedListPickerItems("next_up", ""),
      save: useMutation(saveMutationOptions(1)).mutateAsync,
    }),
    { wrapper: Wrapper },
  );
  await waitFor(() =>
    expect(ids(view.result.current.picker.items)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]),
  );
  await act(async () => {
    await view.result.current.save({
      kind: "save",
      changes: { user_next_up: true },
      change: getChangeCount(),
      silent: true,
    });
  });
  await waitFor(() =>
    expect(ids(view.result.current.picker.items)).toEqual([
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]),
  );
  expect(library.map((params) => Object.fromEntries(params))).toEqual([
    watchlistParams,
    watchlistParams,
  ]);
});

it.each(["own films", "search"] as const)(
  "exposes the failure of %s and retries without a global error toast",
  async (read) => {
    client.setDefaultOptions({ queries: { retry: 1, retryDelay: 0 } });
    let fails = true;
    const fail = () =>
      fails
        ? HttpResponse.json({ detail: "Read failed" }, { status: 500 })
        : undefined;
    const search = read === "search";
    const requests = search ? mockSearch(fail) : mockLibrary(ownFilms(), fail);
    const view = mount("next_up", search ? "ab" : "", WithToaster);
    await waitFor(() =>
      expect(getErrorStatus(view.result.current.error)).toBe(500),
    );
    expect(requests).toHaveLength(2);
    expect(view.result.current.isSearching).toBe(false);
    expect(view.result.current.items).toEqual([]);

    fails = false;
    await act(async () => {
      await view.result.current.retry();
    });
    await waitFor(() =>
      expect(ids(view.result.current.items)).toEqual(
        search
          ? ids(searchFilms.slice(0, 10))
          : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      ),
    );
    expect(view.result.current.error).toBeNull();
    expect(requests).toHaveLength(3);
    expect(screen.queryByText("Something went wrong.")).toBeNull();
  },
);
