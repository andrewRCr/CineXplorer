import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useQueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { holdToastClock } from "@tests/helpers/toastClock";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { beginUserChange } from "@/lib/session";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";

const onNextUp = createMockUserMovieData({
  user_on_watchlist: true,
  user_next_up: true,
});
const offNextUp = { ...onNextUp, user_next_up: false };
const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const remove = { user_next_up: false, time_zone };
const restore = { user_next_up: true, undo: true, time_zone };

function NextUpControl() {
  const { save } = useUserMovieState(1, onNextUp, "Dune: Part Two");
  const client = useQueryClient();
  return (
    <>
      <button onClick={() => save({ user_next_up: false })}>
        Leave Next Up
      </button>
      <button onClick={() => beginUserChange(client)}>Change account</button>
      <Toaster />
    </>
  );
}

beforeEach(() => {
  clearBrowserAuth();
  document.cookie = "csrftoken=undo-test; path=/";
  act(() => toaster.remove());
});

afterEach(() => {
  act(() => toaster.remove());
  vi.useRealTimers();
});

it("an ordinary save error offers no retry action", async () => {
  const requests: unknown[] = [];
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json({ detail: "Server error" }, { status: 500 });
    }),
  );
  const user = userEvent.setup();
  render(<NextUpControl />);
  await user.click(screen.getByRole("button", { name: "Leave Next Up" }));
  const failed = await screen.findByRole("status", {
    name: "Couldn't save your changes.",
  });
  expect(failed).toHaveTextContent("Try again.");
  expect(requests).toEqual([remove]);
  expect(
    within(failed).queryByRole("button", { name: "Try again" }),
  ).not.toBeInTheDocument();
});

it.each(["retrying", "dismissing", "changing accounts"] as const)(
  "a save's failed restore stays available until %s",
  async (exit) => {
    const requests: unknown[] = [];
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
        requests.push(await request.json());
        if (requests.length === 1)
          return HttpResponse.json(mockMovieSave(offNextUp, onNextUp));
        if (requests.length === 2)
          return HttpResponse.json({ detail: "Server error" }, { status: 500 });
        return HttpResponse.json(mockMovieSave(onNextUp, offNextUp));
      }),
    );
    const user = userEvent.setup();
    render(<NextUpControl />);
    await user.click(screen.getByRole("button", { name: "Leave Next Up" }));
    const saved = await screen.findByRole("status", {
      name: "Moved out of Next Up.",
    });
    vi.useFakeTimers({
      toFake: [
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "performance",
        "Date",
      ],
    });
    await user.click(
      within(saved).getByRole("button", { name: "Undo, Dune: Part Two" }),
    );
    const failed = await screen.findByRole("status", {
      name: "Couldn't save your changes.",
    });
    await act(async () => vi.advanceTimersByTimeAsync(64));
    expect(failed).toHaveAccessibleDescription("");
    expect(
      within(failed).getByRole("button", { name: "Try again" }),
    ).toBeVisible();
    expect(requests).toEqual([remove, restore]);
    await user.click(document.body);
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(failed).toBeVisible();
    const retry = within(failed).getByRole("button", { name: "Try again" });
    expect(retry).toBeVisible();
    if (exit === "retrying") {
      await user.click(retry);
      const restored = await screen.findByRole("status", {
        name: "Added to Next Up.",
      });
      await act(async () => vi.advanceTimersByTimeAsync(64));
      expect(restored).toBeVisible();
      expect(requests).toEqual([remove, restore, restore]);
      expect(
        within(restored).queryByRole("button", { name: /^Undo/ }),
      ).not.toBeInTheDocument();
    } else {
      await user.click(
        exit === "dismissing"
          ? within(failed).getByRole("button", { name: "Dismiss notification" })
          : screen.getByRole("button", { name: "Change account" }),
      );
    }
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    await waitFor(() => expect(failed).not.toBeInTheDocument());
    if (exit !== "retrying") expect(requests).toEqual([remove, restore]);
  },
);

const unwatched = createMockUserMovieData({ user_on_watchlist: true });
const watched = { ...unwatched, user_watched: true, user_on_watchlist: false };

function WatchedControl() {
  const { save } = useUserMovieState(1, unwatched, "Dune: Part Two");
  return (
    <>
      <button onClick={() => save({ user_watched: true })}>Mark watched</button>
      <Toaster />
    </>
  );
}

it("a restore refused because the film must stay watched says why for eight seconds, without a retry", async () => {
  const requests: unknown[] = [];
  const refusal = "Delete this film's entries first.";
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
      requests.push(await request.json());
      if (requests.length === 1)
        return HttpResponse.json(mockMovieSave(watched, unwatched));
      return HttpResponse.json({ detail: refusal }, { status: 409 });
    }),
  );
  const clock = holdToastClock();
  const user = userEvent.setup();
  render(<WatchedControl />);
  await user.click(screen.getByRole("button", { name: "Mark watched" }));
  const saved = await screen.findByRole("status", {
    name: "Watched.",
  });
  await user.click(
    within(saved).getByRole("button", { name: "Undo, Dune: Part Two" }),
  );
  const refused = await screen.findByRole("status", {
    name: "Couldn't change Watched.",
  });
  expect(refused).toHaveTextContent(refusal);
  expect(requests).toHaveLength(2);
  expect(requests[1]).toMatchObject({ user_watched: false, undo: true });
  expect(
    within(refused).queryByRole("button", { name: "Try again" }),
  ).not.toBeInTheDocument();
  // focus left in the notices holds their time
  await user.click(document.body);
  await clock.expectToLast(refused, 8000);
});
