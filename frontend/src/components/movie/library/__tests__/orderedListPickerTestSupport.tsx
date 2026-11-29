import { useCallback, useState } from "react";
import { ChakraProvider } from "@chakra-ui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import type {
  OrderedMovieList,
  UserMovieDataSchema,
  UserMovieDataPatchSchema,
} from "@/services/userMovieDataService";
import { defaultSystem } from "@/theme";
import { clearBrowserAuth, token } from "@tests/helpers/auth";
import { mockViewport } from "@tests/helpers/viewport";
import {
  createMockMovieListItem,
  createMockMoviePage,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import {
  AddFilmButton,
  OrderedListPicker,
} from "@/components/movie/library/OrderedListPicker";

const records = `${apiBaseUrl}/user-movie-data`;

export const film = (
  id: number,
  title: string,
  marks?: Partial<UserMovieDataSchema>,
) =>
  createMockMovieListItem({
    tmdb_id: id,
    title,
    user_movie_data: marks
      ? createMockUserMovieData({ ...marks, tmdb_id: id })
      : null,
  });

const seed = () => [
  film(1, "Blue Pool", { user_on_watchlist: true }),
  film(2, "Blue Ranked", { user_on_watchlist: true, user_next_up: true }),
  film(3, "Blue New"),
  film(4, "Blue Seen", { user_watched: true, user_rating: 8 }),
  film(5, "Blue Favorite", {
    user_watched: true,
    user_favorite: true,
    user_liked: true,
  }),
];

export function pickerServer(films = seed()) {
  const order = {
    next_up: films
      .filter((movie) => movie.user_movie_data?.user_next_up)
      .map((movie) => movie.tmdb_id),
    favorites: films
      .filter((movie) => movie.user_movie_data?.user_favorite)
      .map((movie) => movie.tmdb_id),
  };
  const added = new Map(
    films.map((movie, index) => [movie.tmdb_id, films.length - index]),
  );
  let newest = films.length;
  const libraryRequests: string[][] = [];
  const searchRequests: string[] = [];
  const patches: unknown[] = [];
  const moves: unknown[] = [];
  const controls = {
    failCandidates: false,
    failList: false,
    omitId: undefined as number | undefined,
    full: false,
    beforeSave: async () => {},
    beforeList: async () => {},
    beforeSearch: async () => {},
  };

  server.use(
    http.get(`${records}/movies`, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      libraryRequests.push(
        [...params].map(([key, value]) => `${key}=${value}`),
      );
      const sort = params.get("sort");
      if (sort === "place" ? controls.failList : controls.failCandidates)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });

      const list = params.get("next_up") === "true" ? "next_up" : "favorites";
      const filters = [
        ["watchlist", "user_on_watchlist"],
        ["watched", "user_watched"],
        ["next_up", "user_next_up"],
        ["favorite", "user_favorite"],
      ] as const;
      const selected = films.filter((movie) =>
        filters.every(([key, mark]) => {
          const expected = params.get(key);
          return (
            expected === null ||
            String(movie.user_movie_data?.[mark]) === expected
          );
        }),
      );
      if (sort === "added")
        selected.sort(
          (a, b) => (added.get(b.tmdb_id) ?? 0) - (added.get(a.tmdb_id) ?? 0),
        );
      if (sort === "rating")
        selected.sort(
          (a, b) =>
            (b.user_movie_data?.user_rating ?? -1) -
            (a.user_movie_data?.user_rating ?? -1),
        );
      if (sort === "place")
        selected.sort(
          (a, b) =>
            order[list].indexOf(a.tmdb_id) - order[list].indexOf(b.tmdb_id),
        );
      const results =
        sort === "place"
          ? selected.filter((movie) => movie.tmdb_id !== controls.omitId)
          : selected;
      const size = Number(params.get("page_size") ?? 20);
      const response = HttpResponse.json({
        ...createMockMoviePage(results.slice(0, size)),
        total_results: results.length,
        total_pages: Math.ceil(results.length / size),
      });
      if (sort === "place") await controls.beforeList();
      return response;
    }),
    http.get(`${apiBaseUrl}/movies/search`, async ({ request }) => {
      const text = new URL(request.url).searchParams.get("query") ?? "";
      searchRequests.push(text);
      await controls.beforeSearch();
      return HttpResponse.json(
        createMockMoviePage(
          films.filter((movie) =>
            movie.title.toLowerCase().includes(text.toLowerCase()),
          ),
        ),
      );
    }),
    http.patch<{ id: string }, UserMovieDataPatchSchema>(
      `${records}/:id`,
      async ({ params, request }) => {
        const movie = films.find(
          ({ tmdb_id }) => tmdb_id === Number(params.id),
        );
        if (!movie) return new HttpResponse(null, { status: 404 });
        const changes = await request.json();
        const { press, undo, time_zone, ...marks } = changes;
        patches.push({
          id: movie.tmdb_id,
          ...marks,
          ...(press && { press }),
          ...(undo && { undo }),
        });
        expect(time_zone).toBeTruthy();
        await controls.beforeSave();
        if (controls.full && marks.user_next_up)
          return HttpResponse.json(
            { detail: "Next Up holds up to 100 films." },
            { status: 409 },
          );
        const before = movie.user_movie_data;
        const next = createMockUserMovieData({
          ...before,
          ...marks,
          tmdb_id: movie.tmdb_id,
        });
        if (marks.user_next_up === true) next.user_on_watchlist = true;
        if (marks.user_favorite === true) {
          next.user_watched = next.user_liked = true;
          if (!before?.user_watched) next.user_on_watchlist = false;
        }
        if (!next.user_on_watchlist) next.user_next_up = false;
        for (const [list, joined] of [
          ["next_up", next.user_next_up],
          ["favorites", next.user_favorite],
        ] as const) {
          const index = order[list].indexOf(movie.tmdb_id);
          if (joined && index === -1) order[list].push(movie.tmdb_id);
          if (!joined && index !== -1) order[list].splice(index, 1);
        }
        if (next.user_on_watchlist && !before?.user_on_watchlist)
          added.set(movie.tmdb_id, ++newest);
        movie.user_movie_data = next;
        return HttpResponse.json(mockMovieSave(next, before));
      },
    ),
    http.put(`${records}/:id/place`, async ({ params, request }) => {
      const id = Number(params.id);
      const body: unknown = await request.json();
      moves.push(body);
      if (
        typeof body !== "object" ||
        body === null ||
        !("list" in body) ||
        (body.list !== "next_up" && body.list !== "favorites") ||
        !("position" in body) ||
        typeof body.position !== "number"
      )
        return new HttpResponse(null, { status: 422 });
      const items = order[body.list];
      items.splice(items.indexOf(id), 1);
      items.splice(body.position - 1, 0, id);
      return HttpResponse.json(
        films.find((movie) => movie.tmdb_id === id)?.user_movie_data,
      );
    }),
  );

  return { controls, libraryRequests, searchRequests, patches, moves };
}

export function pickerSetup() {
  beforeEach(() => {
    clearBrowserAuth();
    setAuthTokens(token());
    document.cookie = "csrftoken=csrf-test-token; path=/";
  });
  afterEach(() => {
    act(() => toaster.remove());
    clearBrowserAuth();
  });
}

// eslint-disable-next-line react-refresh/only-export-components -- The harness is local to these tests.
function Harness({
  list,
  replacement,
}: {
  list: OrderedMovieList;
  replacement: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const attach = useCallback(
    (button: HTMLButtonElement | null) => {
      if (button)
        vi.spyOn(button, "getBoundingClientRect").mockReturnValue(
          new DOMRect(20, replacement ? 140 : 40, 100, 32),
        );
      setAnchor(button);
    },
    [replacement],
  );
  return (
    <>
      <AddFilmButton
        key={String(replacement)}
        ref={attach}
        open={open}
        onClick={() => setOpen(true)}
      />
      <button>Outside</button>
      <OrderedListPicker
        list={list}
        open={open}
        onOpenChange={setOpen}
        anchor={anchor}
      />
      <Toaster />
    </>
  );
}

export function renderPicker(list: OrderedMovieList = "next_up", width = 768) {
  mockViewport(width, 800);
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  const view = (replacement: boolean) => (
    <QueryClientProvider client={client}>
      <ChakraProvider value={defaultSystem}>
        <Harness list={list} replacement={replacement} />
      </ChakraProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(view(false));
  const user = userEvent.setup();
  const open = async () => {
    await user.click(screen.getByRole("button", { name: "Add a film" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a film" });
    const input = within(dialog).getByRole("textbox", { name: "Film" });
    await waitFor(() => expect(input).toHaveFocus());
    return { dialog, input };
  };
  return { user, open, replaceButton: () => rerender(view(true)) };
}

export const action = (name: string, title: string) =>
  screen.getByRole("button", { name: `${name}, ${title}` });

export const row = (title: string) => {
  const item = screen
    .getAllByRole("listitem")
    .find((li) => within(li).queryByText(title));
  if (!item) throw new Error(`Missing list row for ${title}`);
  return within(item);
};
