import { actUntil } from "@tests/helpers/act-until";
import { settleToastSubscriptions } from "@tests/helpers/toast";
import { useEffect } from "react";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  onlineManager,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isCancel } from "axios";
import { http, HttpResponse } from "msw/http";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import type { EntryWriteResponse } from "@/services/userMovieDataService";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  activityQuery,
  libraryQuery,
  movieDetailQuery,
  movieEntriesQuery,
} from "@/lib/queries";
import { beginUserChange, changeOfUser, getChangeCount } from "@/lib/session";
import { TestProviders } from "@tests/helpers/test-providers";
import { clearBrowserAuth } from "@tests/helpers/auth";
import {
  mockMovieSave,
  mockEntryCreate,
  mockEntryEdit,
  createMockMovieDetail,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { gate } from "@tests/helpers/web-locks";
import { holdToastClock } from "@tests/helpers/toastClock";
import { server } from "@tests/mocks/server";
import { saveMutationOptions, useUserMovieState } from "../useUserMovieState";
import { entryMutationOptions, useMovieEntries } from "../useMovieEntries";

const entry = {
  id: 7,
  tmdb_id: 1,
  watched_on: "2026-11-01",
  rating: 7,
  review: "A viewing",
  rewatch: false,
};
const body = {
  watched_on: entry.watched_on,
  rating: 7,
  review: entry.review,
  rewatch: false,
  liked: true,
};
const record = createMockUserMovieData({
  user_watched: true,
  user_liked: true,
  user_rating: 7,
  has_entries: true,
  last_logged_on: entry.watched_on,
});
async function mount(retireOnUnmount = true) {
  const view = renderHook(
    () => {
      const client = useQueryClient();
      useEffect(
        () => () => {
          if (retireOnUnmount) beginUserChange(client);
        },
        [client],
      );
      return { ...useUserMovieState(1, null), ...useMovieEntries(1), client };
    },
    {
      wrapper: ({ children }) => (
        <TestProviders>
          {children}
          <Toaster />
        </TestProviders>
      ),
    },
  );
  await settleToastSubscriptions();
  return view;
}
beforeEach(() => {
  clearBrowserAuth();
  document.cookie = "csrftoken=entry-test; path=/";
  act(() => toaster.remove());
});
afterEach(() => act(() => toaster.remove()));

it("queues entry writes with saves in both directions and overlays only confirmed entry effects", async () => {
  const first = gate();
  const second = gate();
  const third = gate();
  const events: string[] = [];
  const liked = mockMovieSave(
    createMockUserMovieData({ user_liked: true, user_watched: true }),
  );
  const watchlisted = mockMovieSave(
    { ...record, user_on_watchlist: true },
    record,
  );
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async () => {
      events.push("save");
      if (events.length === 1) {
        await first.wait;
        return HttpResponse.json(liked);
      }
      await third.wait;
      return HttpResponse.json(watchlisted);
    }),
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, async () => {
      events.push("entry");
      await second.wait;
      return HttpResponse.json(mockEntryCreate({ entry, record }, liked), {
        status: 201,
      });
    }),
  );
  const view = await mount();
  try {
    act(() => view.result.current.save({ user_liked: true }));
    await waitFor(() => expect(events).toEqual(["save"]));
    let result: Promise<unknown>;
    act(() => {
      result = view.result.current.createEntry(body).catch(() => {});
    });
    await waitFor(() => expect(view.result.current.isPending).toBe(true));
    expect(events).toEqual(["save"]);
    expect(view.result.current.state).toEqual(
      createMockUserMovieData({ user_liked: true }),
    );
    first.release();
    await waitFor(() => expect(events).toEqual(["save", "entry"]));
    // a pending viewing must not invent rating or log state in the overlay
    expect(view.result.current.state).toEqual(liked);
    act(() => view.result.current.save({ user_on_watchlist: true }));
    await waitFor(() =>
      expect(view.result.current.state.user_on_watchlist).toBe(true),
    );
    expect(events).toEqual(["save", "entry"]);
    second.release();
    await act(async () => {
      await result;
    });
    await waitFor(() => expect(events).toEqual(["save", "entry", "save"]));
    await waitFor(() =>
      expect(view.result.current.state).toEqual({
        ...record,
        user_on_watchlist: true,
      }),
    );
    third.release();
  } finally {
    first.release();
    second.release();
    third.release();
    view.unmount();
  }
});

it.each(["create", "edit", "delete"] as const)(
  "%s sends the entry request, shows its record, and refetches both entry lists and Library without a success toast",
  async (operation) => {
    const counts = { library: 0, film: 0, activity: 0 };
    server.use(
      http.get(`${apiBaseUrl}/user-movie-data/movies`, () => {
        counts.library++;
        return HttpResponse.json({
          page: 1,
          total_pages: 0,
          total_results: 0,
          results: [],
          next_tmdb_page_start: null,
        });
      }),
      http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
        counts.film++;
        return HttpResponse.json({ record, entries: [entry] });
      }),
      http.get(`${apiBaseUrl}/user-movie-data/entries`, () => {
        counts.activity++;
        return HttpResponse.json({
          page: 1,
          total_pages: 0,
          total_results: 0,
          results: [],
        });
      }),
    );
    const handler =
      operation === "create"
        ? http.post
        : operation === "edit"
          ? http.patch
          : http.delete;
    let received: unknown;
    server.use(
      handler(
        `${apiBaseUrl}/user-movie-data/1/entries${operation === "create" ? "" : "/7"}`,
        async ({ request }) => {
          received = operation === "delete" ? null : await request.json();
          if (
            operation !== "delete" &&
            JSON.stringify(received) !==
              JSON.stringify({
                ...body,
                time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })
          )
            return HttpResponse.json(
              { detail: "Invalid entry" },
              { status: 422 },
            );
          if (operation === "create")
            return HttpResponse.json(mockEntryCreate({ entry, record }), {
              status: 201,
            });
          if (operation === "edit")
            return HttpResponse.json(mockEntryEdit({ entry, record }, record));
          return HttpResponse.json({ entry, record });
        },
      ),
    );
    function Reads() {
      useQuery(libraryQuery({}));
      useQuery(movieEntriesQuery(1));
      useQuery(activityQuery({}));
      return null;
    }
    const view = renderHook(
      () => ({ ...useUserMovieState(1, null), ...useMovieEntries(1) }),
      {
        wrapper: ({ children }) => (
          <TestProviders>
            <Reads />
            {children}
            <Toaster />
          </TestProviders>
        ),
      },
    );
    await waitFor(() =>
      expect(counts).toEqual({ library: 1, film: 1, activity: 1 }),
    );
    await act(async () => {
      if (operation === "create") await view.result.current.createEntry(body);
      else if (operation === "edit")
        await view.result.current.editEntry(7, body);
      else await view.result.current.deleteEntry(7);
    });
    expect(received).toEqual(
      operation === "delete"
        ? null
        : {
            ...body,
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
    );
    await waitFor(() => expect(view.result.current.state).toEqual(record));
    await waitFor(() =>
      expect(counts).toEqual({ library: 2, film: 2, activity: 2 }),
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Undo/ }),
    ).not.toBeInTheDocument();
  },
);

it("reports an entry failure and keeps the prior record", async () => {
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json({ detail: "Entry refused" }, { status: 409 }),
    ),
  );
  const view = await mount();
  await act(async () => {
    await view.result.current.createEntry(body).catch(() => {});
  });
  await waitFor(() =>
    expect(screen.getByText("Couldn't save your changes.")).toBeVisible(),
  );
  expect(view.result.current.state).toEqual(createMockUserMovieData());
});

it.each([
  { operation: "edit", answer: "lost", rereads: true },
  { operation: "edit", answer: 502, rereads: true },
  { operation: "edit", answer: 404, rereads: true },
  { operation: "edit", answer: 409, rereads: true },
  { operation: "edit", answer: 400, rereads: true },
  { operation: "edit", answer: 429, rereads: false },
  { operation: "delete", answer: "lost", rereads: true },
  { operation: "delete", answer: 502, rereads: true },
  { operation: "delete", answer: 404, rereads: true },
  { operation: "delete", answer: 429, rereads: false },
] as const)(
  "after a $operation answered $answer, rereads the log, its lists and the page's marks: $rereads",
  async ({ operation, answer, rereads }) => {
    const reads = { library: 0, film: 0, activity: 0 };
    const emptyPage = {
      page: 1,
      total_pages: 0,
      total_results: 0,
      results: [],
    };
    const write = () =>
      answer === "lost"
        ? HttpResponse.error()
        : HttpResponse.json(
            { detail: answer === 400 ? "Add a date or a review." : "Refused" },
            { status: answer },
          );
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1/entries/7`, write),
      http.delete(`${apiBaseUrl}/user-movie-data/1/entries/7`, write),
      http.get(`${apiBaseUrl}/user-movie-data/movies`, () => {
        reads.library++;
        return HttpResponse.json({ ...emptyPage, next_tmdb_page_start: null });
      }),
      http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
        reads.film++;
        return HttpResponse.json({ record, entries: [entry] });
      }),
      http.get(`${apiBaseUrl}/user-movie-data/entries`, () => {
        reads.activity++;
        return HttpResponse.json(emptyPage);
      }),
    );
    const view = await mount();
    const { client } = view.result.current;
    const page = movieDetailQuery(1).queryKey;
    const marks = createMockUserMovieData();
    client.setQueryData(
      page,
      createMockMovieDetail({ user_movie_data: marks }),
    );
    const lists = [
      new QueryObserver(client, libraryQuery({})).subscribe(() => {}),
      new QueryObserver(client, movieEntriesQuery(1)).subscribe(() => {}),
      new QueryObserver(client, activityQuery({})).subscribe(() => {}),
    ];
    try {
      await waitFor(() =>
        expect(reads).toEqual({ library: 1, film: 1, activity: 1 }),
      );
      await act(async () => {
        await (
          operation === "edit"
            ? view.result.current.editEntry(7, { rating: 8 })
            : view.result.current.deleteEntry(7)
        ).catch(() => {});
      });
      // the form reports a review changed elsewhere
      if (answer !== 409)
        expect(
          await screen.findByRole("status", {
            name: "Couldn't save your changes.",
          }),
        ).toHaveAccessibleDescription(
          // the server says which of an entry's rules the change would break
          answer === 400 ? "Add a date or a review." : "Try again.",
        );
      const times = rereads ? 2 : 1;
      await waitFor(() =>
        expect(reads).toEqual({ library: times, film: times, activity: times }),
      );
      await waitFor(() =>
        expect(client.getQueryData(page)?.user_movie_data).toEqual(
          rereads ? record : marks,
        ),
      );
      expect(
        screen.queryAllByRole("status", {
          name: "Couldn't save your changes.",
        }),
      ).toHaveLength(answer === 409 ? 0 : 1);
    } finally {
      lists.forEach((unsubscribe) => unsubscribe());
    }
  },
);

it.each(["mounted", "multiple", "unmounted", "offline"] as const)(
  "settles retired queued entries and permits the next owner's write (%s)",
  async (mode) => {
    const release = gate();
    const entered = gate();
    let posts = 0;
    const outcomes: unknown[] = [];
    const pending: Promise<void>[] = [];
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, async () => {
        entered.release();
        await release.wait;
        return HttpResponse.json(mockMovieSave(record));
      }),
      http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
        posts++;
        return HttpResponse.json(mockEntryCreate({ entry, record }), {
          status: 201,
        });
      }),
    );
    const view = await mount(mode !== "unmounted");
    const client = view.result.current.client;
    try {
      await actUntil("the held movie save request", () => {
        view.result.current.save({ user_liked: true });
        return entered.wait;
      });
      if (mode === "offline") onlineManager.setOnline(false);
      act(() => {
        const writes: (() => Promise<EntryWriteResponse>)[] = [
          () => view.result.current.createEntry(body),
        ];
        if (mode === "multiple") {
          writes.push(
            () => view.result.current.editEntry(7, body),
            () => view.result.current.deleteEntry(7),
          );
        }
        for (const write of writes) {
          pending.push(
            write().then(
              (value) => {
                outcomes.push(value);
              },
              (error: unknown) => {
                outcomes.push(error);
              },
            ),
          );
        }
      });
      await waitFor(() =>
        expect(
          client
            .getMutationCache()
            .getAll()
            .filter((item) => item.state.isPaused),
        ).toHaveLength(pending.length),
      );
      expect(view.result.current.isPending).toBe(true);
      if (mode === "unmounted") {
        view.unmount();
        expect(outcomes).toHaveLength(0);
      }
      await act(async () => {
        await changeOfUser(client);
      });
      await waitFor(() => expect(outcomes).toHaveLength(pending.length));
      expect(outcomes.every(isCancel)).toBe(true);
      await Promise.all(pending);
      expect(client.getMutationCache().getAll()).toHaveLength(0);
      expect(posts).toBe(0);
      expect(
        screen.queryByText("Couldn't save your changes."),
      ).not.toBeInTheDocument();
      if (mode !== "unmounted") {
        expect(view.result.current.isPending).toBe(false);
        expect(view.result.current.state).toEqual(createMockUserMovieData());
        onlineManager.setOnline(true);
        await act(async () => {
          await view.result.current.createEntry(body);
        });
        await waitFor(() => expect(view.result.current.state).toEqual(record));
        expect(view.result.current.isPending).toBe(false);
        expect(posts).toBe(1);
      }
    } finally {
      onlineManager.setOnline(true);
      release.release();
      view.unmount();
      act(() => beginUserChange(client));
    }
  },
);

it("aborts an entry already in transport and ignores its obsolete response", async () => {
  const release = gate();
  const entered = gate();
  let aborted = false;
  server.use(
    http.post(
      `${apiBaseUrl}/user-movie-data/1/entries`,
      async ({ request }) => {
        request.signal.addEventListener("abort", () => {
          aborted = true;
        });
        entered.release();
        await release.wait;
        return HttpResponse.json(mockEntryCreate({ entry, record }), {
          status: 201,
        });
      },
    ),
  );
  const view = await mount();
  try {
    let result: Promise<unknown>;
    await actUntil("the entry request", () => {
      result = view.result.current.createEntry(body).catch(() => {});
      return entered.wait;
    });
    await act(async () => {
      await changeOfUser(view.result.current.client);
      release.release();
      await result;
    });
    await waitFor(() => expect(aborted).toBe(true));
    expect(view.result.current.state).toEqual(createMockUserMovieData());
    expect(
      screen.queryByText("Couldn't save your changes."),
    ).not.toBeInTheDocument();
  } finally {
    release.release();
    view.unmount();
  }
});

it("deletes through shared options without a mounted hook, queues behind saves and refreshes the lists", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const held = gate();
  const deleteHeld = gate();
  const events: string[] = [];
  const counts = { library: 0, film: 0, activity: 0 };
  const deletedRecord = { ...record, has_entries: false, last_logged_on: null };
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async () => {
      events.push("save");
      await held.wait;
      return HttpResponse.json(mockMovieSave(record, record));
    }),
    http.delete(`${apiBaseUrl}/user-movie-data/1/entries/7`, async () => {
      events.push("delete");
      await deleteHeld.wait;
      return HttpResponse.json({
        entry,
        record: deletedRecord,
      } satisfies EntryWriteResponse);
    }),
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () => {
      counts.library++;
      return HttpResponse.json({
        page: 1,
        total_pages: 0,
        total_results: 0,
        results: [],
        next_tmdb_page_start: null,
      });
    }),
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
      counts.film++;
      return HttpResponse.json({
        record: events.includes("delete") ? deletedRecord : record,
        entries: events.includes("delete") ? [] : [entry],
      });
    }),
    http.get(`${apiBaseUrl}/user-movie-data/entries`, () => {
      counts.activity++;
      return HttpResponse.json({
        page: 1,
        total_pages: 0,
        total_results: 0,
        results: [],
      });
    }),
  );
  const reads = [
    new QueryObserver(client, libraryQuery({})).subscribe(() => {}),
    new QueryObserver(client, movieEntriesQuery(1)).subscribe(() => {}),
    new QueryObserver(client, activityQuery({})).subscribe(() => {}),
  ];
  try {
    await waitFor(() =>
      expect(counts).toEqual({ library: 1, film: 1, activity: 1 }),
    );
    const change = getChangeCount();
    const save = new MutationObserver(client, saveMutationOptions(1)).mutate({
      kind: "save",
      changes: { user_liked: true },
      change,
    });
    await waitFor(() => expect(events).toEqual(["save"]));
    const observer = new MutationObserver(client, entryMutationOptions(1));
    const deletion = observer.mutate({
      kind: "entry",
      operation: "delete",
      entryId: 7,
      change,
    });
    await waitFor(() =>
      expect(observer.getCurrentResult().isPaused).toBe(true),
    );
    expect(events).toEqual(["save"]);
    held.release();
    await save;
    await waitFor(() => expect(counts.library).toBe(2));
    deleteHeld.release();
    await expect(deletion).resolves.toEqual({
      entry,
      record: deletedRecord,
    });
    await waitFor(() =>
      expect(counts).toEqual({ library: 3, film: 2, activity: 2 }),
    );
    expect(events).toEqual(["save", "delete"]);
    expect(client.getQueryData(movieEntriesQuery(1).queryKey)).toEqual({
      record: deletedRecord,
      entries: [],
    });
  } finally {
    held.release();
    deleteHeld.release();
    reads.forEach((unsubscribe) => unsubscribe());
    beginUserChange(client);
    client.clear();
  }
});

it("shared entry options reject a write belonging to an earlier user", async () => {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  let requests = 0;
  server.use(
    http.delete(`${apiBaseUrl}/user-movie-data/1/entries/7`, () => {
      requests++;
      return HttpResponse.json({ entry, record } satisfies EntryWriteResponse);
    }),
  );
  const change = getChangeCount();
  beginUserChange(client);
  const observer = new MutationObserver(client, entryMutationOptions(1));
  await expect(
    observer.mutate({ kind: "entry", operation: "delete", entryId: 7, change }),
  ).rejects.toSatisfy(isCancel);
  expect(requests).toBe(0);
  client.clear();
});

it("a log that can't be deleted says so for eight seconds", async () => {
  server.use(
    http.delete(`${apiBaseUrl}/user-movie-data/1/entries/7`, () =>
      HttpResponse.json({ detail: "Refused" }, { status: 429 }),
    ),
  );
  const view = await mount();
  const clock = holdToastClock();
  await act(async () => {
    await view.result.current.deleteEntry(7).catch(() => {});
  });
  await clock.expectToLast(
    await screen.findByRole("status", { name: "Couldn't save your changes." }),
    8000,
  );
});
