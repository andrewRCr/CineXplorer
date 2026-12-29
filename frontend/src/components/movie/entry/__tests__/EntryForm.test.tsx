import { expectWaitingPicture } from "@tests/helpers/picture";
import { styleSystem } from "@tests/helpers/theme-styles";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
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
import { holdToastClock } from "@tests/helpers/toastClock";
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
        onSavingChange={() => {}}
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
    http.patch(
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
      http.patch(`${apiBaseUrl}/user-movie-data/1/entries/7`, handler),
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
        : kind === "edit"
          ? {
              review: "A new review",
              review_was: entry.review,
              time_zone: zone,
            }
          : {
              watched_on: kind === "review" ? null : "2026-11-14",
              rating: 7,
              review: kind === "dated" ? null : "A new review",
              ...(kind === "review" ? {} : { rewatch: true }),
              time_zone: zone,
              draft_id: expect.any(String),
            },
    ]);
    expect(savedResults()[0]).toEqual({
      kind: kind === "dated" || kind === "review" ? "create" : kind,
      title: film.title,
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
    expect(screen.queryByText("Rating cleared.")).not.toBeInTheDocument();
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
      http.patch(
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
      http.patch(`${apiBaseUrl}/user-movie-data/1/entries/7`, capture),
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
      http.patch(`${apiBaseUrl}/user-movie-data/1/entries/7`, ({ request }) =>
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
    http.patch(`${apiBaseUrl}/user-movie-data/1/entries/7`, ({ request }) =>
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
      http.patch(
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

const time_zone = "America/Chicago";
const reviewBox = () => screen.getByRole("textbox", { name: "Review" });
type User = ReturnType<typeof userEvent.setup>;

/** answers each edit in turn: "lost" gets no answer, a status refuses it, and any later one is saved */
function answerEdits(...answers: ("lost" | number)[]) {
  const received: unknown[] = [];
  server.use(
    http.patch(
      `${apiBaseUrl}/user-movie-data/1/entries/7`,
      async ({ request }) => {
        received.push(await request.json());
        const answer = answers[received.length - 1];
        if (answer === "lost") return HttpResponse.error();
        if (answer)
          return HttpResponse.json({ detail: "Refused" }, { status: answer });
        return HttpResponse.json(mockEntryEdit({ entry, record }, record));
      },
    ),
  );
  return received;
}
/** the page's own read of the log, as the film page shows it behind the form */
function PageLog() {
  const { data, status } = useQuery(movieEntriesQuery(1));
  return (
    <>
      <output aria-label="Stored review">{data?.entries[0]?.review}</output>
      <output aria-label="Log read">{status}</output>
    </>
  );
}
/** serves the log with whatever review was stored last, and counts its reads */
function storedReview() {
  let review: string | null = entry.review;
  let reads = 0;
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
      reads++;
      return HttpResponse.json({ record, entries: [{ ...entry, review }] });
    }),
  );
  return {
    store: (text: string | null) => {
      review = text;
    },
    reads: () => reads,
  };
}
async function openEdit(opened = entry) {
  const user = userEvent.setup();
  render(
    <>
      <Probe entry={opened} />
      <PageLog />
    </>,
  );
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Liked" })).toBeChecked(),
  );
  return user;
}
async function saveTimes(user: User, received: unknown[], times: number) {
  await user.click(saveButton());
  await waitFor(() => expect(received).toHaveLength(times));
  // Save stays off for a second after a refused review
  await waitFor(() => expect(saveButton()).toBeEnabled(), { timeout: 2000 });
}
async function rewrite(user: User, review: string) {
  await user.clear(reviewBox());
  await user.type(reviewBox(), review);
}
async function setDate(user: User, date: string) {
  await user.clear(dateInput());
  await user.type(dateInput(), date);
}
const toggle = (user: User, role: string, name: string) =>
  user.click(screen.getByRole(role, { name }));
async function moveRating(user: User, key: "{ArrowLeft}" | "{ArrowRight}") {
  act(() => screen.getByRole("radio", { checked: true }).focus());
  await user.keyboard(key);
}
const pageShows = (label: string, text: string) =>
  waitFor(() =>
    expect(screen.getByRole("status", { name: label })).toHaveTextContent(text),
  );

it.each<{
  field: string;
  opened?: Partial<typeof entry>;
  change: (user: User) => Promise<void>;
  sent: object;
}>([
  {
    field: "date",
    change: (user) => setDate(user, "2026-11-10"),
    sent: { watched_on: "2026-11-10" },
  },
  {
    field: "date taken off a rewatch",
    opened: { rewatch: true },
    change: (user) => toggle(user, "switch", "Watched on"),
    sent: { watched_on: null },
  },
  {
    field: "rewatch",
    change: (user) => toggle(user, "checkbox", "Rewatch"),
    sent: { rewatch: true },
  },
  {
    field: "rating",
    change: (user) => toggle(user, "button", "Clear"),
    sent: { rating: null },
  },
  {
    field: "cleared review",
    change: (user) => user.clear(reviewBox()),
    sent: { review: null, review_was: entry.review },
  },
  {
    field: "Like",
    change: (user) => toggle(user, "checkbox", "Liked"),
    sent: { liked: false },
  },
])(
  "an edit sends only the field the visitor changed ($field)",
  async ({ opened, change, sent }) => {
    const shown = { ...entry, ...opened };
    log({ record, entries: [shown] });
    const received = answerEdits();
    const user = await openEdit(shown);
    expect(saveButton()).toBeDisabled();
    await change(user);
    await user.click(saveButton());
    await waitFor(() => expect(savedResults()).toHaveLength(1));
    expect(received).toEqual([{ ...sent, time_zone }]);
  },
);

it("a first review says that the entry had none", async () => {
  const noReview = { ...entry, review: null };
  log({ record, entries: [noReview] });
  const received = answerEdits();
  const user = userEvent.setup();
  render(<Probe entry={noReview} />);
  await waitFor(() => expect(reviewBox()).toBeEnabled());
  await user.type(reviewBox(), "At last");
  await user.click(saveButton());
  await waitFor(() => expect(received).toHaveLength(1));
  expect(received[0]).toEqual({
    review: "At last",
    review_was: null,
    time_zone,
  });
});

it("keeps sending every field a lost save sent, even set back to how it opened", async () => {
  log();
  const received = answerEdits("lost");
  const user = await openEdit();
  await setDate(user, "2026-11-10");
  await toggle(user, "checkbox", "Rewatch");
  await moveRating(user, "{ArrowRight}");
  await saveTimes(user, received, 1);
  await setDate(user, entry.watched_on);
  await toggle(user, "checkbox", "Rewatch");
  await moveRating(user, "{ArrowLeft}");
  await saveTimes(user, received, 2);
  expect(received).toEqual([
    { watched_on: "2026-11-10", rewatch: true, rating: 8, time_zone },
    { watched_on: entry.watched_on, rewatch: false, rating: 7, time_zone },
  ]);
});

it("sends Rewatch again when the date comes back after a lost save took it off", async () => {
  const rewatch = { ...entry, rewatch: true };
  log({ record, entries: [rewatch] });
  const received = answerEdits("lost");
  const user = await openEdit(rewatch);
  await toggle(user, "switch", "Watched on");
  await saveTimes(user, received, 1);
  await toggle(user, "switch", "Watched on");
  expect(screen.getByRole("checkbox", { name: "Rewatch" })).toBeChecked();
  await saveTimes(user, received, 2);
  expect(received).toEqual([
    { watched_on: null, time_zone },
    { watched_on: entry.watched_on, rewatch: true, time_zone },
  ]);
});

it.each([true, false])(
  "checks a review against the lost save's text only once the log shows it (landed: %s)",
  async (landed) => {
    const { store, reads } = storedReview();
    const received = answerEdits("lost");
    const user = await openEdit();
    await rewrite(user, "Second thoughts");
    store(landed ? "Second thoughts" : entry.review);
    const before = reads();
    await saveTimes(user, received, 1);
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
    await rewrite(user, entry.review);
    expect(
      screen.getByRole("status", { name: "Dirty review" }),
    ).toHaveTextContent("true");
    await saveTimes(user, received, 2);
    expect(received[1]).toEqual({
      review: entry.review,
      review_was: landed ? "Second thoughts" : entry.review,
      time_zone,
    });
  },
);

it.each(["as typed", "typed back to how it opened"] as const)(
  "keeps a review changed elsewhere until the visitor saves again (%s)",
  async (draft) => {
    const { store } = storedReview();
    const received = answerEdits(409, 429);
    const user = await openEdit();
    await rewrite(user, "Rewritten here");
    await toggle(user, "checkbox", "Rewatch");
    store("Rewritten elsewhere");
    await saveTimes(user, received, 1);
    await pageShows("Stored review", "Rewritten elsewhere");
    expect(
      await screen.findByRole("status", {
        name: "This review was changed elsewhere.",
      }),
    ).toHaveAccessibleDescription("Save again to replace it.");
    expect(
      screen.queryByText("Couldn't save your changes."),
    ).not.toBeInTheDocument();
    expect(reviewBox()).toHaveValue("Rewritten here");
    expect(savedResults()).toEqual([]);

    const review = draft === "as typed" ? "Rewritten here" : entry.review;
    if (draft !== "as typed") await rewrite(user, review);
    await toggle(user, "checkbox", "Rewatch");
    await saveTimes(user, received, 2);
    await saveTimes(user, received, 3);
    expect(received).toEqual([
      {
        review: "Rewritten here",
        review_was: entry.review,
        rewatch: true,
        time_zone,
      },
      { review, time_zone },
      { review, time_zone },
    ]);
  },
);

it("says a review was changed elsewhere for eight seconds", async () => {
  const { store } = storedReview();
  const received = answerEdits(409);
  const user = await openEdit();
  await rewrite(user, "Rewritten here");
  store("Rewritten elsewhere");
  const clock = holdToastClock();
  await saveTimes(user, received, 1);
  await clock.expectToLast(
    await screen.findByRole("status", {
      name: "This review was changed elsewhere.",
    }),
    8000,
  );
});

it("keeps a review changed elsewhere through a double click on Save", async () => {
  const { store } = storedReview();
  const received = answerEdits(409);
  await openEdit();
  // the refusal comes back between the two clicks
  const user = userEvent.setup({ delay: 150 });
  await rewrite(userEvent.setup(), "Rewritten here");
  store("Rewritten elsewhere");

  await user.dblClick(saveButton());

  await screen.findByRole("status", {
    name: "This review was changed elsewhere.",
  });
  await waitFor(() => expect(saveButton()).toBeEnabled(), { timeout: 2000 });
  expect(received).toHaveLength(1);
  await saveTimes(user, received, 2);
  expect(received[1]).toEqual({ review: "Rewritten here", time_zone });
});

it("replaces a review changed elsewhere even while the log still shows this form's earlier text", async () => {
  const { store } = storedReview();
  const received = answerEdits("lost", 409, "lost");
  const user = await openEdit();
  await rewrite(user, "Landed");
  store("Landed");
  await saveTimes(user, received, 1);
  await pageShows("Stored review", "Landed");
  await rewrite(user, "Then this");
  await saveTimes(user, received, 2);
  await saveTimes(user, received, 3);
  await saveTimes(user, received, 4);
  expect(received).toEqual([
    { review: "Landed", review_was: entry.review, time_zone },
    { review: "Then this", review_was: "Landed", time_zone },
    { review: "Then this", time_zone },
    { review: "Then this", time_zone },
  ]);
});

it("checks later saves against its own text once a lost replacement shows in the log", async () => {
  const { store } = storedReview();
  const received = answerEdits(409, "lost", "lost");
  const user = await openEdit();
  await rewrite(user, "Rewritten here");
  store("Rewritten elsewhere");
  await saveTimes(user, received, 1);
  await pageShows("Stored review", "Rewritten elsewhere");
  store("Rewritten here");
  await saveTimes(user, received, 2);
  await pageShows("Stored review", "Rewritten here");

  // the next save never arrives, and the log then shows a version no one here has been told about
  await rewrite(user, "Rewritten again");
  store("A third version");
  await saveTimes(user, received, 3);
  await pageShows("Stored review", "A third version");
  await saveTimes(user, received, 4);

  const again = { review: "Rewritten again", review_was: "Rewritten here" };
  expect(received).toEqual([
    { review: "Rewritten here", review_was: entry.review, time_zone },
    { review: "Rewritten here", time_zone },
    { ...again, time_zone },
    { ...again, time_zone },
  ]);
});

it("checks later saves once a lost one shows in a log that reads the same as before", async () => {
  const { store, reads } = storedReview();
  const received = answerEdits(409, "lost");
  const user = await openEdit();
  await rewrite(user, "Rewritten here");
  store(null);
  await saveTimes(user, received, 1);
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Stored review" }),
    ).toBeEmptyDOMElement(),
  );
  // the visitor clears the review too, and that lands
  await user.clear(reviewBox());
  const before = reads();
  // the clock stands still here, and only the time tells this read from the last
  vi.setSystemTime(Date.now() + 1000);
  await saveTimes(user, received, 2);
  await waitFor(() => expect(reads()).toBeGreaterThan(before));

  await rewrite(user, "Second thoughts");
  await saveTimes(user, received, 3);
  expect(received).toEqual([
    { review: "Rewritten here", review_was: entry.review, time_zone },
    { review: null, time_zone },
    { review: "Second thoughts", review_was: null, time_zone },
  ]);
});

it("keeps an edit usable when the reread after a lost answer fails too", async () => {
  let online = true;
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      online
        ? HttpResponse.json({ record, entries: [entry] })
        : HttpResponse.error(),
    ),
  );
  const received = answerEdits("lost");
  const user = await openEdit();
  await user.type(reviewBox(), "!");
  online = false;
  await user.click(saveButton());
  await pageShows("Log read", "error");
  expect(reviewBox()).toBeEnabled();
  expect(
    screen.queryByText("Couldn't load this film's log."),
  ).not.toBeInTheDocument();
  await user.click(saveButton());
  await waitFor(() => expect(savedResults()).toHaveLength(1));
  expect(received).toHaveLength(2);
});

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
    expect(screen.getByText("Couldn't save your changes.")).toBeVisible(),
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
  await screen.findByRole("status", { name: "Couldn't confirm the save." });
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
      name: /^(Couldn't confirm the save|Couldn't save your changes)\.$/,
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

it("reserves a 2:3 poster and shows the unavailable poster if it fails", async () => {
  log();
  render(<Probe film={{ ...film, posterPath: "/entry-poster.jpg" }} />, {
    system: styleSystem,
  });
  await waitFor(() => expect(saveButton()).toBeEnabled());
  const poster = screen.getByAltText("");
  const box = expectWaitingPicture(poster);
  expect(box).toHaveStyle({ aspectRatio: "2 / 3" });
  fireEvent.error(poster);
  expect(screen.getByRole("img", { name: "Poster unavailable" })).toBeVisible();
  expect(screen.queryByAltText("")).not.toBeInTheDocument();
});
