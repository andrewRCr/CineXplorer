import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { useMutation, useQuery } from "@tanstack/react-query";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { mockMovieSave, createMockUserMovieData } from "@tests/mocks/movieData";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { apiBaseUrl } from "@/config/baseUrls";
import apiClient from "@/services/apiClient";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import type { UserMovieDataSchema } from "@/services/userMovieDataService";
import { getChangeCount } from "@/lib/session";
import { saveMutationOptions, useUserMovieState } from "../useUserMovieState";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const payload = createMockUserMovieData({
  user_watched: true,
  has_entries: false,
  last_logged_on: null,
});
function Probe({ value = payload }: { value?: UserMovieDataSchema | null }) {
  const { state, save } = useUserMovieState(1, value, "Dune: Part Two");
  return (
    <>
      <output aria-label="state">{JSON.stringify(state)}</output>
      <button
        onClick={() => save({ user_on_watchlist: !state?.user_on_watchlist })}
      >
        Watchlist
      </button>
      <button onClick={() => save({ user_watched: false })}>Unwatch</button>
      <button onClick={() => save({ user_liked: true })}>Like</button>
    </>
  );
}
function SaveWithNoticeId() {
  const { mutate } = useMutation(saveMutationOptions(1));
  return (
    <button
      onClick={() =>
        mutate({
          kind: "save",
          changes: { user_next_up: false },
          noticeId: "given",
          change: getChangeCount(),
        })
      }
    >
      Remove
    </button>
  );
}
function Queries() {
  const library = useQuery({
    queryKey: ["library", "probe"],
    queryFn: () => apiClient.get("/library-probe").then((r) => r.data),
  });
  const movies = useQuery({
    queryKey: ["movies", "list"],
    queryFn: () => apiClient.get("/movies-probe").then((r) => r.data),
  });
  const detail = useQuery({
    queryKey: ["movies", "detail", 1],
    queryFn: () => apiClient.get("/detail-probe").then((r) => r.data),
  });
  return (
    <output aria-label="queries">
      {JSON.stringify([library.data, movies.data, detail.data])}
    </output>
  );
}
const shown = () =>
  JSON.parse(screen.getByLabelText("state").textContent ?? "null");
beforeEach(() => {
  clearBrowserAuth();
  document.cookie = "csrftoken=save-test; path=/";
  act(() => toaster.remove());
});
afterEach(() => {
  act(() => toaster.remove());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("shared movie saves", () => {
  it.each([false, true])(
    "sends the browser time zone on saves and Undo; unmounted: %s",
    async (unmounted) => {
      const timeZone = "Pacific/Auckland";
      const options = Intl.DateTimeFormat().resolvedOptions();
      vi.spyOn(
        Intl.DateTimeFormat.prototype,
        "resolvedOptions",
      ).mockReturnValue({
        ...options,
        timeZone,
      });
      const requests: unknown[] = [];
      const undo = gate();
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
          const changes = await request.json();
          requests.push(changes);
          if (requests.length === 2) await undo.wait;
          return HttpResponse.json(
            mockMovieSave(
              createMockUserMovieData({
                user_on_watchlist: requests.length === 1,
                user_watched: true,
              }),
              { user_on_watchlist: requests.length > 1, user_watched: true },
            ),
          );
        }),
      );
      const user = userEvent.setup();
      const view = render(
        <>
          <Probe key="probe" />
          <Toaster key="toasts" />
        </>,
      );
      await user.click(screen.getByRole("button", { name: "Watchlist" }));
      await waitFor(() =>
        expect(screen.getByText("Added to watchlist.")).toBeVisible(),
      );
      if (unmounted) view.rerender(<Toaster key="toasts" />);
      await user.click(
        screen.getByRole("button", { name: "Undo, Dune: Part Two" }),
      );
      await waitFor(() => expect(requests).toHaveLength(2));
      if (!unmounted) expect(shown()).not.toHaveProperty("undo");
      undo.release();
      await waitFor(() =>
        expect(screen.getByText("Removed from watchlist.")).toBeVisible(),
      );
      await waitFor(() =>
        expect(
          screen.queryByRole("button", { name: /^Undo/ }),
        ).not.toBeInTheDocument(),
      );
      expect(requests).toEqual([
        { user_on_watchlist: true, time_zone: timeZone },
        { user_on_watchlist: false, undo: true, time_zone: timeZone },
      ]);
      if (!unmounted) expect(shown()).not.toHaveProperty("undo");
    },
  );

  it.each([true, false])(
    "takes its watchlist toast from the server record: %s",
    async (onWatchlist) => {
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
          HttpResponse.json(
            mockMovieSave(
              createMockUserMovieData({
                user_on_watchlist: onWatchlist,
                user_watched: true,
              }),
              payload,
            ),
          ),
        ),
      );
      const user = userEvent.setup();
      render(
        <>
          <Probe />
          <Toaster />
        </>,
      );
      await user.click(screen.getByRole("button", { name: "Watchlist" }));
      await waitFor(() =>
        expect(
          screen.getByText(
            onWatchlist ? "Added to watchlist." : "Removed from watchlist.",
          ),
        ).toBeVisible(),
      );
      expect(shown().user_on_watchlist).toBe(onWatchlist);
    },
  );

  it("shows an empty record for a null payload", () => {
    render(<Probe value={null} />);
    expect(shown()).toEqual({
      ...createMockUserMovieData(),
      user_next_up: false,
      user_favorite: false,
    });
  });
  it("shows a pending save and replaces the whole record on success", async () => {
    const release = gate();
    const accepted = mockMovieSave(
      createMockUserMovieData({
        has_entries: true,
        last_logged_on: "2026-11-01",
        user_watched: true,
        user_liked: true,
      }),
      payload,
    );
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, async () => {
        await release.wait;
        return HttpResponse.json(accepted);
      }),
    );
    const user = userEvent.setup();
    render(
      <>
        <Probe />
        <Toaster />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Like" }));
    await waitFor(() =>
      expect(shown()).toEqual({ ...payload, user_liked: true }),
    );
    release.release();
    await waitFor(() => expect(shown()).toEqual(accepted));
  });
  it.each([false, true])(
    "runs two queued saves in order; first succeeds: %s",
    async (firstSucceeds) => {
      const first = gate();
      const second = gate();
      const requests: unknown[] = [];
      const accepted = mockMovieSave(
        createMockUserMovieData({ user_on_watchlist: true }),
        payload,
      );
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
          requests.push(await request.json());
          const index = requests.length;
          await (index === 1 ? first : second).wait;
          return index === 1 && firstSucceeds
            ? HttpResponse.json(accepted)
            : HttpResponse.json({}, { status: 429 });
        }),
      );
      const user = userEvent.setup();
      render(
        <>
          <Probe />
          <Toaster />
        </>,
      );
      await user.click(screen.getByRole("button", { name: "Watchlist" }));
      await waitFor(() => expect(requests).toHaveLength(1));
      await user.click(screen.getByRole("button", { name: "Watchlist" }));
      expect(shown().user_on_watchlist).toBe(false);
      expect(requests).toEqual([
        { user_on_watchlist: true, time_zone: timeZone },
      ]);
      first.release();
      await waitFor(() =>
        expect(requests).toEqual([
          { user_on_watchlist: true, time_zone: timeZone },
          { user_on_watchlist: false, time_zone: timeZone },
        ]),
      );
      second.release();
      await waitFor(() =>
        expect(shown()).toEqual(firstSucceeds ? accepted : payload),
      );
      await waitFor(() =>
        expect(
          screen.getAllByText("Couldn't update your watchlist.").length,
        ).toBeGreaterThan(0),
      );
    },
  );
  it.each([
    [500, "Watchlist", "Couldn't update your watchlist."],
    [429, "Watchlist", "Couldn't update your watchlist."],
    [429, "Like", "Couldn't save your changes."],
  ] as const)("rolls back %s on %s", async (status, button, title) => {
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
        HttpResponse.json({}, { status }),
      ),
    );
    const user = userEvent.setup();
    render(
      <>
        <Probe />
        <Toaster />
      </>,
    );
    await user.click(screen.getByRole("button", { name: button }));
    await waitFor(() => expect(screen.getByText(title)).toBeVisible());
    expect(shown()).toEqual(payload);
    expect(screen.getByText("Try again.")).toBeVisible();
    if (status === 500)
      await waitFor(() =>
        expect(screen.getByText("Something went wrong.")).toBeVisible(),
      );
  });
  it.each([
    { answer: "saved", status: 200, reversed: false, ids: ["given"] },
    { answer: "reversed", status: 200, reversed: true, ids: ["given"] },
    { answer: "failed", status: 500, ids: ["given", "server-error"] },
    { answer: "refused", status: 429, ids: ["given"] },
  ])(
    "gives a save's own notice the id it was sent with when $answer",
    async ({ status, reversed = false, ids }) => {
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
          status === 200
            ? HttpResponse.json({
                ...mockMovieSave(createMockUserMovieData(), {
                  user_next_up: true,
                }),
                reversed,
              })
            : HttpResponse.json({}, { status }),
        ),
      );
      const user = userEvent.setup();
      render(
        <>
          <SaveWithNoticeId />
          <Toaster />
        </>,
      );
      await user.click(screen.getByRole("button", { name: "Remove" }));
      await waitFor(() =>
        expect(
          toaster
            .getVisibleToasts()
            .map(({ id }) => id)
            .sort(),
        ).toEqual(ids),
      );
      expect(await screen.findAllByRole("status")).toHaveLength(ids.length);
    },
  );
  it.each([true, false])(
    "invalidates only the Library on success, including after unmount; success: %s",
    async (success) => {
      const release = gate();
      const counts = { library: 0, movies: 0, detail: 0 };
      server.use(
        ...(["library", "movies", "detail"] as const).map((name) =>
          http.get(`${apiBaseUrl}/${name}-probe`, () => {
            counts[name]++;
            return HttpResponse.json(name);
          }),
        ),
        http.patch(`${apiBaseUrl}/user-movie-data/1`, async () => {
          await release.wait;
          return success
            ? HttpResponse.json(
                mockMovieSave(
                  createMockUserMovieData({ user_on_watchlist: true }),
                  payload,
                ),
              )
            : HttpResponse.json(
                { detail: "Save limit reached" },
                { status: 429 },
              );
        }),
      );
      const user = userEvent.setup();
      const view = render(
        <>
          <Probe key="probe" />
          <Queries key="queries" />
          <Toaster key="toasts" />
        </>,
      );
      await waitFor(() =>
        expect(screen.getByLabelText("queries")).toHaveTextContent(
          '["library","movies","detail"]',
        ),
      );
      await user.click(screen.getByRole("button", { name: "Watchlist" }));
      view.rerender(
        <>
          <Queries key="queries" />
          <Toaster key="toasts" />
        </>,
      );
      release.release();
      await waitFor(() =>
        expect(
          screen.getByText(
            success ? "Added to watchlist." : "Couldn't update your watchlist.",
          ),
        ).toBeVisible(),
      );
      await waitFor(() =>
        expect(counts).toEqual({
          library: success ? 2 : 1,
          movies: 1,
          detail: 1,
        }),
      );
      expect(screen.getByLabelText("queries")).toHaveTextContent(
        '["library","movies","detail"]',
      );
    },
  );
  it("keeps settled saves after five minutes without an observer", async () => {
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
        HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({ user_on_watchlist: true }),
            payload,
          ),
        ),
      ),
    );
    const user = userEvent.setup();
    const view = render(
      <>
        <Probe />
        <Toaster />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Watchlist" }));
    await waitFor(() => expect(shown().user_on_watchlist).toBe(true));
    await waitFor(() =>
      expect(screen.getByText("Added to watchlist.")).toBeVisible(),
    );
    vi.useFakeTimers();
    view.rerender(<div />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6 * 60 * 1000);
    });
    view.rerender(<Probe />);
    expect(shown().user_on_watchlist).toBe(true);
  });
});
