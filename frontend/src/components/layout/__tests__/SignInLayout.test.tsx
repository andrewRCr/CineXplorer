import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { expect, it, onTestFinished, vi } from "vitest";
import { mockAuthSearch } from "@/__tests__/App.search.fixtures";
import { apiBaseUrl } from "@/config/baseUrls";
import { homeHandlers } from "@/pages/home/__tests__/homeFixtures";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { setupAppTest, startAt } from "@tests/helpers/app-test";
import { profile, token } from "@tests/helpers/auth";
import {
  createMockMovieListItems,
  createMockMoviePage,
  createMockMovieSuggestion,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";

setupAppTest();

function holdOAuthDisplayTimers() {
  const schedule = globalThis.setTimeout;
  const pending: Array<() => void> = [];
  const timer = vi
    .spyOn(globalThis, "setTimeout")
    .mockImplementation((callback, delay, ...args) => {
      if (delay !== 500) return schedule(callback, delay, ...args);
      pending.push(() => callback(...args));
      return schedule(() => {}, delay);
    });
  return { pending, restore: () => timer.mockRestore() };
}

it.each([
  ["/login", "/browse", "/browse", "All films", "cancel"],
  ["/login", "/browse", "/browse", "All films", "discard"],
  ["/login", "/browse", "/browse", "All films", "back"],
  ["/login", "/featured", "/", "Films you add to your watchlist", "discard"],
  [
    "/login",
    "/search?query=%20",
    "/",
    "Films you add to your watchlist",
    "discard",
  ],
  ["/login", "/watchlist?sort=added", "/watchlist", "Watchlist", "discard"],
  [
    "/login",
    "/browse/upcoming?minYear=1990&genres=27",
    "/browse/upcoming?genres=27",
    "Coming soon",
    "discard",
  ],
  ["/lo%67in", "/browse", "/browse", "All films", "discard"],
])(
  "handles the Log draft from %s to %s (%s, %s, %s)",
  async (login, next, destination, readyText, action) => {
    const holdsBrowseResults = action === "cancel";
    if (holdsBrowseResults) {
      // load the real destination before timing the redirect and checking its UI
      await import("@/pages/movie/Browse");
    }

    const address = `${login}?next=${encodeURIComponent(next)}`;
    const user = userEvent.setup();
    const session = gate();
    const movieResults = gate();
    const resultsRequested = vi.fn();
    onTestFinished(movieResults.release);
    homeHandlers();
    server.use(
      http.get(`${apiBaseUrl}/profile/`, async () => {
        await session.wait;
        return HttpResponse.json(profile);
      }),
      http.get(`${apiBaseUrl}/movies/suggestions`, () =>
        HttpResponse.json([createMockMovieSuggestion({ title: "Test film" })]),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
        HttpResponse.json({ record: createMockUserMovieData(), entries: [] }),
      ),
      ...["browse", "upcoming"].map((route) =>
        http.get(`${apiBaseUrl}/movies/${route}`, async () => {
          if (holdsBrowseResults && route === "browse") {
            resultsRequested();
            await movieResults.wait;
          }
          return HttpResponse.json(
            createMockMoviePage(createMockMovieListItems(2)),
          );
        }),
      ),
    );
    setAuthTokens(token());
    sessionStorage.setItem("oauth_in_progress", "google");
    sessionStorage.setItem("oauth_start_time", String(Date.now()));
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    const timers = holdOAuthDisplayTimers();
    try {
      if (action === "back") {
        window.history.replaceState({ key: "prior", idx: 0 }, "", next);
        window.history.pushState({ key: "login", idx: 1 }, "", address);
      }
      startAt(address);
      await waitFor(() =>
        expect(timers.pending.length).toBeGreaterThanOrEqual(2),
      );
    } finally {
      timers.restore();
      clock.mockRestore();
      session.release();
    }

    const trigger = { name: "Log" };
    const original = await screen.findByRole("button", trigger);
    await user.click(original);
    const dialog = await screen.findByRole("dialog", { name: "Review or log" });
    await user.type(
      within(dialog).getByRole("combobox", { name: "Film" }),
      "test",
    );
    await user.click(
      await within(dialog).findByRole("option", { name: "Test film 2024" }),
    );
    const review = within(dialog).getByRole("textbox", { name: "Review" });
    await waitFor(() => expect(review).toBeEnabled());
    await user.type(review, "A note worth keeping");
    expect(window.location.pathname + window.location.search).toBe(address);

    await act(async () => {
      if (action === "back") window.history.back();
      else timers.pending.forEach((release) => release());
    });
    await waitFor(() =>
      expect(window.location.pathname + window.location.search).toBe(
        destination,
      ),
    );
    if (holdsBrowseResults) {
      await waitFor(() => expect(resultsRequested).toHaveBeenCalled());
    }
    await screen.findByText(readyText, {
      exact: destination !== "/",
      selector: destination.startsWith("/browse")
        ? "a[aria-current=page]"
        : destination === "/watchlist"
          ? "h1"
          : undefined,
    });
    if (action === "back") {
      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: "Review or log" }),
        ).not.toBeInTheDocument(),
      );
      return;
    }

    const live = screen.getByRole("dialog", { name: "Review or log" });
    const currentReview = within(live).getByRole("textbox", { name: "Review" });
    expect(live).toBeVisible();
    expect(currentReview).toHaveValue("A note worth keeping");
    movieResults.release();
    if (action === "cancel") await user.clear(currentReview);
    await user.click(within(live).getByRole("button", { name: "Cancel" }));
    if (action === "discard") {
      const confirmation = await screen.findByRole("alertdialog", {
        name: "Discard your review?",
      });
      await user.click(
        within(confirmation).getByRole("button", { name: "Discard" }),
      );
    }
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Review or log" }),
      ).not.toBeInTheDocument(),
    );
    expect(original).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", trigger)).toHaveFocus(),
    );
  },
);

it.each(["/lo%67in", "/regis%74er", "/forgot%2Dpassword"])(
  "resets navbar search when leaving the encoded auth route %s",
  async (path) => {
    mockAuthSearch();
    const user = userEvent.setup();
    startAt(path);
    await screen.findByRole("textbox", {
      name: path.startsWith("/lo")
        ? "Username or Email Address"
        : "Email Address",
    });
    const field = screen.getByRole("combobox", { name: "Search films" });
    await user.type(field, "al");
    await user.click(
      await screen.findByRole("option", { name: 'Search for "al"' }),
    );
    await screen.findByRole("heading", {
      level: 1,
      name: 'Search Results for "al"',
    });
    expect(screen.getByRole("combobox", { name: "Search films" })).toHaveValue(
      "",
    );
  },
);
