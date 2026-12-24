import type { ReactNode } from "react";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { renderToStaticMarkup } from "react-dom/server";
import { RiEyeFill } from "react-icons/ri";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockMovieListItem,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import type { UserMovieDataSchema } from "@/services/userMovieDataService";
import { connectAnnouncer } from "@/lib/announcer";
import { setAuthTokens } from "@/utilities/tokenUtils";
import MovieCard from "../MovieCard";
import { WATCHED_LOCK_EXPLANATION } from "../watchedLock";

/** what screen readers were told, oldest first */
let announced: string[];

beforeEach(() => {
  announced = [];
  onTestFinished(connectAnnouncer((message) => announced.push(message)));
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
  act(() => toaster.remove());
  // a touch screen: nothing hovers
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

/** a card on a touch screen with its menu open, whose saves `answer` replies to */
async function openTouchMenu({
  answer = (record) => HttpResponse.json(mockMovieSave(record)),
  record: initial = createMockUserMovieData({ tmdb_id: 550 }),
  beside,
}: {
  answer?: (record: UserMovieDataSchema) => Response | Promise<Response>;
  record?: UserMovieDataSchema;
  beside?: ReactNode;
} = {}) {
  let record = initial;
  const saved: string[] = [];
  server.use(
    http.patch<never, Partial<UserMovieDataSchema>>(
      `${apiBaseUrl}/user-movie-data/550`,
      async ({ request }) => {
        const { user_liked, user_on_watchlist } = await request.json();
        if (user_liked !== undefined) saved.push("Like");
        if (user_on_watchlist !== undefined) saved.push("Watchlist");
        record = {
          ...record,
          user_liked: user_liked ?? record.user_liked,
          user_on_watchlist: user_on_watchlist ?? record.user_on_watchlist,
        };
        return answer(record);
      },
    ),
  );
  const page = (hasCard: boolean) => (
    <AuthContextProvider>
      <EntryDialogHost>
        <Toaster />
        {hasCard && (
          <MovieCard
            movie={createMockMovieListItem({
              tmdb_id: 550,
              user_movie_data: initial,
            })}
          />
        )}
        {beside}
      </EntryDialogHost>
    </AuthContextProvider>
  );
  const { rerender } = render(page(true));
  const user = userEvent.setup();
  const trigger = await screen.findByRole("button", {
    name: "Actions for Test Movie",
  });
  await user.click(trigger);
  const menu = await screen.findByRole("menu");
  await waitFor(() => expect(menu).toHaveFocus());
  return {
    user,
    trigger,
    menu,
    saved,
    leave: () => rerender(page(false)),
    card: screen.getByRole("article", { name: "Test Movie" }),
    mark: (name: string) =>
      within(menu).getByRole("menuitemcheckbox", { name }),
  };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const failedSave = () =>
  HttpResponse.json({ detail: "Not saved" }, { status: 400 });

it("says nothing of a mark whose save fails while the touch menu shows it, and leaves the menu open", async () => {
  const { user, menu, mark, card } = await openTouchMenu({
    answer: failedSave,
  });
  await user.click(mark("Like"));
  await screen.findByText("Couldn't save your changes.");
  await waitFor(() => expect(mark("Like")).not.toBeChecked());
  await pause(700);
  expect(menu).toBeVisible();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  expect(within(card).queryByText("Liked")).not.toBeInTheDocument();
  expect(announced).not.toContain("Liked");
});

it("takes a mark off the poster as its save fails", async () => {
  const saving = gate();
  onTestFinished(() => saving.release());
  const { user, mark, card } = await openTouchMenu({
    answer: async () => {
      await saving.wait;
      return failedSave();
    },
  });
  await user.click(mark("Like"));
  expect(await within(card).findByText("Liked")).toBeVisible();
  expect(announced.at(-1)).toBe("Liked");
  saving.release();
  await waitFor(
    () => expect(within(card).queryByText("Liked")).not.toBeInTheDocument(),
    { timeout: 600 },
  );
  await screen.findByText("Couldn't save your changes.");
  // the error speaks for itself. clearing the live region could take a newer message with it
  expect(announced).toEqual(["Liked"]);
});

it("keeps a finger's tap from a link outside it when the touch menu closes before the finger lifts", async () => {
  const followed = vi.fn();
  const { user, menu, mark } = await openTouchMenu({
    beside: (
      <a href="#elsewhere" onClick={followed}>
        Outside
      </a>
    ),
  });
  const target = screen.getByRole("link", { name: "Outside", hidden: true });
  await user.click(mark("Like"));
  await user.pointer([{ keys: "[TouchA>]", target }]);
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await user.pointer([{ keys: "[/TouchA]", target }]);
  expect(followed).not.toHaveBeenCalled();
  await user.pointer([{ keys: "[TouchA]", target }]);
  expect(followed).toHaveBeenCalledTimes(1);
});

it("keeps a finger's tap from a link outside the touch menu through a key pressed meanwhile", async () => {
  const followed = vi.fn();
  const { user, menu } = await openTouchMenu({
    beside: (
      <a href="#elsewhere" onClick={followed}>
        Outside
      </a>
    ),
  });
  const target = screen.getByRole("link", { name: "Outside", hidden: true });
  await user.pointer([{ keys: "[TouchA>]", target }]);
  await user.keyboard("{Shift}");
  await user.pointer([{ keys: "[/TouchA]", target }]);
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  expect(followed).not.toHaveBeenCalled();
});

it("waits for every finger to leave the touch menu before it closes", async () => {
  const { user, menu, mark } = await openTouchMenu();
  await user.click(mark("Like"));
  const [first, second] = [mark("Watchlist"), mark("Watched")];
  fireEvent.pointerDown(first, { pointerId: 11, pointerType: "touch" });
  fireEvent.pointerDown(second, { pointerId: 12, pointerType: "touch" });
  fireEvent.pointerUp(second, { pointerId: 12, pointerType: "touch" });
  await pause(700);
  expect(menu).toBeVisible();
  fireEvent.pointerUp(first, { pointerId: 11, pointerType: "touch" });
  await waitFor(() => expect(menu).not.toBeInTheDocument());
});

it("waits for a finger on a second mark before the touch menu closes", async () => {
  const { user, menu, mark, saved, card } = await openTouchMenu();
  await user.click(mark("Like"));
  await user.pointer([{ keys: "[TouchA>]", target: mark("Watchlist") }]);
  await pause(700);
  expect(menu).toBeVisible();
  await user.pointer([{ keys: "[/TouchA]", target: mark("Watchlist") }]);
  await waitFor(() => expect(saved).toEqual(["Like", "Watchlist"]));
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  expect(within(card).getByText("On watchlist")).toBeVisible();
});

it("still has the last mark for the poster after a locked Watched, once the visitor closes the touch menu", async () => {
  const { user, menu, mark, card, saved } = await openTouchMenu({
    record: createMockUserMovieData({
      tmdb_id: 550,
      user_watched: true,
      has_entries: true,
    }),
  });
  await user.click(mark("Like"));
  await user.click(mark("Watched"));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  expect(within(card).getByText("Liked")).toBeVisible();
  await waitFor(() => expect(saved).toEqual(["Like"]));
});

it("keeps a finger's tap from a link when its card leaves the page before the finger lifts", async () => {
  const followed = vi.fn();
  const link = (
    <a href="#elsewhere" onClick={followed}>
      Outside
    </a>
  );
  const { user, menu, leave } = await openTouchMenu({ beside: link });
  const target = screen.getByRole("link", { name: "Outside", hidden: true });
  await user.pointer([{ keys: "[TouchA>]", target }]);
  leave();
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await user.pointer([{ keys: "[/TouchA]", target }]);
  expect(followed).not.toHaveBeenCalled();
  await user.pointer([{ keys: "[TouchA]", target }]);
  expect(followed).toHaveBeenCalledTimes(1);
});

it("closes the touch menu once a finger slides off a mark without pressing it", async () => {
  const { user, menu, mark, saved } = await openTouchMenu();
  await user.click(mark("Like"));
  const finger = { pointerId: 11, pointerType: "touch" };
  fireEvent.pointerDown(mark("Watchlist"), finger);
  await pause(700);
  expect(menu).toBeVisible();
  fireEvent.pointerCancel(mark("Watchlist"), finger);
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  expect(saved).toEqual(["Like"]);
});

it("closes the touch menu by a tap on a disabled button, and lets the next key press through", async () => {
  const { user, menu, trigger } = await openTouchMenu({
    beside: <button disabled>Outside</button>,
  });
  await user.pointer([
    {
      keys: "[TouchA]",
      target: screen.getByRole("button", { name: "Outside", hidden: true }),
    },
  ]);
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("menu")).toBeVisible();
});

it("keeps the touch menu open to explain a locked Watched pressed just after a mark", async () => {
  const { user, menu, mark, card } = await openTouchMenu({
    record: createMockUserMovieData({
      tmdb_id: 550,
      user_watched: true,
      has_entries: true,
    }),
  });
  await user.click(mark("Like"));
  await user.click(mark("Watched"));
  await pause(700);
  expect(within(menu).getByText(WATCHED_LOCK_EXPLANATION)).toBeVisible();
  await user.click(mark("Watchlist"));
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  expect(within(card).getByText("On watchlist")).toBeVisible();
});

it.each([{ user_rating: 7 }, { has_entries: true }])(
  "shows Watched's filled eye at full strength in the touch menu for %j",
  async (lock) => {
    const { mark } = await openTouchMenu({
      record: createMockUserMovieData({
        tmdb_id: 550,
        user_watched: true,
        ...lock,
      }),
    });
    const watched = mark("Watched");
    expect(watched).toBeChecked();
    expect(watched).toHaveAttribute("aria-disabled", "true");
    expect(watched).toContainHTML(renderToStaticMarkup(<RiEyeFill />));
    expect(getComputedStyle(watched).opacity).toBe("1");
  },
);
