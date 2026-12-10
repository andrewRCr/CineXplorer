import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { beginUserChange } from "@/lib/session";
import { isRecord } from "@/utilities/typeGuards";
import { gate } from "@tests/helpers/web-locks";
import {
  homeActivityQuery,
  homeWatchlistQuery,
  libraryQuery,
  movieEntriesQuery,
} from "@/lib/queries";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { toaster } from "@/components/core/chakra/toaster";
import { clearBrowserAuth } from "@tests/helpers/auth";
import {
  mockEntryCreate,
  mockMovieSave,
  createMockUserMovieData,
  createMockMovieSuggestion,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import userEvent from "@testing-library/user-event";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import type { MovieEntries } from "@/services/userMovieDataService";
import { entry, freshEntry, Opener } from "./entryDialogFixtures";
import { queryClient } from "@/lib/queryClient";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";

beforeEach(() => {
  clearBrowserAuth();
  document.cookie = "csrftoken=host-test; path=/";
  act(() => toaster.remove());
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json({ record: createMockUserMovieData(), entries: [] }),
    ),
  );
});
afterEach(() => {
  act(() => toaster.remove());
  vi.useRealTimers();
});

it.each(["dated", "review", "save", "edit"] as const)(
  "closes a %s save with one toast and restores only its changes",
  async (kind) => {
    const shown = createMockUserMovieData(
      kind === "save" || kind === "edit"
        ? {
            user_watched: true,
            user_liked: true,
            user_rating: 7,
            has_entries: kind === "edit",
          }
        : { user_on_watchlist: true },
    );
    const returned =
      kind === "save"
        ? { ...shown, user_rating: null }
        : kind === "edit"
          ? { ...shown, user_liked: false }
          : {
              ...shown,
              user_watched: true,
              user_on_watchlist: false,
              has_entries: true,
              last_logged_on:
                kind === "dated"
                  ? new Date().toLocaleDateString("en-CA")
                  : null,
            };
    const createdEntry = {
      ...entry,
      id: 8,
      watched_on: returned.last_logged_on,
      rating: null,
      review: kind === "review" ? "A review" : null,
    };
    const events: { method: string; body?: unknown }[] = [];
    server.use(
      http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
        HttpResponse.json({
          record: shown,
          entries: kind === "edit" ? [entry] : [],
        }),
      ),
      http.post(
        `${apiBaseUrl}/user-movie-data/1/entries`,
        async ({ request }) => {
          events.push({ method: "create", body: await request.json() });
          return HttpResponse.json(
            mockEntryCreate({ entry: createdEntry, record: returned }, shown),
            { status: 201 },
          );
        },
      ),
      http.put(
        `${apiBaseUrl}/user-movie-data/1/entries/7`,
        async ({ request }) => {
          events.push({ method: "edit", body: await request.json() });
          return HttpResponse.json({ entry, record: returned });
        },
      ),
      http.delete(`${apiBaseUrl}/user-movie-data/1/entries/8`, () => {
        events.push({ method: "delete" });
        return HttpResponse.json({
          entry: createdEntry,
          record: { ...returned, has_entries: false, last_logged_on: null },
        });
      }),
      http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
        events.push({ method: "save", body: await request.json() });
        return HttpResponse.json(
          mockMovieSave(
            kind === "save" && events.length === 1 ? returned : shown,
            events.length === 1 ? shown : returned,
          ),
        );
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener edit={kind === "edit"} dateOn={kind === "dated"} />
      </EntryDialogHost>,
    );
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
    );
    if (kind === "review")
      await user.type(
        screen.getByRole("textbox", { name: "Review" }),
        "A review",
      );
    if (kind === "save")
      await user.click(screen.getByRole("button", { name: "Clear" }));
    if (kind === "edit")
      await user.click(screen.getByRole("checkbox", { name: "Liked" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const title =
      kind === "dated"
        ? "Logged"
        : kind === "review"
          ? "Review saved"
          : kind === "save"
            ? "Saved"
            : "Entry updated";
    await waitFor(() => expect(screen.getByText(title)).toBeVisible());
    expect(screen.getAllByText(title)).toHaveLength(1);
    expect(screen.queryByText("Rating cleared")).not.toBeInTheDocument();
    if (kind === "dated") {
      expect(
        screen.getByText("Also removed from your watchlist."),
      ).toBeVisible();
      expect(
        screen.queryByText("Also marked as watched."),
      ).not.toBeInTheDocument();
    }
    if (kind === "review")
      expect(
        screen.getByText(
          "Also marked as watched and removed from your watchlist.",
        ),
      ).toBeVisible();
    if (kind === "edit") {
      expect(
        screen.queryByText("Your like was removed."),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument();
      return;
    }
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(events.map((event) => event.method)).toEqual(
        kind === "save" ? ["save", "save"] : ["create", "delete", "save"],
      ),
    );
    expect(events.at(-1)?.body).toEqual(
      kind === "save"
        ? {
            user_rating: 7,
            undo: true,
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }
        : {
            user_watched: false,
            user_on_watchlist: true,
            user_liked: false,
            undo: true,
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument(),
    );
  },
);

it.each([true, false])(
  "a create with no changed tracking field offers deletion-only Undo; deletion succeeds: %s",
  async (success) => {
    const shown = createMockUserMovieData({ user_watched: true });
    const events: string[] = [];
    server.use(
      http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
        HttpResponse.json({ record: shown, entries: [] }),
      ),
      http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
        events.push("create");
        return HttpResponse.json(
          mockEntryCreate(
            {
              entry: freshEntry(),
              record: { ...shown, has_entries: true },
            },
            shown,
          ),
          { status: 201 },
        );
      }),
      http.delete(`${apiBaseUrl}/user-movie-data/1/entries/7`, () => {
        events.push("delete");
        return success
          ? HttpResponse.json({ entry: freshEntry(), record: shown })
          : HttpResponse.json({ detail: "Refused" }, { status: 429 });
      }),
      http.patch(`${apiBaseUrl}/user-movie-data/1`, () => {
        events.push("save");
        return HttpResponse.json(mockMovieSave(shown, shown));
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
      </EntryDialogHost>,
    );
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    if (!success)
      await waitFor(() =>
        expect(screen.getByText("Failed to save entry")).toBeVisible(),
      );
    await waitFor(() => expect(events).toEqual(["create", "delete"]));
  },
);

const recordUrl = `${apiBaseUrl}/user-movie-data/1`;
const entriesUrl = `${recordUrl}/entries`;

function answerLogWrites() {
  const before = createMockUserMovieData({ user_on_watchlist: true });
  let record = before;
  let entries: MovieEntries["entries"] = [];
  let nextId = 7;
  const events: { method: string; body?: unknown }[] = [];
  server.use(
    http.get(entriesUrl, () => HttpResponse.json({ record, entries })),
    http.post(entriesUrl, () => {
      const previous = record;
      const created = { ...freshEntry(), id: nextId++ };
      events.push({ method: "POST" });
      entries = [created, ...entries];
      record = {
        ...record,
        user_watched: true,
        user_on_watchlist: false,
        has_entries: true,
        last_logged_on: created.watched_on,
      };
      return HttpResponse.json(
        mockEntryCreate({ entry: created, record }, previous),
        { status: 201 },
      );
    }),
  );
  function deleteLog() {
    events.push({ method: "DELETE" });
    const deleted = entries.find(({ id }) => id === 7);
    if (!deleted)
      return HttpResponse.json({ detail: "Not Found" }, { status: 404 });
    entries = entries.filter(({ id }) => id !== deleted.id);
    record = {
      ...record,
      has_entries: entries.length > 0,
      last_logged_on: entries[0]?.watched_on ?? null,
    };
    return HttpResponse.json({ entry: deleted, record });
  }
  function restoreLog() {
    if (entries.length)
      return HttpResponse.json(
        {
          detail:
            "Remove your rating and entries before marking this film unwatched.",
        },
        { status: 409 },
      );
    const previous = record;
    record = before;
    return HttpResponse.json(mockMovieSave(record, previous));
  }
  return { events, deleteLog, restoreLog };
}

async function logEntry(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  const save = screen.getByRole("button", { name: "Save" });
  await waitFor(() => expect(save).toBeEnabled());
  await user.click(save);
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  return screen.findByRole("status", { name: "Logged" });
}

it("retries a log's failed restore without deleting the entry again", async () => {
  const { events, deleteLog, restoreLog } = answerLogWrites();
  let restoreAttempts = 0;
  server.use(
    http.delete(`${entriesUrl}/7`, deleteLog),
    http.patch(recordUrl, async ({ request }) => {
      events.push({ method: "PATCH", body: await request.json() });
      return ++restoreAttempts === 1
        ? HttpResponse.json({ detail: "Server error" }, { status: 500 })
        : restoreLog();
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
    </EntryDialogHost>,
  );
  const logged = await logEntry(user);
  vi.useFakeTimers({
    toFake: [
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
      "Date",
    ],
  });
  await user.click(within(logged).getByRole("button", { name: "Undo" }));
  const failed = await screen.findByRole("status", {
    name: "Failed to update watchlist",
  });
  await act(async () => vi.advanceTimersByTimeAsync(64));
  expect(failed).toHaveTextContent("Please try again.");
  const restore = {
    method: "PATCH",
    body: {
      user_watched: false,
      user_on_watchlist: true,
      user_liked: false,
      undo: true,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };
  expect(events).toEqual([{ method: "POST" }, { method: "DELETE" }, restore]);
  expect(
    within(failed).getByRole("button", { name: "Try again" }),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Surviving control" }));
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(failed).toBeVisible();
  await user.click(within(failed).getByRole("button", { name: "Try again" }));
  const restored = await screen.findByRole("status", {
    name: "Added to watchlist",
  });
  await act(async () => vi.advanceTimersByTimeAsync(64));
  expect(restored).toBeVisible();
  expect(events).toEqual([
    { method: "POST" },
    { method: "DELETE" },
    restore,
    restore,
  ]);
  expect(
    within(restored).queryByRole("button", { name: "Undo" }),
  ).not.toBeInTheDocument();
});

it.each(["refused", "lost"] as const)(
  "a deletion whose answer is %s stops Undo before restoring and offers no retry",
  async (answer) => {
    const { events, deleteLog, restoreLog } = answerLogWrites();
    server.use(
      http.delete(`${entriesUrl}/7`, () => {
        if (answer === "lost") {
          deleteLog();
          return HttpResponse.error();
        }
        events.push({ method: "DELETE" });
        return HttpResponse.json({ detail: "Server error" }, { status: 500 });
      }),
      http.patch(recordUrl, async ({ request }) => {
        events.push({ method: "PATCH", body: await request.json() });
        return restoreLog();
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
      </EntryDialogHost>,
    );
    const logged = await logEntry(user);
    await user.click(within(logged).getByRole("button", { name: "Undo" }));
    const failed = await screen.findByRole("status", {
      name: "Failed to save entry",
    });
    await waitFor(() => expect(logged).not.toBeInTheDocument());
    await logEntry(user);
    expect(events).toEqual([
      { method: "POST" },
      { method: "DELETE" },
      { method: "POST" },
    ]);
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
    expect(failed).toBeVisible();
  },
);

it("failed saves retain the dialog and typed review", async () => {
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json({ detail: "Refused" }, { status: 429 }),
    ),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
    </EntryDialogHost>,
  );
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled(),
  );
  await user.type(
    screen.getByRole("textbox", { name: "Review" }),
    "Keep my review",
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.getByText("Failed to save entry")).toBeVisible(),
  );
  expect(
    screen.getByRole("status", { name: "Failed to save entry" }),
  ).toHaveAccessibleDescription("Please try again.");
  expect(screen.getByRole("dialog", { name: "Review or log" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
    "Keep my review",
  );
});

const logPath = `${apiBaseUrl}/user-movie-data/1/entries`;
const openMessage =
  "Check your connection and save again. It won't be logged twice.";
const closedMessage = "Check the film's log before you log it again.";
const saveButton = () => screen.getByRole("button", { name: "Save" });
const dialog = () => screen.getByRole("dialog", { name: "Review or log" });
const failedSave = () =>
  screen.findByRole("status", {
    name: /^(Couldn't confirm the save|Failed to save entry)$/,
  });

it.each(["open", "closed"] as const)(
  "describes the lost response for a form that is %s",
  async (form) => {
    const response = gate();
    server.use(
      http.post(logPath, async () => {
        await response.wait;
        return HttpResponse.error();
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
      </EntryDialogHost>,
    );
    await openLog(user);
    await user.click(saveButton());
    if (form === "closed") {
      await user.click(within(dialog()).getByRole("button", { name: "Close" }));
    }
    response.release();
    const failed = await failedSave();
    expect(failed).toHaveAccessibleName("Couldn't confirm the save");
    expect(failed).toHaveAccessibleDescription(
      form === "open" ? openMessage : closedMessage,
    );
  },
);

async function openLog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  await waitFor(() => expect(saveButton()).toBeEnabled());
}

it.each(["retry", "new opening"] as const)(
  "sends a UUID for a %s",
  async (action) => {
    const sent: unknown[] = [];
    const record = createMockUserMovieData();
    server.use(
      http.post(logPath, async ({ request }) => {
        const body: unknown = await request.json();
        sent.push(isRecord(body) ? body.draft_id : undefined);
        return sent.length === 1
          ? HttpResponse.error()
          : HttpResponse.json(
              mockEntryCreate({ entry: freshEntry(), record }, record),
              { status: 201 },
            );
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
      </EntryDialogHost>,
    );
    await openLog(user);
    await user.click(saveButton());
    await failedSave();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    if (action === "new opening") {
      await user.click(
        within(dialog()).getByRole("button", { name: "Cancel" }),
      );
      await openLog(user);
    }
    await user.click(saveButton());
    await screen.findByRole("status", { name: "Logged" });
    expect(sent).toHaveLength(2);
    expect(sent[0]).toMatch(
      /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
    );
    if (action === "retry") expect(sent[1]).toBe(sent[0]);
    else expect(sent[1]).not.toBe(sent[0]);
  },
);

function observeReads({
  readLog,
  marks,
}: {
  readLog?: (log: MovieEntries) => Response | Promise<Response>;
  marks?: Partial<MovieEntries["record"]>;
} = {}) {
  const viewing = freshEntry();
  const initial = createMockUserMovieData({ user_on_watchlist: true });
  const saved = createMockUserMovieData({
    user_watched: true,
    has_entries: true,
    last_logged_on: viewing.watched_on,
    ...marks,
  });
  const counts = { log: 0, library: 0, watchlist: 0, activity: 0 };
  let recordReads = 0;
  let persisted = false;
  let navigateAway = () => {};
  let changeOwner = () => {};
  let mutations = (): unknown[] => [];
  server.use(
    http.get(recordUrl, () => {
      recordReads++;
      return HttpResponse.json(persisted ? saved : initial);
    }),
    http.get(logPath, () => {
      counts.log++;
      const log = persisted
        ? { record: saved, entries: [viewing] }
        : { record: initial, entries: [] };
      return readLog?.(log) ?? HttpResponse.json(log);
    }),
    http.get(`${apiBaseUrl}/user-movie-data/entries`, () => {
      counts.activity++;
      return HttpResponse.json({
        results: [],
        total_pages: 1,
        total_results: 0,
        page: 1,
      });
    }),
    http.get(`${apiBaseUrl}/user-movie-data/movies`, ({ request }) => {
      const watchlist = new URL(request.url).searchParams.has("watchlist");
      counts[watchlist ? "watchlist" : "library"]++;
      return HttpResponse.json({
        results: [],
        total_pages: 1,
        total_results: 0,
        page: 1,
      });
    }),
  );
  function Reads() {
    const navigate = useNavigate();
    const client = useQueryClient();
    useEffect(() => {
      navigateAway = () => {
        void navigate("/next");
      };
      changeOwner = () => beginUserChange(client);
      mutations = () =>
        client
          .getMutationCache()
          .getAll()
          .map(({ state }) => state.variables);
      if (readLog) {
        const { retry } = queryClient.getDefaultOptions().queries ?? {};
        client.setDefaultOptions({ queries: { retry, retryDelay: 0 } });
      }
    }, [navigate, client]);
    const log = useQuery({ ...movieEntriesQuery(1), staleTime: Infinity });
    const { state, press } = useUserMovieState(1, log.data?.record);
    useQuery(libraryQuery({}));
    useQuery(homeWatchlistQuery());
    useQuery(homeActivityQuery());
    return (
      <>
        <button
          aria-pressed={state.user_liked}
          onClick={() => press("user_liked", !state.user_liked)}
        >
          Like
        </button>
        <output aria-label="Saved viewings">{log.data?.entries.length}</output>
      </>
    );
  }
  return {
    counts,
    recordReads: () => recordReads,
    mutations: () => mutations(),
    Reads,
    navigateAway: () => navigateAway(),
    changeOwner: () => changeOwner(),
    write: () => {
      persisted = true;
    },
    result: mockEntryCreate({ entry: viewing, record: saved }, saved),
  };
}

it.each(["Cancel", "Close", "Escape", "navigate", "discard"] as const)(
  "rereads the viewing, library and watchlist after leaving by %s",
  async (route) => {
    const { counts, Reads, write, navigateAway } = observeReads();
    server.use(
      http.post(logPath, () => {
        write();
        return HttpResponse.error();
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
        <Reads />
      </EntryDialogHost>,
    );
    await openLog(user);
    if (route === "discard")
      await user.type(
        within(dialog()).getByRole("textbox", { name: "Review" }),
        "My review",
      );
    const beforeClose = { ...counts };
    await user.click(saveButton());
    await failedSave();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(counts).toEqual(beforeClose);
    if (route === "Escape") await user.keyboard("{Escape}");
    else if (route === "navigate")
      await act(async () => {
        navigateAway();
      });
    else if (route === "discard") {
      await user.click(
        within(dialog()).getByRole("button", { name: "Cancel" }),
      );
      await user.click(
        within(screen.getByRole("alertdialog")).getByRole("button", {
          name: "Discard",
        }),
      );
    } else
      await user.click(within(dialog()).getByRole("button", { name: route }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Review or log" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Saved viewings" }),
      ).toHaveTextContent("1"),
    );
    expect(counts).toEqual({
      log: beforeClose.log + 1,
      library: beforeClose.library + 1,
      watchlist: beforeClose.watchlist + 1,
      activity: beforeClose.activity + 1,
    });
  },
);

it("reconciles a failure after closing with one log read", async () => {
  const { counts, Reads, write, recordReads } = observeReads({
    marks: { user_liked: true },
  });
  const request = gate();
  const response = gate();
  server.use(
    http.post(logPath, async () => {
      write();
      request.release();
      await response.wait;
      return HttpResponse.error();
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  await user.click(saveButton());
  await request.wait;
  await user.click(within(dialog()).getByRole("button", { name: "Close" }));
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Review or log" }),
    ).not.toBeInTheDocument(),
  );
  const beforeResponse = { ...counts };
  expect(
    screen.getByRole("status", { name: "Saved viewings" }),
  ).toHaveTextContent("0");
  response.release();
  await failedSave();
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Saved viewings" }),
    ).toHaveTextContent("1"),
  );
  expect(counts).toEqual({
    log: beforeResponse.log + 1,
    library: beforeResponse.library + 1,
    watchlist: beforeResponse.watchlist + 1,
    activity: beforeResponse.activity + 1,
  });
  expect(recordReads()).toBe(0);
  expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it.each(["neither mark", "Liked", "rating"] as const)(
  "takes the reread marks after opening before the loss (changed %s)",
  async (changed) => {
    const saveResponse = gate();
    const logResponse = gate();
    const logStarted = gate();
    const { Reads, write } = observeReads({
      marks: { user_liked: changed !== "Liked", user_rating: 8 },
      async readLog(log) {
        if (log.entries.length) {
          logStarted.release();
          await logResponse.wait;
        }
        return HttpResponse.json(log);
      },
    });
    server.use(
      http.post(logPath, async () => {
        await saveResponse.wait;
        write();
        return HttpResponse.error();
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
        <Reads />
      </EntryDialogHost>,
    );
    await openLog(user);
    await user.click(saveButton());
    await user.click(within(dialog()).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await openLog(user);
    const liked = screen.getByRole("checkbox", { name: "Liked" });
    const rating = within(screen.getByRole("radiogroup", { name: "Rating" }));
    if (changed === "Liked") await user.click(liked);
    if (changed === "rating") {
      await user.click(rating.getByRole("radio", { name: "2 stars" }));
      expect(rating.getByRole("radio", { checked: true })).toHaveAccessibleName(
        "2 stars",
      );
    }
    const visitorRating = rating.queryByRole("radio", { checked: true });
    saveResponse.release();
    try {
      await failedSave();
      await logStarted.wait;
      await waitFor(() => expect(liked).toBeDisabled()).catch(() =>
        expect.soft(liked).toBeDisabled(),
      );
    } finally {
      logResponse.release();
    }
    await waitFor(() => expect(liked).toBeEnabled());
    expect.soft(liked).toBeChecked();
    const settledRating = rating.queryByRole("radio", { checked: true });
    if (changed === "rating") expect(settledRating).toBe(visitorRating);
    else expect(settledRating).toHaveAccessibleName("4 stars");
  },
);

it.each(["close", "change user"] as const)(
  "avoids a duplicate or obsolete refresh after a lost response (%s)",
  async (action) => {
    const { counts, Reads, result, write, changeOwner, recordReads } =
      observeReads();
    const retryStarted = gate();
    const retryResponse = gate();
    let attempts = 0;
    server.use(
      http.post(logPath, async () => {
        write();
        if (++attempts === 1) return HttpResponse.error();
        retryStarted.release();
        await retryResponse.wait;
        return HttpResponse.json(result, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
        <Reads />
      </EntryDialogHost>,
    );
    await openLog(user);
    await user.click(saveButton());
    await failedSave();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    const beforeClose = { ...counts };
    if (action === "close") {
      await user.click(saveButton());
      await retryStarted.wait;
      await user.click(within(dialog()).getByRole("button", { name: "Close" }));
      expect(counts).toEqual(beforeClose);
      retryResponse.release();
      await screen.findByRole("status", { name: "Logged" });
      await waitFor(() =>
        expect(
          screen.getByRole("status", { name: "Saved viewings" }),
        ).toHaveTextContent("1"),
      );
      expect(counts).toEqual({
        log: beforeClose.log + 1,
        library: beforeClose.library + 1,
        watchlist: beforeClose.watchlist + 1,
        activity: beforeClose.activity + 1,
      });
    } else {
      await act(async () => {
        changeOwner();
      });
      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: "Review or log" }),
        ).not.toBeInTheDocument(),
      );
      expect(counts).toEqual(beforeClose);
      expect(
        screen.queryByRole("status", { name: "Couldn't confirm the save" }),
      ).not.toBeInTheDocument();
    }
    expect(recordReads()).toBe(0);
  },
);

it("keeps only create data in the mutation cache after closing", async () => {
  const { Reads, mutations } = observeReads();
  server.use(http.post(logPath, () => HttpResponse.error()));
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  await user.click(saveButton());
  await failedSave();
  await user.click(within(dialog()).getByRole("button", { name: "Close" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const create = mutations().find(
    (variables) => isRecord(variables) && variables.operation === "create",
  );
  expect(create).toStrictEqual({
    kind: "entry",
    operation: "create",
    change: expect.any(Number),
    data: {
      draft_id: expect.any(String),
      liked: false,
      rating: null,
      review: null,
      rewatch: false,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      watched_on: freshEntry().watched_on,
    },
  });
});

it("reads the marks before a write queued just after closing", async () => {
  const releaseRecord = gate();
  const requests: string[] = [];
  const watched = createMockUserMovieData({ user_watched: true });
  const { Reads, write } = observeReads({
    async readLog(log) {
      if (log.entries.length) {
        requests.push("read marks");
        await releaseRecord.wait;
        requests.push("confirm marks");
      }
      return HttpResponse.json(log);
    },
  });
  server.use(
    http.post(logPath, () => {
      write();
      return HttpResponse.error();
    }),
    http.patch(recordUrl, () => {
      requests.push("save Like");
      return HttpResponse.json(mockMovieSave({ ...watched, user_liked: true }));
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  await user.click(saveButton());
  await failedSave();
  await user.click(within(dialog()).getByRole("button", { name: "Close" }));
  const like = await screen.findByRole("button", { name: "Like" });
  try {
    await user.click(like);
    expect(like).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(requests).toEqual(["read marks"]));
  } finally {
    releaseRecord.release();
  }
  await waitFor(() =>
    expect(requests).toEqual(["read marks", "confirm marks", "save Like"]),
  );
  expect(like).toHaveAttribute("aria-pressed", "true");
});

it("refreshes the log, library and watchlist after the marks read exhausts its retries", async () => {
  let failures = 0;
  const { counts, Reads, recordReads, write } = observeReads({
    readLog(log) {
      if (log.entries.length && failures < 3) {
        failures++;
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
      }
      return HttpResponse.json(log);
    },
  });
  server.use(
    http.post(logPath, () => {
      write();
      return HttpResponse.error();
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  await user.click(saveButton());
  await failedSave();
  expect(recordReads()).toBe(0);
  const beforeClose = { ...counts };
  await user.click(within(dialog()).getByRole("button", { name: "Close" }));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Saved viewings" }),
    ).toHaveTextContent("1"),
  );
  expect(failures).toBe(3);
  expect(recordReads()).toBe(0);
  expect(counts).toEqual({
    log: beforeClose.log + 4,
    library: beforeClose.library + 1,
    watchlist: beforeClose.watchlist + 1,
    activity: beforeClose.activity + 1,
  });
  expect(
    screen.queryByRole("status", { name: "Server error" }),
  ).not.toBeInTheDocument();
});

it("reuses the lost save notice and removes it when a retry succeeds", async () => {
  const { Reads, result, recordReads } = observeReads();
  let attempts = 0;
  server.use(
    http.post(logPath, () =>
      ++attempts <= 2
        ? HttpResponse.error()
        : HttpResponse.json(result, { status: 201 }),
    ),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  const notices = () =>
    screen.getAllByRole("status", { name: "Couldn't confirm the save" });
  await user.click(saveButton());
  await failedSave();
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await user.click(saveButton());
  await waitFor(() => expect(saveButton()).toBeEnabled());
  expect(attempts).toBe(2);
  expect.soft(notices()).toHaveLength(1);
  await user.click(saveButton());
  await screen.findByRole("status", { name: "Logged" });
  expect(
    screen.queryByRole("status", { name: "Couldn't confirm the save" }),
  ).not.toBeInTheDocument();
  expect(recordReads()).toBe(0);
});

it.each(["retry the first film", "close"] as const)(
  "keeps each film's lost save notice when the visitor chooses to %s",
  async (action) => {
    const { result } = observeReads();
    const secondLog = `${apiBaseUrl}/user-movie-data/2/entries`;
    let firstWrites = 0;
    server.use(
      http.get(secondLog, () =>
        HttpResponse.json({
          record: createMockUserMovieData({ tmdb_id: 2 }),
          entries: [],
        }),
      ),
      http.get(`${apiBaseUrl}/movies/suggestions`, () =>
        HttpResponse.json([
          createMockMovieSuggestion({ tmdb_id: 1, title: "Test film" }),
          createMockMovieSuggestion({ tmdb_id: 2, title: "Second film" }),
        ]),
      ),
      http.post(logPath, () =>
        ++firstWrites === 1
          ? HttpResponse.error()
          : HttpResponse.json(result, { status: 201 }),
      ),
      http.post(secondLog, () => HttpResponse.error()),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener filmChangeable />
      </EntryDialogHost>,
    );
    const choose = async (title: string) => {
      await user.click(screen.getByRole("button", { name: "Change" }));
      await user.type(screen.getByRole("combobox", { name: "Film" }), title);
      await user.click(
        await screen.findByRole("option", { name: `${title} 2024` }),
      );
      await waitFor(() => expect(saveButton()).toBeEnabled());
    };
    const notices = () =>
      screen.queryAllByRole("status", { name: "Couldn't confirm the save" });
    await openLog(user);
    await user.click(saveButton());
    const first = await failedSave();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await choose("Second film");
    await user.click(saveButton());
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect.soft(notices()).toHaveLength(2);
    const second = notices().find((notice) => notice !== first);
    expect(second).toBeDefined();
    await user.click(saveButton());
    await waitFor(() => expect(saveButton()).toBeEnabled());
    const latestSecond = notices().find((notice) => notice !== first);
    expect(latestSecond).toBeDefined();
    expect(latestSecond).not.toBe(second);
    expect.soft(notices()).toContain(first);

    if (action === "retry the first film") {
      await choose("Test film");
      await user.click(saveButton());
      await screen.findByRole("status", { name: "Logged" });
      expect(notices()).toEqual([latestSecond]);
    } else {
      await user.click(within(dialog()).getByRole("button", { name: "Close" }));
      expect.soft(notices()).toHaveLength(2);
    }
    await waitFor(() => {
      for (const notice of notices())
        expect(notice).toHaveAccessibleDescription(closedMessage);
    });
  },
);

it("changes the lost save notice on close without a flushSync warning", async () => {
  const { Reads } = observeReads();
  server.use(http.post(logPath, () => HttpResponse.error()));
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  await user.click(saveButton());
  const notice = await failedSave();
  const errors = vi.spyOn(console, "error");
  try {
    await user.click(within(dialog()).getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(notice).toHaveAccessibleDescription(closedMessage),
    );
    expect(errors.mock.calls.flat().map(String)).not.toEqual(
      expect.arrayContaining([expect.stringContaining("flushSync")]),
    );
  } finally {
    errors.mockRestore();
  }
});

it("reads the marks on close without bringing back a notice that has gone", async () => {
  const { Reads, write, recordReads } = observeReads();
  server.use(
    http.post(logPath, () => {
      write();
      return HttpResponse.error();
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  await user.click(saveButton());
  await failedSave();
  act(() => toaster.remove());
  await waitFor(() =>
    expect(
      screen.queryByRole("status", { name: "Couldn't confirm the save" }),
    ).not.toBeInTheDocument(),
  );
  await user.click(within(dialog()).getByRole("button", { name: "Close" }));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Saved viewings" }),
    ).toHaveTextContent("1"),
  );
  expect(
    screen.queryByRole("status", { name: "Couldn't confirm the save" }),
  ).not.toBeInTheDocument();
  expect(recordReads()).toBe(0);
});

it("retires an in-flight marks read when the user changes", async () => {
  const response = gate();
  const { counts, Reads, changeOwner, recordReads, write } = observeReads({
    marks: { user_liked: true },
    async readLog(log) {
      if (log.entries.length) await response.wait;
      return HttpResponse.json(log);
    },
  });
  server.use(
    http.post(logPath, () => {
      write();
      return HttpResponse.error();
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
      <Reads />
    </EntryDialogHost>,
  );
  await openLog(user);
  await user.click(saveButton());
  await failedSave();
  const beforeClose = { ...counts };
  await user.click(within(dialog()).getByRole("button", { name: "Close" }));
  try {
    await waitFor(() => expect(counts.log).toBe(beforeClose.log + 1));
    await act(async () => changeOwner());
  } finally {
    response.release();
  }
  expect(counts).toEqual({ ...beforeClose, log: beforeClose.log + 1 });
  expect(recordReads()).toBe(0);
  expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  expect(
    screen.queryByRole("status", { name: "Couldn't confirm the save" }),
  ).not.toBeInTheDocument();
});

it.each(["edit", "delete"] as const)(
  "reports a lost %s response with the usual error",
  async (operation) => {
    const record = createMockUserMovieData({
      user_watched: true,
      has_entries: true,
      last_logged_on: entry.watched_on,
    });
    server.use(
      http.get(logPath, () => HttpResponse.json({ record, entries: [entry] })),
      http.put(`${logPath}/7`, () => HttpResponse.error()),
      http.post(logPath, () =>
        HttpResponse.json(mockEntryCreate({ entry, record }, record), {
          status: 201,
        }),
      ),
      http.delete(`${logPath}/7`, () => HttpResponse.error()),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener edit={operation === "edit"} />
      </EntryDialogHost>,
    );
    if (operation === "edit") {
      await user.click(screen.getByRole("button", { name: "Open entry" }));
      const review = screen.getByRole("textbox", { name: "Review" });
      await waitFor(() => expect(review).toBeEnabled());
      await user.type(review, " changed");
      await user.click(saveButton());
    } else {
      await openLog(user);
      await user.click(saveButton());
      await user.click(
        within(await screen.findByRole("status", { name: "Logged" })).getByRole(
          "button",
          { name: "Undo" },
        ),
      );
    }
    expect(
      await screen.findByRole("status", { name: "Failed to save entry" }),
    ).toHaveAccessibleDescription("Please try again.");
  },
);
