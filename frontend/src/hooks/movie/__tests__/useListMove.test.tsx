import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { ChakraProvider } from "@chakra-ui/react";
import {
  defaultScheduler,
  MutationObserver,
  notifyManager,
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { Toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { useListMove, useOrderedMovieList } from "@/hooks/movie/useListMove";
import {
  saveMutationOptions,
  useUserMovieState,
} from "@/hooks/movie/useUserMovieState";
import { connectAnnouncer } from "@/lib/announcer";
import { queryClient } from "@/lib/queryClient";
import {
  homeWatchlistQuery,
  libraryKey,
  libraryPagesQuery,
} from "@/lib/queries";
import { beginUserChange, changeOfUser, getChangeCount } from "@/lib/session";
import { defaultSystem } from "@/theme";
import type { OrderedMovieList as List } from "@/services/userMovieDataService";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockMovieListItem,
  createMockMoviePage,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const writesUrl = `${apiBaseUrl}/user-movie-data`;
const grid = { liked: true, sort: "title", direction: "asc" } as const;
type Read = List | "home" | "grid";

const defaultOrder = [1, 2, 3];
const movedOrder = [2, 3, 1];
const record = (tmdb_id: number) =>
  createMockUserMovieData({
    tmdb_id,
    user_next_up: true,
    user_on_watchlist: true,
    user_favorite: true,
    user_liked: true,
    user_watched: true,
  });

let client: QueryClient;
let held: ReturnType<typeof gate>[];
let messages: string[];
let disconnect: () => void;

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: queryClient.getDefaultOptions(),
  });
  held = [];
  messages = [];
  disconnect = connectAnnouncer((message) => messages.push(message));
  clearBrowserAuth();
  authHandlers();
});

afterEach(() => {
  act(() => {
    beginUserChange(client);
    client.clear();
  });
  disconnect();
  held.forEach(({ release }) => release());
});

function hold() {
  const pending = gate();
  held.push(pending);
  return pending;
}

function refusal(status: number) {
  return HttpResponse.json({ detail: "Write or read refused" }, { status });
}

function mockLibrary(
  beforeAnswer?: (
    read: Read,
    count: number,
    request: Request,
  ) => Promise<Response | void> | Response | void,
) {
  const order = { next_up: defaultOrder, favorites: defaultOrder };
  const reads = { next_up: 0, favorites: 0, home: 0, grid: 0 };
  server.use(
    http.get(`${writesUrl}/movies`, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      const nextUp = params.get("next_up");
      const favorite = params.get("favorite");
      const watchlist = params.get("watchlist");
      const liked = params.get("liked");
      const sort = params.get("sort");
      const read =
        sort === "place" && params.get("page_size") === "100"
          ? nextUp === "true" && favorite === null
            ? "next_up"
            : favorite === "true" && nextUp === null
              ? "favorites"
              : undefined
          : watchlist === "true" &&
              sort === "queue" &&
              params.get("page_size") === "20"
            ? "home"
            : liked === "true" && sort === "title"
              ? "grid"
              : undefined;
      if (!read) return refusal(422);
      const ids =
        read === "home"
          ? [...order.next_up, 10]
          : read === "grid"
            ? [11, ...order.favorites].sort()
            : order[read];
      const page = createMockMoviePage(
        ids.map((id) =>
          createMockMovieListItem({
            tmdb_id: id,
            title: `Film ${id}`,
            user_movie_data: {
              ...record(id),
              user_next_up: order.next_up.includes(id),
              user_favorite: order.favorites.includes(id),
              user_on_watchlist: id === 10 || order.next_up.includes(id),
              user_liked: id === 11 || order.favorites.includes(id),
            },
          }),
        ),
      );
      const count = ++reads[read];
      return (
        (await beforeAnswer?.(read, count, request)) ?? HttpResponse.json(page)
      );
    }),
  );
  return { order, reads };
}

function mockMoves(answer: (id: number) => Promise<Response> | Response) {
  const requests: { id: number; move: unknown }[] = [];
  server.use(
    http.put(`${writesUrl}/:id/place`, async ({ params, request }) => {
      const id = Number(params.id);
      const move: unknown = await request.json();
      requests.push({ id, move });
      return answer(id);
    }),
  );
  return requests;
}

function QueryWrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryWrapper>
      <ChakraProvider value={defaultSystem}>
        {children}
        <Toaster />
      </ChakraProvider>
    </QueryWrapper>
  );
}

function mount(list: List = "next_up", id = 1, showFeedback = false) {
  return renderHook(
    () => {
      const ordered = useOrderedMovieList(list);
      const moveFilm = useListMove();
      return {
        ...ordered,
        order: ordered.data?.results?.map((film) => film.tmdb_id),
        film: useUserMovieState(id, record(id)),
        move: (target: List, place: number) => moveFilm(id, target, place),
        moveAnother: (target: List, place: number) =>
          moveFilm(2, target, place),
      };
    },
    { wrapper: showFeedback ? Wrapper : QueryWrapper },
  );
}

function mountLibraryReads() {
  return renderHook(
    () => ({
      home: useQuery(homeWatchlistQuery()),
      grid: useInfiniteQuery(libraryPagesQuery(grid)),
    }),
    { wrapper: QueryWrapper },
  );
}

const visibleOrder = (view: ReturnType<typeof mount>, ids: number[]) =>
  waitFor(() => expect(view.result.current.order).toEqual(ids));

it.each(["save", "add", "Undo"] as const)(
  "shows the move while the film's %s is still in the write queue",
  async (write) => {
    const { order, reads } = mockLibrary();
    const saving = hold();
    const moving = hold();
    const undoing = hold();
    const saves: unknown[] = [];
    const present = record(1);
    const saved = write === "save" ? { ...present, user_rating: 8 } : present;
    const absent = {
      ...present,
      user_on_watchlist: false,
      user_next_up: false,
    };
    server.use(
      http.patch(`${writesUrl}/1`, async ({ request }) => {
        saves.push(await request.json());
        if (write === "Undo" && saves.length === 2) {
          await undoing.wait;
          order.next_up = defaultOrder;
          return HttpResponse.json(mockMovieSave(present, absent));
        }
        await saving.wait;
        if (write === "Undo") {
          order.next_up = [2, 3];
          return HttpResponse.json(mockMovieSave(absent, present));
        }
        order.next_up = defaultOrder;
        return HttpResponse.json(
          mockMovieSave(saved, write === "add" ? absent : present),
        );
      }),
    );
    const requests = mockMoves(async (id) => {
      if (id === 2) return HttpResponse.json(record(2));
      await moving.wait;
      order.next_up = movedOrder;
      return HttpResponse.json(saved);
    });
    const filmMoves = () => requests.filter(({ id }) => id === 1);
    const view = mount();
    await visibleOrder(view, defaultOrder);
    if (write === "Undo") {
      act(() => view.result.current.film.save({ user_on_watchlist: false }));
      await waitFor(() => expect(saves).toHaveLength(1));
      const observer = new MutationObserver(client, saveMutationOptions(1));
      act(() => {
        void observer.mutate({
          kind: "save",
          change: getChangeCount(),
          changes: { user_on_watchlist: true, user_next_up: true },
          undo: true,
        });
      });
    } else {
      if (write === "add") order.next_up = [2, 3];
      act(() =>
        view.result.current.film.save(
          write === "add" ? { user_next_up: true } : { user_rating: 8 },
        ),
      );
      await waitFor(() => expect(saves).toHaveLength(1));
    }

    act(() => {
      view.result.current.move("next_up", 3);
      view.result.current.moveAnother("favorites", 1);
    });
    await visibleOrder(view, movedOrder);
    await waitFor(() => expect(requests.some(({ id }) => id === 2)).toBe(true));
    expect(filmMoves()).toEqual([]);
    saving.release();
    if (write === "Undo") {
      await waitFor(() =>
        expect(saves[1]).toMatchObject({
          undo: true,
          user_on_watchlist: true,
          user_next_up: true,
        }),
      );
      expect(filmMoves()).toEqual([]);
      undoing.release();
    }
    await waitFor(() =>
      expect(filmMoves()).toEqual([
        { id: 1, move: { list: "next_up", position: 3 } },
      ]),
    );
    const readsBeforeSettlement = reads.next_up;
    moving.release();
    await waitFor(() => expect(reads.next_up).toBe(readsBeforeSettlement + 1));
  },
);

it("keeps the list copy when it does not include the moved film", async () => {
  const { reads } = mockLibrary();
  const moving = hold();
  const moves = mockMoves(async () => {
    await moving.wait;
    return refusal(409);
  });
  const view = mount("next_up", 4);
  await visibleOrder(view, defaultOrder);

  await act(async () => view.result.current.move("next_up", 3));
  await waitFor(() => expect(moves).toHaveLength(1));
  expect(view.result.current.order).toEqual(defaultOrder);
  expect(messages).toEqual([]);
  moving.release();
  await waitFor(() => expect(reads.next_up).toBe(2));
});

it.each([200, 429])(
  "drops an overtaken read and reads once after the last move settles (%s)",
  async (status) => {
    const oldRead = hold();
    const first = hold();
    const last = hold();
    let overtaken: Request | undefined;
    const { order, reads } = mockLibrary(async (read, count, request) => {
      if (read === "next_up" && count === 2) {
        overtaken = request;
        await oldRead.wait;
      }
    });
    const moves = mockMoves(async (id) => {
      if (id === 1) await first.wait;
      else await last.wait;
      return id === 1 || status === 200
        ? HttpResponse.json(record(id))
        : refusal(status);
    });
    let saves = 0;
    server.use(
      http.patch(`${writesUrl}/1`, () => {
        saves++;
        return HttpResponse.json(mockMovieSave(record(1)));
      }),
    );
    const view = mount();
    await visibleOrder(view, defaultOrder);
    act(() => {
      void view.result.current.retry();
    });
    await waitFor(() => expect(overtaken).toBeDefined());
    act(() => {
      view.result.current.move("next_up", 3);
      view.result.current.moveAnother("next_up", 2);
    });
    await waitFor(() => expect(moves).toHaveLength(2));
    await waitFor(() => expect(overtaken?.signal.aborted).toBe(true));
    await act(async () =>
      client.invalidateQueries({ queryKey: libraryKey, refetchType: "none" }),
    );
    const { result: arrange } = renderHook(
      () => useOrderedMovieList("next_up"),
      {
        wrapper: QueryWrapper,
      },
    );
    expect(arrange.current.data?.results?.map((film) => film.tmdb_id)).toEqual([
      3, 2, 1,
    ]);
    const { result: favorites } = renderHook(
      () => useOrderedMovieList("favorites"),
      { wrapper: QueryWrapper },
    );
    await waitFor(() => {
      expect(favorites.current.data?.results).toHaveLength(3);
      expect(arrange.current.isFetching).toBe(false);
    });
    expect.soft(reads.next_up).toBe(2);

    await act(async () => oldRead.release());
    act(() => view.result.current.film.save({ user_rating: 8 }));
    first.release();
    await waitFor(() => expect(saves).toBe(1));
    await waitFor(() => expect(client.isMutating()).toBe(1));
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect.soft(reads.next_up).toBe(2);
    await act(async () => arrange.current.retry());
    expect(reads.next_up).toBe(2);
    expect(view.result.current.order).toEqual([3, 2, 1]);

    order.next_up = status === 200 ? [3, 2, 1] : movedOrder;
    last.release();
    await waitFor(() => expect(reads.next_up).toBe(3));
    await visibleOrder(view, order.next_up);
    await waitFor(() => expect(view.result.current.isFetching).toBe(false));
    expect(reads.next_up).toBe(3);
  },
);

it.each(["Retry", "Library refresh"] as const)(
  "defers %s in the same tick as the move until it settles",
  async (action) => {
    const moving = hold();
    const { order, reads } = mockLibrary();
    const moves = mockMoves(async () => {
      await moving.wait;
      order.next_up = movedOrder;
      return HttpResponse.json(record(1));
    });
    const view = mount();
    await visibleOrder(view, defaultOrder);

    await act(async () => {
      view.result.current.move("next_up", 3);
      await (action === "Retry"
        ? view.result.current.retry()
        : client.invalidateQueries({ queryKey: libraryKey }));
    });
    await waitFor(() => expect(moves).toHaveLength(1));
    expect(reads.next_up).toBe(1);
    moving.release();
    await waitFor(() => expect(reads.next_up).toBe(2));
    await waitFor(() => expect(view.result.current.isFetching).toBe(false));
    expect(reads.next_up).toBe(2);
  },
);

it.each(["next_up", "favorites"] as const)(
  "refreshes only the intended reads and announces the place after a %s move",
  async (list) => {
    const { order, reads } = mockLibrary();
    order[list] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const unanswered = hold();
    const moves = mockMoves(async (id) => {
      await unanswered.wait;
      order[list] = [2, 3, 1, 4, 5, 6, 7, 8, 9];
      return HttpResponse.json({ ...record(id), user_rating: 8 });
    });
    const view = mount(list);
    const { result: library } = mountLibraryReads();
    await visibleOrder(view, order[list]);
    await waitFor(() => {
      expect(library.current.home.isSuccess).toBe(true);
      expect(library.current.grid.isSuccess).toBe(true);
    });

    act(() => view.result.current.move(list, 3));
    await waitFor(() =>
      expect(messages).toEqual([
        `Film 1, 3 of 9 in ${list === "next_up" ? "Next Up" : "Favorites"}`,
      ]),
    );
    await visibleOrder(view, [2, 3, 1, 4, 5, 6, 7, 8, 9]);
    await waitFor(() =>
      expect(moves).toEqual([{ id: 1, move: { list, position: 3 } }]),
    );
    expect(view.result.current.film.state).toEqual(record(1));
    unanswered.release();
    await waitFor(() =>
      expect(view.result.current.film.state.user_rating).toBe(8),
    );
    await waitFor(() => {
      expect(reads[list]).toBe(2);
      expect(client.isFetching()).toBe(0);
    });
    expect.soft(reads.home).toBe(list === "next_up" ? 2 : 1);
    expect(reads.grid).toBe(1);
  },
);

it.each(["kept", "lost", "left", "unreadable"] as const)(
  "shows the result of reconciling a failed move (%s)",
  async (outcome) => {
    const { order, reads } = mockLibrary((read, count) => {
      if (read === "next_up" && count === 2 && outcome === "unreadable")
        return refusal(422);
      return undefined;
    });
    const pending = hold();
    mockMoves(async () => {
      await pending.wait;
      if (outcome === "kept") order.next_up = movedOrder;
      if (outcome === "left") order.next_up = [2, 3];
      return outcome === "left" ? refusal(409) : HttpResponse.error();
    });
    const view = mount("next_up", 1, true);
    const { result: library } = mountLibraryReads();
    await visibleOrder(view, defaultOrder);
    await waitFor(() => expect(library.current.grid.isSuccess).toBe(true));

    act(() => view.result.current.move("next_up", 3));
    await visibleOrder(view, movedOrder);
    await act(async () => {
      pending.release();
      await vi.waitFor(() => expect(client.isMutating()).toBe(0));
    });
    await screen.findByText(
      outcome === "left"
        ? "The film has left the list."
        : "Couldn't confirm the move.",
    );
    await waitFor(() => {
      expect(reads.next_up).toBe(2);
      expect(client.isFetching()).toBe(0);
    });
    await visibleOrder(
      view,
      outcome === "unreadable" ? movedOrder : order.next_up,
    );
    await waitFor(() =>
      expect(view.result.current.isError).toBe(outcome === "unreadable"),
    );
    expect(reads.grid).toBe(outcome === "left" ? 2 : 1);
    if (outcome === "unreadable") {
      await act(async () => view.result.current.retry());
      await visibleOrder(view, defaultOrder);
      expect(reads.next_up).toBe(3);
    }
  },
);

it("reads the server's order on return after a refused move settled away from the page", async () => {
  const { reads } = mockLibrary();
  const pending = hold();
  const moves = mockMoves(async () => {
    await pending.wait;
    return refusal(409);
  });
  const view = mount();
  await visibleOrder(view, defaultOrder);
  act(() => view.result.current.move("next_up", 3));
  await visibleOrder(view, movedOrder);
  await waitFor(() => expect(moves).toHaveLength(1));

  view.unmount();
  pending.release();
  await waitFor(() => {
    expect(client.isMutating()).toBe(0);
    expect(client.isFetching()).toBe(0);
  });
  expect(reads.next_up).toBe(1);

  const utils = mount();
  await visibleOrder(utils, defaultOrder);
  expect(reads.next_up).toBe(2);
});

it("reads again after a move settles before React renders", async () => {
  const { order, reads } = mockLibrary();
  mockMoves((id) => {
    order.next_up = movedOrder;
    return HttpResponse.json(record(id));
  });
  const view = mount();
  await visibleOrder(view, defaultOrder);

  const beforeMove = view.result.current;
  const notifications: (() => void)[] = [];
  // hold delivery to React while the real cache and transport finish the move
  notifyManager.setScheduler((notify) => {
    notifications.push(notify);
  });
  try {
    view.result.current.move("next_up", 3);
    await vi.waitFor(() => expect(reads.next_up).toBe(2));
    expect(view.result.current).toBe(beforeMove);
  } finally {
    notifyManager.setScheduler(defaultScheduler);
    act(() => notifications.forEach((notify) => notify()));
  }
  await waitFor(() => expect(view.result.current.isFetching).toBe(false));
  expect(view.result.current.order).toEqual(movedOrder);
  expect(reads.next_up).toBe(2);
});

it.each([200, 409, 500])(
  "ignores the earlier account's move answer (%s)",
  async (status) => {
    const { order, reads } = mockLibrary();
    const pending = hold();
    const answered = gate();
    const settling = hold();
    // deliver the old settlement after the replacement session's read has finished
    client.getMutationCache().config.onSettled = () => settling.wait;
    let signal: AbortSignal | undefined;
    server.use(
      http.put(`${writesUrl}/1/place`, async ({ request }) => {
        signal = request.signal;
        await pending.wait;
        answered.release();
        return status === 200
          ? HttpResponse.json({ ...record(1), user_rating: 9 })
          : refusal(status);
      }),
    );
    const view = mount("next_up", 1, true);
    await visibleOrder(view, defaultOrder);
    act(() => view.result.current.move("next_up", 3));
    await visibleOrder(view, movedOrder);
    await waitFor(() => expect(signal).toBeDefined());
    const running = client.getMutationCache().getAll()[0];

    order.next_up = [3, 1];
    await act(async () => changeOfUser(client));
    await visibleOrder(view, [3, 1]);
    await act(async () => {
      pending.release();
      await answered.wait;
      settling.release();
      await vi.waitFor(() => expect(running?.state.status).not.toBe("pending"));
    });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect.soft(signal?.aborted).toBe(true);
    expect.soft(reads.next_up).toBe(2);
    expect.soft(view.result.current.order).toEqual([3, 1]);
    expect.soft(view.result.current.film.state).toEqual(record(1));
    expect
      .soft(screen.queryByText("Couldn't confirm the move."))
      .not.toBeInTheDocument();
    expect
      .soft(screen.queryByText("The film has left the list."))
      .not.toBeInTheDocument();
    expect(screen.queryByText("Something went wrong.")).not.toBeInTheDocument();
  },
);
