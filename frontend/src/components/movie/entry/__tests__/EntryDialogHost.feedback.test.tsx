import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { toaster } from "@/components/core/chakra/toaster";
import { clearBrowserAuth } from "@tests/helpers/auth";
import {
  mockEntryCreate,
  mockMovieSave,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import userEvent from "@testing-library/user-event";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import type { MovieEntries } from "@/services/userMovieDataService";
import { entry, freshEntry, Opener } from "./entryDialogFixtures";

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
  expect(screen.getByRole("dialog", { name: "Review or log" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
    "Keep my review",
  );
});
