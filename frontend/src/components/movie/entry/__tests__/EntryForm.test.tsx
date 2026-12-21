import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { movieEntriesQuery } from "@/lib/queries";
import { beginUserChange } from "@/lib/session";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import type { EntryDialogOptions } from "@/contexts/EntryDialogContext";
import type {
  EntryWriteResponse,
  MovieEntries,
} from "@/services/userMovieDataService";
import { clearBrowserAuth, token } from "@tests/helpers/auth";
import {
  mockMovieSave,
  mockEntryCreate,
  mockEntryEdit,
  createMockMovieSuggestion,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { EntryForm, type EntrySavedResult } from "../EntryForm";

const film = { tmdbId: 1, title: "First film", year: "2024", posterPath: null };
const entry = {
  id: 7,
  tmdb_id: 1,
  watched_on: "2026-11-01",
  rating: 7,
  review: "An earlier review",
  rewatch: false,
};
const record = createMockUserMovieData({
  user_watched: true,
  user_rating: 7,
  user_liked: true,
  has_entries: true,
  last_logged_on: entry.watched_on,
});
function Probe(options: Partial<EntryDialogOptions>) {
  const [saved, setSaved] = useState<EntrySavedResult[]>([]);
  const [cancelled, setCancelled] = useState(false);
  const [dirty, setDirty] = useState(false);
  return (
    <>
      <EntryForm
        film={film}
        dateOn
        filmChangeable={false}
        {...options}
        onSaved={(value) => setSaved((previous) => [...previous, value])}
        onCancel={() => setCancelled(true)}
        onReviewDirtyChange={setDirty}
      />
      <output aria-label="Saved">{JSON.stringify(saved)}</output>
      <output aria-label="Cancelled">{String(cancelled)}</output>
      <output aria-label="Dirty review">{String(dirty)}</output>
      <Toaster />
    </>
  );
}
function log(data: MovieEntries = { record, entries: [entry] }) {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json(data),
    ),
  );
}
const savedResults = (): EntrySavedResult[] =>
  JSON.parse(screen.getByRole("status", { name: "Saved" }).textContent ?? "[]");
const saveButton = () => screen.getByRole("button", { name: "Save" });
const dateInput = () => screen.getByLabelText("Date watched");
beforeEach(() => {
  clearBrowserAuth();
  act(() => toaster.remove());
  document.cookie = "csrftoken=form-test; path=/";
  vi.stubEnv("TZ", "America/Chicago");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-15T02:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("prefills a new entry from its log and uses today's local calendar date", async () => {
  log();
  render(<Probe />);
  await waitFor(() => expect(saveButton()).toBeEnabled());
  expect(screen.getByText("First film")).toBeVisible();
  expect(screen.getByText("2024")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Change" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("switch", { name: "Watched on" })).toBeChecked();
  expect(dateInput()).toHaveValue("2026-11-14");
  expect(dateInput()).toHaveAttribute("max", "2026-11-14");
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Rewatch" })).toBeChecked(),
  );
  expect(screen.getByRole("checkbox", { name: "Liked" })).toBeChecked();
  expect(
    within(screen.getByRole("radiogroup", { name: "Rating" })).getByRole(
      "radio",
      { checked: true },
    ),
  ).toHaveAccessibleName(/3.5/);
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue("");
});

it("cannot submit a private draft under a new owner before the form unmounts", async () => {
  log();
  const requests: unknown[] = [];
  server.use(
    http.put(
      `${apiBaseUrl}/user-movie-data/1/entries/7`,
      async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(mockEntryEdit({ entry, record }, record));
      },
    ),
  );
  function RetiringForm() {
    const client = useQueryClient();
    return (
      <div onSubmitCapture={() => beginUserChange(client)}>
        <Probe entry={entry} />
      </div>
    );
  }
  const user = userEvent.setup();
  render(<RetiringForm />);
  const review = screen.getByRole("textbox", { name: "Review" });
  await waitFor(() => expect(review).toBeEnabled());
  await user.type(review, " with private changes");
  await user.click(saveButton());
  await waitFor(() => expect(saveButton()).toBeEnabled());
  expect(requests).toEqual([]);
  expect(savedResults()).toEqual([]);
});

it.each(["dated", "review", "save", "edit"] as const)(
  "sends the %s save path and reports its returned record once",
  async (kind) => {
    log();
    const received: unknown[] = [];
    const returned = createMockUserMovieData({
      user_watched: true,
      user_rating: kind === "save" ? null : 7,
      user_liked: true,
      has_entries: true,
      last_logged_on: "2026-11-14",
    });
    const response = {
      entry: { ...entry, id: 8 },
      record: returned,
    } satisfies EntryWriteResponse;
    const savedRecord = mockMovieSave(returned, record);
    const created = mockEntryCreate(response, { ...record, user_rating: 9 });
    const edited = mockEntryEdit(response, { ...record, user_rating: 8 });
    const handler = async ({ request }: { request: Request }) => {
      received.push(await request.json());
      if (kind === "save") return HttpResponse.json(savedRecord);
      if (kind === "edit") return HttpResponse.json(edited);
      return HttpResponse.json(created, {
        status: 201,
      });
    };
    server.use(
      http.post(`${apiBaseUrl}/user-movie-data/1/entries`, handler),
      http.put(`${apiBaseUrl}/user-movie-data/1/entries/7`, handler),
      http.patch(`${apiBaseUrl}/user-movie-data/1`, handler),
    );
    const user = userEvent.setup();
    render(
      <Probe
        dateOn={kind === "dated"}
        entry={kind === "edit" ? entry : undefined}
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
    );
    if (kind === "review" || kind === "edit") {
      await user.clear(screen.getByRole("textbox", { name: "Review" }));
      await user.type(
        screen.getByRole("textbox", { name: "Review" }),
        "A new review",
      );
    }
    if (kind === "save")
      await user.click(screen.getByRole("button", { name: "Clear" }));
    await user.click(saveButton());
    await waitFor(() => expect(savedResults()).toHaveLength(1));
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(received).toEqual([
      kind === "save"
        ? {
            user_rating: null,
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }
        : {
            watched_on:
              kind === "review"
                ? null
                : kind === "edit"
                  ? entry.watched_on
                  : "2026-11-14",
            rating: 7,
            review: kind === "dated" ? null : "A new review",
            ...(kind === "review" ? {} : { rewatch: kind === "dated" }),
            time_zone: zone,
            ...(kind === "edit" ? {} : { draft_id: expect.any(String) }),
          },
    ]);
    expect(savedResults()[0]).toEqual({
      kind: kind === "dated" || kind === "review" ? "create" : kind,
      dateOn: kind === "dated" || kind === "edit",
      before:
        kind === "edit"
          ? edited.before
          : kind === "save"
            ? savedRecord.before
            : created.before,
      record: kind === "save" ? savedRecord : returned,
      ...(kind === "dated" || kind === "review" ? { entryId: 8 } : {}),
      sent: {
        ...(kind === "save" ? { user_rating: null } : {}),
        ...(kind === "dated" || kind === "edit" ? { user_watched: true } : {}),
      },
    });
    expect(screen.queryByText("Rating cleared")).not.toBeInTheDocument();
  },
);

it("Liked alone uses a record save and reports the server's previous state", async () => {
  const shown = createMockUserMovieData();
  log({ record: shown, entries: [] });
  const returned = { ...shown, user_liked: true, user_watched: true };
  const saved = mockMovieSave(returned, { ...shown, user_on_watchlist: true });
  let received: unknown;
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
      received = await request.json();
      return HttpResponse.json(saved);
    }),
  );
  const user = userEvent.setup();
  render(<Probe dateOn={false} />);
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Liked" })).toBeEnabled(),
  );
  expect(saveButton()).toBeDisabled();
  await user.click(screen.getByRole("checkbox", { name: "Liked" }));
  await user.click(saveButton());
  await waitFor(() => expect(savedResults()[0]?.record).toEqual(saved));
  expect(savedResults()[0]).toHaveProperty("before", saved.before);
  expect(received).toEqual({
    user_liked: true,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
});

it.each(["dated", "edit"] as const)(
  "sends Like with a %s save only when the visitor changed it",
  async (kind) => {
    log();
    const received: unknown[] = [];
    const returned = { ...record, user_liked: false };
    server.use(
      http.post(
        `${apiBaseUrl}/user-movie-data/1/entries`,
        async ({ request }) => {
          received.push(await request.json());
          return HttpResponse.json(
            mockEntryCreate(
              { entry: { ...entry, id: 8 }, record: returned },
              record,
            ),
            { status: 201 },
          );
        },
      ),
      http.put(
        `${apiBaseUrl}/user-movie-data/1/entries/7`,
        async ({ request }) => {
          received.push(await request.json());
          return HttpResponse.json(
            mockEntryEdit({ entry, record: returned }, record),
          );
        },
      ),
    );
    const user = userEvent.setup();
    render(<Probe entry={kind === "edit" ? entry : undefined} />);
    const liked = screen.getByRole("checkbox", { name: "Liked" });
    await waitFor(() => expect(liked).toBeChecked());
    await user.click(liked);
    await user.click(saveButton());
    await waitFor(() => expect(savedResults()).toHaveLength(1));
    expect(received).toEqual([expect.objectContaining({ liked: false })]);
    expect(savedResults()[0]?.sent).toEqual({
      user_liked: false,
      user_watched: true,
    });
  },
);

it.each(["dated", "edit", "save"] as const)(
  "keeps sending Like after a lost save (%s), even set back to how it opened",
  async (kind) => {
    log();
    const received: unknown[] = [];
    const capture = async ({ request }: { request: Request }) => {
      received.push(await request.json());
      return HttpResponse.error();
    };
    server.use(
      http.post(`${apiBaseUrl}/user-movie-data/1/entries`, capture),
      http.put(`${apiBaseUrl}/user-movie-data/1/entries/7`, capture),
      http.patch(`${apiBaseUrl}/user-movie-data/1`, capture),
    );
    const user = userEvent.setup();
    render(
      <Probe
        entry={kind === "edit" ? entry : undefined}
        dateOn={kind !== "save"}
      />,
    );
    const liked = screen.getByRole("checkbox", { name: "Liked" });
    await waitFor(() => expect(liked).toBeChecked());
    if (kind === "save") {
      await user.tab();
      await user.tab();
      await user.keyboard("{ArrowLeft>7/}");
    }
    if (kind === "edit")
      await user.type(screen.getByRole("textbox", { name: "Review" }), "!");
    await user.click(liked);
    await user.click(saveButton());
    await waitFor(() => expect(received).toHaveLength(1));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await user.click(liked);
    await user.click(saveButton());
    await waitFor(() => expect(received).toHaveLength(2));
    const like = kind === "save" ? "user_liked" : "liked";
    expect(received[0]).toHaveProperty(like, false);
    expect(received[1]).toHaveProperty(like, true);
  },
);

it.each(["edit", "save"] as const)(
  "lets the visitor set back their only change when a save got no answer (%s)",
  async (kind) => {
    log();
    const received: unknown[] = [];
    const answer = async (request: Request, saved: () => Response) => {
      received.push(await request.json());
      return received.length === 1 ? HttpResponse.error() : saved();
    };
    server.use(
      http.put(`${apiBaseUrl}/user-movie-data/1/entries/7`, ({ request }) =>
        answer(request, () =>
          HttpResponse.json(mockEntryEdit({ entry, record }, record)),
        ),
      ),
      http.patch(`${apiBaseUrl}/user-movie-data/1`, ({ request }) =>
        answer(request, () => HttpResponse.json(mockMovieSave(record, record))),
      ),
    );
    const user = userEvent.setup();
    render(
      <Probe
        entry={kind === "edit" ? entry : undefined}
        dateOn={kind === "edit"}
      />,
    );
    const liked = screen.getByRole("checkbox", { name: "Liked" });
    await waitFor(() => expect(liked).toBeChecked());
    await user.click(liked);
    await user.click(saveButton());
    await waitFor(() => expect(received).toHaveLength(1));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await user.click(liked);
    expect(saveButton()).toBeEnabled();
    await user.click(saveButton());
    await waitFor(() => expect(received).toHaveLength(2));
    const like = kind === "save" ? "user_liked" : "liked";
    expect(received[0]).toHaveProperty(like, false);
    expect(received[1]).toHaveProperty(like, true);
  },
);

it.each([
  ["a correction that also got no answer", "edit"],
  ["a correction that also got no answer", "save"],
  ["a gateway error", "edit"],
  ["a gateway error", "save"],
] as const)("keeps Like sendable after %s (%s)", async (failure, kind) => {
  log();
  const received: unknown[] = [];
  const lost = failure === "a gateway error" ? 1 : 2;
  const answer = async (request: Request, saved: () => Response) => {
    received.push(await request.json());
    if (received.length > lost) return saved();
    return failure === "a gateway error"
      ? HttpResponse.json({ detail: "Bad gateway" }, { status: 502 })
      : HttpResponse.error();
  };
  server.use(
    http.put(`${apiBaseUrl}/user-movie-data/1/entries/7`, ({ request }) =>
      answer(request, () =>
        HttpResponse.json(mockEntryEdit({ entry, record }, record)),
      ),
    ),
    http.patch(`${apiBaseUrl}/user-movie-data/1`, ({ request }) =>
      answer(request, () => HttpResponse.json(mockMovieSave(record, record))),
    ),
  );
  const user = userEvent.setup();
  render(
    <Probe
      entry={kind === "edit" ? entry : undefined}
      dateOn={kind === "edit"}
    />,
  );
  const liked = screen.getByRole("checkbox", { name: "Liked" });
  await waitFor(() => expect(liked).toBeChecked());
  await user.click(liked);
  for (let attempt = 1; attempt <= lost; attempt++) {
    if (attempt > 1) await user.click(liked);
    await user.click(saveButton());
    await waitFor(() => expect(received).toHaveLength(attempt));
    await waitFor(() => expect(saveButton()).toBeEnabled());
  }
  if (lost === 1) await user.click(liked);
  expect(liked).toBeChecked();
  expect(saveButton()).toBeEnabled();
  await user.click(saveButton());
  await waitFor(() => expect(received).toHaveLength(lost + 1));
  const like = kind === "save" ? "user_liked" : "liked";
  expect(received.at(-1)).toHaveProperty(like, true);
});

it.each(["before the save is sent", "after the save's 401"] as const)(
  "doesn't count a failed sign-in renewal as a save that may have landed (%s)",
  async (when) => {
    log();
    const renewed = token(Math.floor(Date.now() / 1000) + 900);
    let renewals = 0;
    const received: unknown[] = [];
    server.use(
      http.post(`${apiBaseUrl}/auth/refresh`, () => {
        renewals++;
        return renewals === 1
          ? HttpResponse.json({ detail: "Unavailable" }, { status: 503 })
          : HttpResponse.json({ access_token: renewed });
      }),
      http.put(
        `${apiBaseUrl}/user-movie-data/1/entries/7`,
        async ({ request }) => {
          received.push(await request.json());
          return request.headers.get("authorization") === `Bearer ${renewed}`
            ? HttpResponse.json(mockEntryEdit({ entry, record }, record))
            : HttpResponse.json({ detail: "Unauthorized" }, { status: 401 });
        },
      ),
    );
    const user = userEvent.setup();
    render(<Probe entry={entry} dateOn />);
    const liked = screen.getByRole("checkbox", { name: "Liked" });
    await waitFor(() => expect(liked).toBeChecked());
    setAuthTokens(when === "before the save is sent" ? token(1) : token());
    await user.click(liked);
    await user.click(saveButton());
    await waitFor(() => expect(renewals).toBe(1));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(received).toHaveLength(when === "before the save is sent" ? 0 : 1);
    await user.click(liked);
    expect(saveButton()).toBeDisabled();
  },
);

it("leaves the rating out of a marks-only save after a refused review carried one", async () => {
  log();
  const received: unknown[] = [];
  server.use(
    http.post(
      `${apiBaseUrl}/user-movie-data/1/entries`,
      async ({ request }) => {
        received.push(await request.json());
        return HttpResponse.json(
          { detail: "Too many requests" },
          { status: 429 },
        );
      },
    ),
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(
        mockMovieSave({ ...record, user_liked: false }, record),
      );
    }),
  );
  const user = userEvent.setup();
  render(<Probe dateOn={false} />);
  const liked = screen.getByRole("checkbox", { name: "Liked" });
  await waitFor(() => expect(liked).toBeChecked());
  await user.tab();
  await user.tab();
  await user.keyboard("{ArrowRight}");
  const review = screen.getByRole("textbox", { name: "Review" });
  await user.type(review, "Trying a review");
  await user.click(saveButton());
  await waitFor(() => expect(received).toHaveLength(1));
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await user.clear(review);
  await user.tab({ shift: true });
  await user.tab({ shift: true });
  await user.keyboard("{ArrowLeft}");
  expect(screen.getByRole("radio", { checked: true })).toHaveAccessibleName(
    /3.5/,
  );
  await user.click(liked);
  await user.click(saveButton());
  await waitFor(() => expect(received).toHaveLength(2));
  expect(received[0]).toHaveProperty("rating", 8);
  expect(received[1]).toEqual({
    user_liked: false,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
});

it("keeps Save off when only the film's marks change under an open form", async () => {
  log();
  let received: unknown;
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
      received = await request.json();
      return HttpResponse.json(
        mockMovieSave({ ...record, user_liked: false, user_rating: 9 }, record),
      );
    }),
  );
  function ElsewhereSave() {
    const { state, save } = useUserMovieState(1, record);
    return (
      <>
        <button onClick={() => save({ user_rating: 9, user_liked: false })}>
          Change film
        </button>
        <output aria-label="Film liked">{String(state.user_liked)}</output>
        <Probe dateOn={false} />
      </>
    );
  }
  const user = userEvent.setup();
  render(<ElsewhereSave />);
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Liked" })).toBeChecked(),
  );
  expect(saveButton()).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Change film" }));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Film liked" }),
    ).toHaveTextContent("false"),
  );
  expect(received).toEqual({
    user_rating: 9,
    user_liked: false,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  expect(screen.getByRole("checkbox", { name: "Liked" })).toBeChecked();
  expect(saveButton()).toBeDisabled();
});

it("validates dates, treats whitespace as empty and keeps an edited entry's date or review", async () => {
  log();
  const user = userEvent.setup();
  render(<Probe entry={entry} />);
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
  );
  expect(saveButton()).toBeDisabled();
  await user.clear(screen.getByRole("textbox", { name: "Review" }));
  await user.click(screen.getByRole("switch", { name: "Watched on" }));
  expect(screen.getByText("An entry needs a date or a review.")).toBeVisible();
  expect(saveButton()).toBeDisabled();
  await user.type(screen.getByRole("textbox", { name: "Review" }), "   ");
  expect(saveButton()).toBeDisabled();
  await user.type(screen.getByRole("textbox", { name: "Review" }), "A review");
  expect(saveButton()).toBeEnabled();
  await user.click(screen.getByRole("switch", { name: "Watched on" }));
  await user.clear(dateInput());
  expect(
    screen.getByText(
      "Enter a date no later than today, or turn off Watched on.",
    ),
  ).toBeVisible();
  expect(saveButton()).toBeDisabled();
  await user.type(dateInput(), "2026-11-15");
  expect(saveButton()).toBeDisabled();
  await user.clear(dateInput());
  await user.type(dateInput(), "2026-11-14");
  expect(saveButton()).toBeEnabled();
});

it("prefills an undated edit with the switch off and preserves its rewatch choice", async () => {
  const undated = { ...entry, watched_on: null, rating: null, rewatch: false };
  log({ record, entries: [undated] });
  render(<Probe entry={undated} />);
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
  );
  expect(screen.getByRole("switch", { name: "Watched on" })).not.toBeChecked();
  expect(
    screen.queryByRole("checkbox", { name: "Rewatch" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
    entry.review,
  );
  expect(
    within(screen.getByRole("radiogroup", { name: "Rating" })).queryByRole(
      "radio",
      { checked: true },
    ),
  ).not.toBeInTheDocument();
});

it("follows the date for a new entry's rewatch default until the visitor chooses", async () => {
  log({ record, entries: [{ ...entry, watched_on: "2026-11-14" }] });
  const user = userEvent.setup();
  render(<Probe />);
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Rewatch" })).toBeChecked(),
  );
  await user.clear(dateInput());
  await user.type(dateInput(), "2026-11-13");
  expect(screen.getByRole("checkbox", { name: "Rewatch" })).not.toBeChecked();
  await user.clear(dateInput());
  await user.type(dateInput(), "2026-11-14");
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Rewatch" })).toBeChecked(),
  );
  await user.click(screen.getByRole("checkbox", { name: "Rewatch" }));
  await user.clear(dateInput());
  await user.type(dateInput(), "2026-11-14");
  expect(screen.getByRole("checkbox", { name: "Rewatch" })).not.toBeChecked();
});

it("keeps fields inert while loading and allows retry after a read failure", async () => {
  const held = gate();
  let reads = 0;
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, async () => {
      reads++;
      if (reads === 1) {
        await held.wait;
        return HttpResponse.json({ detail: "Unavailable" }, { status: 429 });
      }
      return HttpResponse.json({ record, entries: [entry] });
    }),
  );
  const user = userEvent.setup();
  const view = render(<Probe />);
  try {
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Review" })).toBeDisabled();
    held.release();
    expect(
      await screen.findByText("Couldn't load this film's log."),
    ).toBeVisible();
    expect(saveButton()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(saveButton()).toBeEnabled());
  } finally {
    held.release();
    view.unmount();
  }
});

it("retains typed fields after a write failure and Cancel never writes", async () => {
  log();
  let writes = 0;
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
      writes++;
      return HttpResponse.json({ detail: "Refused" }, { status: 429 });
    }),
  );
  const user = userEvent.setup();
  render(<Probe />);
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await user.type(
    screen.getByRole("textbox", { name: "Review" }),
    "Keep these words",
  );
  expect(
    screen.getByRole("status", { name: "Dirty review" }),
  ).toHaveTextContent("true");
  await user.click(saveButton());
  await waitFor(() =>
    expect(screen.getByText("Failed to save entry")).toBeVisible(),
  );
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
    "Keep these words",
  );
  expect(savedResults()).toEqual([]);
  await user.clear(screen.getByRole("textbox", { name: "Review" }));
  expect(
    screen.getByRole("status", { name: "Dirty review" }),
  ).toHaveTextContent("false");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getByRole("status", { name: "Cancelled" })).toHaveTextContent(
    "true",
  );
  expect(writes).toBe(1);
});

it("changing films keeps date and review and resets rating, Liked and Rewatch", async () => {
  log();
  const other = createMockUserMovieData({ tmdb_id: 2 });
  server.use(
    http.get(`${apiBaseUrl}/movies/suggestions`, () =>
      HttpResponse.json([
        createMockMovieSuggestion({ tmdb_id: 2, title: "Second film" }),
      ]),
    ),
    http.get(`${apiBaseUrl}/user-movie-data/2/entries`, () =>
      HttpResponse.json({ record: other, entries: [] }),
    ),
  );
  const user = userEvent.setup();
  render(<Probe filmChangeable />);
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await user.type(
    screen.getByRole("textbox", { name: "Review" }),
    "Keep my review",
  );
  await user.clear(dateInput());
  await user.type(dateInput(), "2026-11-12");
  await user.click(screen.getByRole("button", { name: "Change" }));
  await user.type(screen.getByRole("combobox", { name: "Film" }), "second");
  await user.click(
    await screen.findByRole("option", { name: "Second film 2024" }),
  );
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Liked" })).toBeEnabled(),
  );
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Liked" })).not.toBeChecked(),
  );
  expect(screen.getByRole("checkbox", { name: "Rewatch" })).not.toBeChecked();
  expect(dateInput()).toHaveValue("2026-11-12");
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
    "Keep my review",
  );
  expect(
    within(screen.getByRole("radiogroup", { name: "Rating" })).queryByRole(
      "radio",
      { checked: true },
    ),
  ).not.toBeInTheDocument();
});

it("an empty lost draft blocks a marks-only save only for its own film", async () => {
  log({ record: createMockUserMovieData(), entries: [] });
  const second = createMockUserMovieData({ tmdb_id: 2 });
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.error(),
    ),
    http.get(`${apiBaseUrl}/movies/suggestions`, () =>
      HttpResponse.json([
        createMockMovieSuggestion({ tmdb_id: 2, title: "Second film" }),
      ]),
    ),
    http.get(`${apiBaseUrl}/user-movie-data/2/entries`, () =>
      HttpResponse.json({ record: second, entries: [] }),
    ),
    http.patch(`${apiBaseUrl}/user-movie-data/2`, () =>
      HttpResponse.json(mockMovieSave({ ...second, user_liked: true }, second)),
    ),
  );
  const user = userEvent.setup();
  render(<Probe filmChangeable />);
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await user.click(saveButton());
  await screen.findByRole("status", { name: "Couldn't confirm the save" });
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await user.click(screen.getByRole("switch", { name: "Watched on" }));
  await user.click(screen.getByRole("checkbox", { name: "Liked" }));
  expect.soft(saveButton()).toBeDisabled();

  await user.click(screen.getByRole("button", { name: "Change" }));
  await user.type(screen.getByRole("combobox", { name: "Film" }), "second");
  await user.click(
    await screen.findByRole("option", { name: "Second film 2024" }),
  );
  const liked = screen.getByRole("checkbox", { name: "Liked" });
  await waitFor(() => expect(liked).toBeEnabled());
  await waitFor(() => expect(liked).not.toBeChecked());
  expect(screen.getByRole("switch", { name: "Watched on" })).not.toBeChecked();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await user.click(liked);
  await user.click(saveButton());
  await waitFor(() =>
    expect(savedResults()).toMatchObject([
      { kind: "save", record: { tmdb_id: 2, user_liked: true } },
    ]),
  );
});

it("counts a long review and stops text at ten thousand characters", async () => {
  log();
  const user = userEvent.setup();
  render(<Probe />);
  const review = screen.getByRole("textbox", { name: "Review" });
  await waitFor(() => expect(review).toBeEnabled());
  await user.click(review);
  await user.paste("x".repeat(9001));
  expect(screen.getByText("9001 / 10000")).toBeVisible();
  await user.paste("x".repeat(2000));
  expect(review).toHaveValue("x".repeat(10000));
  expect(screen.getByText("10000 / 10000")).toBeVisible();
});

it("zero stars reached by keyboard clears the rating", async () => {
  log();
  let received: unknown;
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
      received = await request.json();
      return HttpResponse.json(
        mockMovieSave({ ...record, user_rating: null }, record),
      );
    }),
  );
  const user = userEvent.setup();
  render(<Probe dateOn={false} />);
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Liked" })).toBeChecked(),
  );
  await user.tab();
  await user.tab();
  await user.keyboard("{ArrowLeft>7/}");
  expect(
    screen.queryByRole("button", { name: "Clear" }),
  ).not.toBeInTheDocument();
  await user.click(saveButton());
  await waitFor(() => expect(savedResults()).toHaveLength(1));
  expect(received).toEqual({
    user_rating: null,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
});

it("shows progress and makes fields inert until the save answers", async () => {
  log();
  const held = gate();
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, async () => {
      await held.wait;
      return HttpResponse.json(mockEntryCreate({ entry, record }, record), {
        status: 201,
      });
    }),
  );
  const user = userEvent.setup();
  const view = render(<Probe />);
  try {
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await user.click(saveButton());
    expect(
      await screen.findByRole("button", { name: "Saving…" }),
    ).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Review" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Liked" })).toBeDisabled();
    expect(savedResults()).toEqual([]);
    held.release();
    await waitFor(() => expect(savedResults()).toHaveLength(1));
  } finally {
    held.release();
    view.unmount();
  }
});

it("prefills rating and Liked from saves newer than the log response", async () => {
  log();
  const newer = { ...record, user_rating: 9, user_liked: false };
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
      HttpResponse.json(mockMovieSave(newer, record)),
    ),
  );
  function RecentSave() {
    const { state, save } = useUserMovieState(1, record);
    const [show, setShow] = useState(false);
    return (
      <>
        <button onClick={() => save({ user_rating: 9, user_liked: false })}>
          Change film
        </button>
        <button onClick={() => setShow(true)}>Start entry</button>
        <output aria-label="Film rating">{state.user_rating}</output>
        {show && <Probe />}
      </>
    );
  }
  const user = userEvent.setup();
  render(<RecentSave />);
  await user.click(screen.getByRole("button", { name: "Change film" }));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Film rating" }),
    ).toHaveTextContent("9"),
  );
  await user.click(screen.getByRole("button", { name: "Start entry" }));
  await waitFor(() =>
    expect(
      within(screen.getByRole("radiogroup", { name: "Rating" })).getByRole(
        "radio",
        { checked: true },
      ),
    ).toHaveAccessibleName(/4.5/),
  );
  expect(screen.getByRole("checkbox", { name: "Liked" })).not.toBeChecked();
});

it("keeps a review typed the moment the film's log arrives", async () => {
  log();
  const user = userEvent.setup();
  let pasted: Promise<void> | undefined;
  // effects run in tree order, so this types after the form takes the film's marks and before it renders again
  function TypeOnArrival() {
    const { data } = useQuery(movieEntriesQuery(film.tmdbId));
    useEffect(() => {
      const review = screen.queryByRole("textbox", { name: "Review" });
      if (!data || !review || review.hasAttribute("disabled")) return;
      review.focus();
      // eslint-disable-next-line testing-library/await-async-events -- an effect can't await; the test awaits the paste below
      pasted = user.paste("Typed at once");
    }, [data]);
    return null;
  }
  render(
    <>
      <Probe dateOn={false} />
      <TypeOnArrival />
    </>,
  );
  await waitFor(() => expect(pasted).toBeDefined());
  await pasted;
  expect(screen.getByRole("checkbox", { name: "Liked" })).toBeChecked();
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
    "Typed at once",
  );
  expect(
    screen.getByRole("status", { name: "Dirty review" }),
  ).toHaveTextContent("true");
});

it("treats a whitespace-only review as unchanged when editing an entry without a review", async () => {
  const noReview = { ...entry, review: null };
  log({ record, entries: [noReview] });
  const user = userEvent.setup();
  render(<Probe entry={noReview} />);
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Liked" })).toBeChecked(),
  );
  await user.type(screen.getByRole("textbox", { name: "Review" }), "   ");
  expect(saveButton()).toBeDisabled();
});

it.each([false, true])(
  "defaults Rewatch from the first attempt's log after a reread (film changed: %s)",
  async (changeFilm) => {
    const initialDate = "2026-11-13";
    const older = { ...entry, watched_on: "2026-11-14" };
    const viewing = { ...entry, id: 8, watched_on: initialDate };
    let entries = [older];
    server.use(
      http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
        HttpResponse.json({ record, entries }),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/2/entries`, () =>
        HttpResponse.json({
          record: createMockUserMovieData({ tmdb_id: 2 }),
          entries: [],
        }),
      ),
      http.get(`${apiBaseUrl}/movies/suggestions`, () =>
        HttpResponse.json([
          createMockMovieSuggestion({ tmdb_id: 1, title: "First film" }),
          createMockMovieSuggestion({ tmdb_id: 2, title: "Second film" }),
        ]),
      ),
      http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
        entries = [older, viewing];
        return HttpResponse.error();
      }),
    );
    function Read() {
      const log = useQuery(movieEntriesQuery(1));
      return (
        <>
          <button onClick={() => void log.refetch()}>Read log again</button>
          <output aria-label="Viewing count">{log.data?.entries.length}</output>
        </>
      );
    }
    const user = userEvent.setup();
    render(
      <>
        <Probe filmChangeable />
        <Read />
      </>,
    );
    await waitFor(() => expect(saveButton()).toBeEnabled());
    const rewatch = () => screen.getByRole("checkbox", { name: "Rewatch" });
    const chooseDate = async (date: string) => {
      await user.clear(dateInput());
      await user.type(dateInput(), date);
    };
    await chooseDate(initialDate);
    expect(rewatch()).not.toBeChecked();
    await user.click(saveButton());
    await screen.findByRole("status", {
      name: /^(Couldn't confirm the save|Failed to save entry)$/,
    });
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Read log again" }));
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Viewing count" }),
      ).toHaveTextContent("2"),
    );
    if (changeFilm) {
      for (const title of ["Second film", "First film"]) {
        await user.click(screen.getByRole("button", { name: "Change" }));
        await user.type(screen.getByRole("combobox", { name: "Film" }), title);
        await user.click(
          await screen.findByRole("option", { name: `${title} 2024` }),
        );
        await waitFor(() => expect(saveButton()).toBeEnabled());
      }
    }
    await chooseDate("2026-11-14");
    expect(rewatch()).toBeChecked();
    await chooseDate(initialDate);
    expect(rewatch()).not.toBeChecked();
    await chooseDate("2026-11-14");
    await user.click(rewatch());
    await chooseDate(initialDate);
    await chooseDate("2026-11-14");
    expect(rewatch()).not.toBeChecked();
  },
);
