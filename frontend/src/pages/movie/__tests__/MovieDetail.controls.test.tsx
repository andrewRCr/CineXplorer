import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import type { SystemContext } from "@chakra-ui/react";
import { renderToStaticMarkup } from "react-dom/server";
import { LuChevronDown } from "react-icons/lu";
import { markIcons } from "@/components/movie/markIcons";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { mockViewport } from "@tests/helpers/viewport";
import { expectResolvedColor, styleSystem } from "@tests/helpers/theme-styles";
import { server } from "@tests/mocks/server";
import {
  createMockMovieDetail,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import useAuthContext from "@/hooks/auth/useAuthContext";
import MovieDetail from "@/pages/movie/MovieDetail";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { isRecord } from "@/utilities/typeGuards";

const movie = createMockMovieDetail({
  tmdb_id: 550,
  title: "Fight Club",
});
const entry = {
  id: 8,
  tmdb_id: movie.tmdb_id,
  watched_on: "2026-11-14",
  rating: 7,
  review: "A private film log",
  rewatch: false,
};
const record = createMockUserMovieData({
  tmdb_id: movie.tmdb_id,
  user_watched: true,
  user_rating: entry.rating,
  has_entries: true,
  last_logged_on: entry.watched_on,
});
const movieUrl = `${apiBaseUrl}/movies/${movie.tmdb_id}`;
const trackingUrl = `${apiBaseUrl}/user-movie-data/${movie.tmdb_id}`;
const idleName = "Mark, rate or log";
const summaryName = /^(Your film:|Mark, rate or log$)/;
const lockNote = /films stay watched/;
const trigger = () => screen.getByRole("button", { name: summaryName });
const popUp = () => screen.queryByRole("dialog", { name: "Your film" });
const watched = () => screen.getByRole("button", { name: "Watched" });
const review = () => screen.getByRole("button", { name: "Review or log" });

function Session() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}

async function show(
  width: number,
  data = record,
  signedIn = true,
  touch = false,
  system?: SystemContext,
) {
  const viewport = mockViewport(width, 900, touch);
  if (signedIn) setAuthTokens(token());
  server.use(
    http.get(movieUrl, () =>
      HttpResponse.json({
        ...movie,
        user_movie_data: signedIn ? data : null,
      }),
    ),
    http.get(`${trackingUrl}/entries`, () =>
      HttpResponse.json({
        record: data,
        entries: data.has_entries ? [entry] : [],
      }),
    ),
  );
  renderWithRoute(
    "/movie/:id",
    <AuthContextProvider>
      <EntryDialogHost>
        <Session />
        <MovieDetail />
        <Toaster />
      </EntryDialogHost>
    </AuthContextProvider>,
    { initialRoute: `/movie/${movie.tmdb_id}`, system },
  );
  await screen.findByRole("heading", { name: movie.title, level: 1 });
  await waitFor(() =>
    expect(screen.getByRole("status", { name: "Session" })).toHaveTextContent(
      signedIn ? "authenticated" : "anonymous",
    ),
  );
  return viewport;
}

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  act(() => toaster.remove());
});

async function openControls(user: ReturnType<typeof userEvent.setup>) {
  expect(screen.queryByRole("button", { name: summaryName })).toBeVisible();
  await user.click(trigger());
  expect(popUp()).toBeVisible();
  return screen.getByRole("dialog", { name: "Your film" });
}

it.each([
  [7, "3½ stars"],
  [8, "4 stars"],
  [2, "1 star"],
  [1, "½ star"],
])(
  "shows the marks and rating of %i on the closed button",
  async (rating, stars) => {
    await show(390, {
      ...record,
      user_liked: true,
      user_on_watchlist: true,
      user_rating: rating,
    });
    const button = screen.queryByRole("button", {
      name: `Your film: watched, liked, on watchlist, rated ${stars}`,
      expanded: false,
    });
    expect(button).toBeVisible();
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    for (const { on: Icon } of Object.values(markIcons)) {
      expect(button).toContainHTML(
        renderToStaticMarkup(<Icon aria-hidden="true" />),
      );
    }
    expect(button).toContainHTML(
      renderToStaticMarkup(<LuChevronDown aria-hidden="true" />),
    );
    expect(trigger()).not.toHaveTextContent(idleName);
    expect(
      within(trigger()).getByRole("img", {
        name: `Rated ${rating / 2} out of 5 stars`,
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "Your film" }),
    ).not.toBeInTheDocument();
  },
);

it.each([true, false])(
  "shows the invitation when there are no visible marks (signed in: %s)",
  async (signedIn) => {
    await show(
      800,
      createMockUserMovieData({ tmdb_id: movie.tmdb_id }),
      signedIn,
    );
    const button = screen.queryByRole("button", {
      name: idleName,
      expanded: false,
    });
    expect(button).toBeVisible();
    expect(button).toHaveTextContent(idleName);
  },
);

describe.each([390, 800])("controls at %i px", (width) => {
  it("opens the film controls, focuses Watched and stays open when marking", async () => {
    await show(width);
    server.use(
      http.patch(trackingUrl, () =>
        HttpResponse.json(
          mockMovieSave({ ...record, user_on_watchlist: true }, record),
        ),
      ),
    );
    const user = userEvent.setup();
    const button = screen.queryByRole("button", { name: summaryName });
    const controls = within(await openControls(user));
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(controls.getByText(movie.title)).toBeVisible();
    expect(controls.getByText("2024")).toBeVisible();
    const firstMark = controls.getByRole("button", { name: "Watched" });
    await waitFor(() => expect(firstMark).toHaveFocus());
    await user.click(firstMark);
    // its words are there for screen readers all along, as the mark's description
    expect(controls.getAllByText(lockNote)).toHaveLength(2);
    expect(controls.getByRole("button", { name: "Like" })).toBeVisible();
    expect(
      controls.getByRole("button", { name: "Review or log" }),
    ).toHaveTextContent("Log");
    expect(
      controls.getByRole("radiogroup", { name: "Your rating" }),
    ).toBeVisible();
    await user.click(
      controls.getByRole("button", { name: "Watchlist", pressed: false }),
    );
    expect(
      await controls.findByRole("button", { name: "Watchlist", pressed: true }),
    ).toBeVisible();
    expect(
      await screen.findByText("Added to watchlist.", { exact: true }),
    ).toBeInTheDocument();
    expect(popUp()).toBeVisible();
  });

  it("opens Log with focus inside it and returns to the controls button", async () => {
    await show(width);
    const user = userEvent.setup();
    const button = screen.queryByRole("button", { name: summaryName });
    const controls = within(await openControls(user));
    await user.click(controls.getByRole("button", { name: "Review or log" }));
    const dialog = await activeLogDialog();
    expect(popUp()).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("saves a waiting rating once on Escape and returns focus", async () => {
    const requests = captureRating();
    await show(width);
    const user = userEvent.setup();
    const button = screen.queryByRole("button", { name: summaryName });
    await openControls(user);
    const keyboard = await previewRating(requests);
    await keyboard.keyboard("{Escape}");
    await expectSavedOnce(requests);
    await waitFor(() => expect(popUp()).not.toBeInTheDocument());
    await waitFor(() => expect(button).toHaveFocus());
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("draws the open controls' stars at full strength when signed out", async () => {
    await show(width, record, false);
    const controls = within(await openControls(userEvent.setup()));
    expect(
      getComputedStyle(
        controls.getByRole("radiogroup", { name: "Your rating" }),
      ).opacity,
    ).toBe("1");
  });

  it("draws the open controls' empty stars in the overlay's strong border", async () => {
    // the two border roles differ in dark mode, and the pop-up renders outside the page's tree
    document.documentElement.classList.add("dark");
    onTestFinished(() => document.documentElement.classList.remove("dark"));
    await show(width, record, true, false, styleSystem);
    const controls = within(await openControls(userEvent.setup()));
    const [star] = controls.getAllByRole("radio");
    // the star's unfilled shape has no role of its own
    // eslint-disable-next-line testing-library/no-node-access
    const empty = star?.querySelector<HTMLElement>("[data-bg]");
    if (!empty) throw new Error("Expected the star's unfilled shape");
    expectResolvedColor(
      empty,
      "color",
      "var(--chakra-colors-border-strong-02)",
    );
  });

  it("offers sign-in in the open controls when a signed-out visitor marks the film", async () => {
    await show(width, record, false);
    const user = userEvent.setup();
    const controls = within(await openControls(user));
    await user.click(controls.getByRole("button", { name: "Watchlist" }));
    expect(controls.getByRole("link", { name: "Sign in" })).toBeVisible();
  });
});

it("closes the menu when pressing its open button", async () => {
  await show(800);
  const user = userEvent.setup();
  await openControls(user);
  await user.click(trigger());
  await waitFor(() => expect(popUp()).not.toBeInTheDocument());
  expect(trigger()).toHaveAttribute("aria-expanded", "false");
  expect(trigger()).toHaveFocus();
});

it("closes the sheet with its Close button and returns focus", async () => {
  await show(390);
  const user = userEvent.setup();
  const controls = within(await openControls(user));
  await user.click(controls.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(popUp()).not.toBeInTheDocument());
  await waitFor(() => expect(trigger()).toHaveFocus());
});

it("closes the menu on an outside press and returns focus", async () => {
  await show(800);
  const user = userEvent.setup();
  await openControls(user);
  // the outside-press listener attaches after the opening frame
  await act(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => setTimeout(resolve, 0)),
    );
  });
  await user.click(
    screen.getByRole("heading", { name: movie.title, level: 1 }),
  );
  await waitFor(() => expect(popUp()).not.toBeInTheDocument());
  await waitFor(() => expect(trigger()).toHaveFocus());
});

function captureRating() {
  const requests: unknown[] = [];
  server.use(
    http.patch(trackingUrl, async ({ request }) => {
      const body: unknown = await request.json();
      requests.push(body);
      if (
        !isRecord(body) ||
        !(body.user_rating === null || typeof body.user_rating === "number")
      )
        return HttpResponse.json({ detail: "Invalid rating" }, { status: 422 });
      return HttpResponse.json(
        mockMovieSave({ ...record, user_rating: body.user_rating }, record),
      );
    }),
  );
  return requests;
}

async function previewRating(requests: unknown[]) {
  // testing library detects fake timers through the Jest API
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync });
  const rating = within(
    screen.getByRole("radiogroup", { name: "Your rating" }),
  );
  const selected = rating.getByRole("radio", {
    name: "3.5 stars",
    checked: true,
  });
  act(() => selected.focus());
  await act(async () => vi.advanceTimersByTimeAsync(0));
  await user.keyboard("{ArrowRight}{ArrowRight}");
  const preview = rating.getByRole("radio", { checked: true });
  expect(preview).toHaveAccessibleName("4.5 stars");
  await expectFocusInside(
    screen.getByRole("radiogroup", { name: "Your rating" }),
  );
  await act(async () => vi.advanceTimersByTimeAsync(499));
  expect(requests).toHaveLength(0);
  return user;
}

async function expectSavedOnce(requests: unknown[], rating: number | null = 9) {
  await act(async () => vi.advanceTimersByTimeAsync(501));
  await waitFor(() =>
    expect(requests).toEqual([
      {
        user_rating: rating,
        press: true,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    ]),
  );
}

it.each([
  ["clear", "timer"],
  ["clear", "close"],
  ["clear", "crossing"],
  ["whole star", "timer"],
  ["whole star", "close"],
  ["whole star", "crossing"],
] as const)(
  "a touch press for %s replaces the waiting keyboard save before %s",
  async (press, after) => {
    const requests = captureRating();
    const { resize } = await show(390, record, true, true);
    const dialog = await openControls(userEvent.setup());
    const user = await previewRating(requests);
    const selected = within(dialog).getByRole("radio", {
      name: "4.5 stars",
      checked: true,
    });
    vi.spyOn(selected, "getBoundingClientRect").mockReturnValue(
      new DOMRect(80, 80, 48, 48),
    );
    const other = within(dialog).getByRole("radio", { name: "2 stars" });
    vi.spyOn(other, "getBoundingClientRect").mockReturnValue(
      new DOMRect(80, 80, 48, 48),
    );
    await act(async () => {
      other.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerType: "touch",
          clientX: 92,
        }),
      );
    });

    fireEvent.click(selected, {
      detail: press === "clear" ? 1 : 0,
      clientX: 92,
    });
    if (after === "close")
      await user.click(within(dialog).getByRole("button", { name: "Close" }));
    if (after === "crossing") resize(1280, 900);

    await expectSavedOnce(requests, press === "clear" ? null : 10);
    if (after !== "timer") expect(popUp()).not.toBeInTheDocument();
  },
);

it.each([
  [390, 800],
  [800, 390],
  [800, 1280],
  [1280, 800],
])(
  "saves a waiting rating once and moves focus when crossing from %i to %i px",
  async (from, to) => {
    const requests = captureRating();
    const { resize } = await show(from);
    const button = screen.queryByRole("button", { name: summaryName });
    if (from < 1024) await openControls(userEvent.setup());
    await previewRating(requests);

    resize(to, 900);

    await expectSavedOnce(requests);
    expect(popUp()).not.toBeInTheDocument();
    await waitFor(() =>
      expect(to >= 1024 ? watched() : trigger()).toHaveFocus(),
    );
    if (from < 1024 && to < 1024) expect(trigger()).toBe(button);
  },
);

it.each([true, false])(
  "closes the open panel note on a crossing (signed in: %s)",
  async (signedIn) => {
    const { resize } = await show(1280, record, signedIn);
    const user = userEvent.setup();
    await user.click(watched());
    const note = signedIn
      ? within(screen.getByRole("region", { name: "Your film" })).getAllByText(
          lockNote,
        )[1]
      : screen.getByRole("link", { name: "Sign in" });
    expect(note).toBeVisible();

    resize(800, 900);

    expect(note).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: summaryName })).toHaveFocus();
    const controls = within(await openControls(user));
    expect(controls.queryAllByText(lockNote)).toHaveLength(signedIn ? 1 : 0);
    expect(controls.queryByText(/^Sign in to/)).not.toBeInTheDocument();
  },
);

it("moves focus from the closed button to the panel's first mark", async () => {
  const { resize } = await show(800);
  expect(screen.queryByRole("button", { name: summaryName })).toBeVisible();
  act(() => trigger().focus());

  resize(1280, 900);

  expect(watched()).toHaveFocus();
});

async function activeLogDialog(name = "Review or log") {
  const dialog = await screen.findByRole("dialog", { name });
  await expectFocusInside(dialog);
  return dialog;
}

async function expectFocusInside(dialog: HTMLElement) {
  await waitFor(() => {
    // eslint-disable-next-line testing-library/no-node-access
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
}

it.each([
  ["panel", 1280, 800],
  ["pop-up", 800, 1280],
  ["Edit", 800, 1280],
  ["Edit", 1280, 800],
] as const)(
  "keeps Log open from %s across %i to %i px and resolves its focus return",
  async (opener, from, to) => {
    const { resize } = await show(from);
    const user = userEvent.setup();
    const edit =
      opener === "Edit"
        ? await screen.findByRole("button", {
            name: "Edit entry 1, Nov 14, 2026",
          })
        : null;
    if (opener === "pop-up") await openControls(user);
    await user.click(edit ?? review());
    const dialog = await activeLogDialog(edit ? "Edit entry" : "Review or log");
    // eslint-disable-next-line testing-library/no-node-access
    const focused = document.activeElement;

    resize(to, 900);

    expect(dialog).toBeVisible();
    expect(focused).toHaveFocus();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        edit ??
          (to >= 1024
            ? review()
            : screen.queryByRole("button", { name: summaryName })),
      ).toHaveFocus(),
    );
  },
);

it.each([
  ["panel", 1280, 800],
  ["pop-up", 800, 1280],
] as const)(
  "brings the controls into view as Log from the %s returns focus to them across %i to %i px",
  async (opener, from, to) => {
    const { resize } = await show(from);
    const user = userEvent.setup();
    if (opener === "pop-up") await openControls(user);
    await user.click(review());
    const dialog = await activeLogDialog("Review or log");

    resize(to, 900);
    // the open dialog hides the page from the accessibility tree
    const controls = screen.getByRole("button", {
      name: to >= 1024 ? "Review or log" : summaryName,
      hidden: true,
    });
    const reveal = vi.spyOn(controls, "scrollIntoView");
    // the page has carried the controls below the window
    vi.spyOn(controls, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ y: 1000, height: 48, width: 200 }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Close" }));

    await waitFor(() => expect(controls).toHaveFocus());
    await waitFor(() =>
      expect(reveal).toHaveBeenCalledWith({ block: "nearest" }),
    );
  },
);

it.each([1280, 800])(
  "returns focus to the controls after deleting the only entry at %i px",
  async (width) => {
    const updated = { ...record, has_entries: false, last_logged_on: null };
    let deleted = false;
    server.use(
      http.delete(`${trackingUrl}/entries/${entry.id}`, () => {
        deleted = true;
        return HttpResponse.json({ entry, record: updated });
      }),
    );
    await show(width);
    server.use(
      http.get(`${trackingUrl}/entries`, () =>
        HttpResponse.json(
          deleted
            ? { entries: [], record: updated }
            : { entries: [entry], record },
        ),
      ),
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", {
        name: "Delete entry 1, Nov 14, 2026",
      }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete this entry?",
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Your log" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        width >= 1024
          ? review()
          : screen.queryByRole("button", { name: summaryName }),
      ).toHaveFocus(),
    );
  },
);
