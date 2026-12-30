import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  RiBookmarkFill,
  RiBookmarkLine,
  RiEyeFill,
  RiEyeLine,
  RiHeart3Fill,
  RiHeart3Line,
} from "react-icons/ri";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
} from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import {
  act,
  fireEvent,
  screen,
  within,
  waitFor,
} from "@tests/helpers/test-renderer";
import {
  authHandlers,
  clearBrowserAuth,
  startedDemo,
  token,
} from "@tests/helpers/auth";
import { server } from "@tests/mocks/server";
import {
  mockMovieSave,
  createMockMovieDetail,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { isRecord } from "@/utilities/typeGuards";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { connectAnnouncer } from "@/lib/announcer";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { gate } from "@tests/helpers/web-locks";
import { mockViewport } from "@tests/helpers/viewport";
import { FilmPanel } from "../FilmPanel";

const film = createMockMovieDetail({
  tmdb_id: 550,
  title: "The film",
  user_movie_data: null,
});
/** what a press on a mark tells someone signed out */
const signInNote =
  "Sign in to mark films watched, rate and log them, and keep a watchlist. Sign in or try the demo.";
/** collect what screen readers are told from here on */
function hear() {
  const announced: string[] = [];
  onTestFinished(
    connectAnnouncer((message) => {
      // an empty one takes back the last
      if (message) announced.push(message);
    }),
  );
  return announced;
}
function Session() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}
function show(children: ReactNode) {
  return renderWithRoute(
    "/movie/:id",
    <AuthContextProvider>
      <EntryDialogHost>
        <Session />
        {children}
      </EntryDialogHost>
    </AuthContextProvider>,
    { initialRoute: "/movie/550?from=watchlist" },
  );
}
async function openControls(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole("button", { name: /^(Your film:|Mark, rate or log$)/ }),
  );
  return screen.findByRole("dialog", { name: "Your film" });
}

beforeEach(() => {
  mockViewport(390, 900);
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/550/entries`, () =>
      HttpResponse.json({
        record: createMockUserMovieData({ tmdb_id: 550 }),
        entries: [],
      }),
    ),
  );
});

it("names the film controls without a heading", () => {
  mockViewport(1280, 900);
  show(<FilmPanel movie={film} />);
  const panel = screen.getByRole("region", { name: "Your film" });
  expect(within(panel).queryByRole("heading")).not.toBeInTheDocument();
});

const icons = {
  Watched: { off: <RiEyeLine />, on: <RiEyeFill /> },
  Like: { off: <RiHeart3Line />, on: <RiHeart3Fill /> },
  Watchlist: { off: <RiBookmarkLine />, on: <RiBookmarkFill /> },
};

describe.each([390, 1280])("the marks at %i px", (width) => {
  it.each([
    ["Watched", "user_watched", false],
    ["Like", "user_liked", false],
    ["Watchlist", "user_on_watchlist", false],
    ["Watched", "user_watched", true],
    ["Like", "user_liked", true],
    ["Watchlist", "user_on_watchlist", true],
  ] as const)(
    "saves the opposite %s state from Your film (%s initially %s)",
    async (name, field, initial) => {
      mockViewport(width, 900);
      const requests: unknown[] = [];
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
          requests.push(await request.json());
          return HttpResponse.json(
            mockMovieSave(
              createMockUserMovieData({
                tmdb_id: 550,
                [field]: !initial,
                user_watched:
                  field === "user_liked" ||
                  (field === "user_watched" && !initial),
              }),
              {
                [field]: initial,
                user_watched: field !== "user_on_watchlist" && initial,
              },
            ),
          );
        }),
      );
      show(
        <FilmPanel
          movie={{
            ...film,
            user_movie_data: createMockUserMovieData({
              tmdb_id: 550,
              [field]: initial,
              user_watched: field !== "user_on_watchlist" && initial,
            }),
          }}
        />,
      );
      const user = userEvent.setup();
      const panel =
        width < 1024
          ? await openControls(user)
          : screen.getByRole("region", { name: "Your film" });
      const control = within(panel).getByRole("button", { name });
      await waitFor(() => expect(control).not.toHaveAttribute("aria-disabled"));
      expect(control).toHaveAttribute("aria-pressed", String(initial));
      expect(control).toContainHTML(
        renderToStaticMarkup(icons[name][initial ? "on" : "off"]),
      );
      await user.click(control);
      await waitFor(() =>
        expect(requests).toEqual([
          {
            [field]: !initial,
            press: true,
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        ]),
      );
      expect(control).toHaveAttribute("aria-pressed", String(!initial));
      expect(control).toContainHTML(
        renderToStaticMarkup(icons[name][initial ? "off" : "on"]),
      );
    },
  );
});

describe.each([
  { form: "the phone's sheet", width: 390 },
  { form: "the tablet's pop-up", width: 800 },
  { form: "the desktop panel", width: 1280 },
])("Next Up in $form", ({ width }) => {
  it.each([
    {
      film: "in no list",
      marks: {},
      name: "Add to Next Up",
      after: "Move out of Next Up",
    },
    {
      film: "in Next Up",
      marks: { user_on_watchlist: true, user_next_up: true },
      name: "Move out of Next Up",
      after: "Add to Next Up",
    },
  ])(
    'says "$name" for a film $film, and "$after" once pressed',
    async ({ marks, name, after }) => {
      mockViewport(width, 900);
      const record = createMockUserMovieData({ tmdb_id: 550, ...marks });
      const user_next_up = !record.user_next_up;
      const requests: unknown[] = [];
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
          requests.push(await request.json());
          return HttpResponse.json(
            mockMovieSave(
              { ...record, user_on_watchlist: true, user_next_up },
              record,
            ),
          );
        }),
      );
      show(<FilmPanel movie={{ ...film, user_movie_data: record }} />);
      const user = userEvent.setup();
      const panel =
        width < 1024
          ? await openControls(user)
          : screen.getByRole("region", { name: "Your film" });
      const control = within(panel).getByRole("button", { name: /Next Up/ });
      expect(control).toHaveAccessibleName(name);
      await waitFor(() => expect(control).not.toHaveAttribute("aria-disabled"));
      const marksRow = within(panel).getByRole("button", { name: "Watchlist" });
      const stars = within(panel).getByRole("radiogroup");
      expect(marksRow.compareDocumentPosition(control)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(control.compareDocumentPosition(stars)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      await user.click(control);
      await waitFor(() => expect(control).toHaveAccessibleName(after));
      await waitFor(() =>
        expect(requests).toEqual([
          {
            user_next_up,
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        ]),
      );
      await waitFor(() =>
        expect(marksRow).toHaveAttribute("aria-pressed", "true"),
      );
      expect(control).toHaveAccessibleName(after);
      expect(control).toHaveFocus();
      expect(panel).toBeVisible();
    },
  );

  it("explains sign-in when it is pressed signed out", async () => {
    clearBrowserAuth();
    mockViewport(width, 900);
    show(<FilmPanel movie={film} />);
    await waitFor(() =>
      expect(screen.getByLabelText("Session")).toHaveTextContent("anonymous"),
    );
    const user = userEvent.setup();
    const panel =
      width < 1024
        ? await openControls(user)
        : screen.getByRole("region", { name: "Your film" });
    const control = within(panel).getByRole("button", {
      name: "Add to Next Up",
    });
    expect(control).toHaveAttribute("aria-disabled", "true");
    const announced = hear();
    await user.click(control);
    expect(within(panel).getByText(/^Sign in to mark/)).toBeVisible();
    expect(announced).toEqual([signInNote]);
    // each press that does nothing says why
    await user.click(control);
    expect(announced).toEqual([signInNote, signInNote]);
    expect(control).toHaveAccessibleName("Add to Next Up");
  });
});

afterEach(() => act(() => toaster.remove()));

it("pressing Watchlist again puts the film back in the watchlist and Next Up", async () => {
  mockViewport(1280, 900);
  const marked = createMockUserMovieData({
    tmdb_id: 550,
    user_on_watchlist: true,
    user_next_up: true,
  });
  const removed = createMockUserMovieData({ tmdb_id: 550 });
  const requests: unknown[] = [];
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
      const body: unknown = await request.json();
      const previous = requests[0];
      requests.push(body);
      if (requests.length === 1)
        return HttpResponse.json(mockMovieSave(removed, marked));
      if (
        isRecord(previous) &&
        previous.press === true &&
        previous.user_on_watchlist === false &&
        isRecord(body) &&
        body.press === true &&
        body.user_on_watchlist === true
      )
        return HttpResponse.json({
          ...mockMovieSave(marked, removed),
          reversed: true,
        });
      return HttpResponse.json(
        mockMovieSave({ ...removed, user_on_watchlist: true }, removed),
      );
    }),
  );
  show(
    <>
      <FilmPanel movie={{ ...film, user_movie_data: marked }} />
      <Toaster />
    </>,
  );
  const user = userEvent.setup();
  const watchlist = screen.getByRole("button", { name: "Watchlist" });
  await user.click(watchlist);
  const removal = await screen.findByRole("status", {
    name: "Removed from watchlist.",
  });
  expect(
    within(removal).getByRole("button", { name: "Undo, The film" }),
  ).toBeInTheDocument();
  await user.click(watchlist);
  const reversal = await screen.findByRole("status", {
    name: "Added to watchlist.",
  });
  expect(reversal).toHaveAccessibleDescription("Back in Next Up.");
  expect(
    within(reversal).getByRole("button", { name: "Don't restore" }),
  ).toBeInTheDocument();
  expect(watchlist).toHaveAttribute("aria-pressed", "true");
  const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  expect(requests).toEqual([
    { user_on_watchlist: false, press: true, time_zone },
    { user_on_watchlist: true, press: true, time_zone },
  ]);
});

it("opens Review or log on the fixed film with Watched on off", async () => {
  show(<FilmPanel movie={film} />);
  const user = userEvent.setup();
  const panel = await openControls(user);
  await user.click(
    within(panel).getByRole("button", { name: "Review or log" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Review or log" });
  expect(within(dialog).getByText("The film")).toBeVisible();
  expect(
    within(dialog).queryByRole("button", { name: "Change" }),
  ).not.toBeInTheDocument();
  expect(
    within(dialog).getByRole("switch", { name: "Watched on" }),
  ).not.toBeChecked();
});

it.each([{ user_rating: 7 }, { has_entries: true }])(
  "explains the Watched lock without saving for %j",
  async (lock) => {
    let writes = 0;
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, () => {
        writes++;
        return HttpResponse.json(mockMovieSave(createMockUserMovieData()));
      }),
    );
    show(
      <FilmPanel
        movie={{
          ...film,
          user_movie_data: createMockUserMovieData({
            tmdb_id: 550,
            user_watched: true,
            ...lock,
          }),
        }}
      />,
    );
    const user = userEvent.setup();
    const panel = await openControls(user);
    const watched = within(panel).getByRole("button", { name: "Watched" });
    expect(watched).toContainHTML(renderToStaticMarkup(<RiEyeFill />));
    expect(getComputedStyle(watched).opacity).toBe("1");
    expect(watched).toHaveAttribute("aria-disabled", "true");
    expect(watched).toHaveAccessibleDescription(
      "Rated or logged films stay watched.",
    );
    const announced = hear();
    const reasons = () =>
      within(panel).getAllByText("Rated or logged films stay watched.");
    expect(reasons()).toHaveLength(1);
    await user.click(watched);
    expect(reasons()).toHaveLength(2);
    expect(reasons()[1]).toBeVisible();
    expect(announced).toEqual(["Rated or logged films stay watched."]);
    expect(writes).toBe(0);
  },
);

it("says a film is watched while its first rating is still being saved", async () => {
  const held = gate();
  const saves: string[] = [];
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/550`, async () => {
      saves.push("asked");
      await held.wait;
      saves.push("answered");
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({
            tmdb_id: 550,
            user_watched: true,
            user_rating: 6,
          }),
        ),
      );
    }),
  );
  const view = show(<FilmPanel movie={film} />);
  try {
    await waitFor(() =>
      expect(screen.getByLabelText("Session")).toHaveTextContent(
        "authenticated",
      ),
    );
    const user = userEvent.setup();
    const panel = await openControls(user);
    const watched = within(panel).getByRole("button", { name: "Watched" });
    expect(watched).toHaveAttribute("aria-pressed", "false");
    await user.click(within(panel).getByRole("radio", { name: "3 stars" }));
    await waitFor(() =>
      expect(watched).toHaveAttribute("aria-disabled", "true"),
    );
    expect(watched).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(panel).not.toBeInTheDocument());
    expect(
      screen.getByRole("button", { name: "Your film: watched, rated 3 stars" }),
    ).toBeVisible();
    // the save ends with this test
    await waitFor(() => expect(saves).toEqual(["asked"]));
    held.release();
    await waitFor(() => expect(saves).toEqual(["asked", "answered"]));
  } finally {
    held.release();
    view.unmount();
  }
});

it.each(["anonymous", "resolving"])(
  "keeps writes inert while %s and explains sign-in only when anonymous",
  async (status) => {
    clearBrowserAuth();
    const held = gate();
    let writes = 0;
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, () => {
        writes++;
        return HttpResponse.json(mockMovieSave(createMockUserMovieData()));
      }),
    );
    if (status === "resolving")
      server.use(
        http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
          await held.wait;
          return HttpResponse.json({ status: 401 }, { status: 401 });
        }),
      );
    const view = show(<FilmPanel movie={film} />);
    try {
      await waitFor(() =>
        expect(screen.getByLabelText("Session")).toHaveTextContent(status),
      );
      const user = userEvent.setup();
      const panel = await openControls(user);
      expect(within(panel).queryByText(/^Sign in to/)).not.toBeInTheDocument();
      for (const name of [
        "Watched",
        "Like",
        "Watchlist",
        "Add to Next Up",
        "Review or log",
      ]) {
        const control = within(panel).getByRole("button", { name });
        expect(control).toHaveAttribute("aria-disabled", "true");
        await user.click(control);
      }
      expect(writes).toBe(0);
      expect(screen.getAllByRole("dialog")).toEqual([panel]);
      if (status === "anonymous") {
        expect(within(panel).getByText(/^Sign in to/)).toHaveTextContent(
          "Sign in to mark films watched, rate and log them, and keep a watchlist.",
        );
        expect(
          within(panel).getByRole("link", { name: "Sign in" }),
        ).toHaveAttribute(
          "href",
          "/login?next=%2Fmovie%2F550%3Ffrom%3Dwatchlist",
        );
      } else
        expect(
          within(panel).queryByText(/^Sign in to/),
        ).not.toBeInTheDocument();
    } finally {
      held.release();
      view.unmount();
    }
  },
);

describe.each([
  { form: "the phone's sheet", width: 390 },
  { form: "the tablet's pop-up", width: 800 },
  { form: "the desktop panel", width: 1280 },
])("the demo offered in $form", ({ width }) => {
  const started = () => HttpResponse.json(startedDemo());

  /** press a mark signed out, with the demo's answer held until it is let go */
  async function openNote(answer: () => Response = started) {
    clearBrowserAuth();
    mockViewport(width, 900);
    const held = gate();
    onTestFinished(held.release);
    const saves: unknown[] = [];
    server.use(
      http.post(`${apiBaseUrl}/demo/`, async () => {
        await held.wait;
        return answer();
      }),
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        saves.push(await request.json());
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({
              tmdb_id: 550,
              user_watched: true,
              user_rating: 8,
            }),
          ),
        );
      }),
    );
    show(
      <>
        <FilmPanel movie={film} />
        <Toaster />
      </>,
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Session")).toHaveTextContent("anonymous"),
    );
    const user = userEvent.setup();
    const panel =
      width < 1024
        ? await openControls(user)
        : screen.getByRole("region", { name: "Your film" });
    const mark = (name: string) => within(panel).getByRole("button", { name });
    const announced = hear();
    await user.click(mark("Like"));
    return {
      user,
      announced,
      panel,
      mark,
      saves,
      note: within(panel).getByText(/^Sign in to mark/),
      button: mark("try the demo"),
      answer: held.release,
    };
  }
  const signedIn = () =>
    waitFor(() =>
      expect(screen.getByLabelText("Session")).toHaveTextContent(
        "authenticated",
      ),
    );

  it("ends the note with both ways on", async () => {
    const { note, button, announced } = await openNote();
    expect(note.textContent).toBe(signInNote);
    expect(announced).toEqual([signInNote]);
    expect(within(note).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?next=%2Fmovie%2F550%3Ffrom%3Dwatchlist",
    );
    expect(note).toContainElement(button);
  });

  it("says the demo is being made, with focus still on the button", async () => {
    const { user, note, button, answer, announced } = await openNote();
    await user.click(button);
    expect(note).toHaveTextContent(/ Sign in or making your demo…$/);
    expect(button).toHaveAccessibleName("making your demo…");
    expect(announced).toEqual([signInNote, "Making your demo…"]);
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveFocus();
    // an answer left for later would reach the next test
    answer();
    await signedIn();
  });

  it("goes on to rate the film in the same controls, from Watched", async () => {
    const { user, panel, mark, saves, button, answer } = await openNote();
    const watched = mark("Watched");
    await user.click(button);
    let hadFocusAsItLeft: boolean | undefined;
    const words = new Set<string | null>();
    const leaving = new MutationObserver(() => {
      if (button.isConnected) words.add(button.textContent);
      if (!button.isConnected) hadFocusAsItLeft ??= watched.matches(":focus");
    });
    leaving.observe(panel, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    onTestFinished(() => leaving.disconnect());
    answer();

    await signedIn();
    await waitFor(() => expect(button).not.toBeInTheDocument());
    expect(hadFocusAsItLeft).toBe(true);
    // it never offers the demo again on its way out
    expect([...words]).not.toContain("try the demo");
    expect(watched).toHaveFocus();
    expect(panel).toBeVisible();
    expect(within(panel).queryByText(/^Sign in to/)).not.toBeInTheDocument();
    await user.click(within(panel).getByRole("radio", { name: "4 stars" }));
    await waitFor(() =>
      expect(saves).toEqual([
        {
          user_rating: 8,
          press: true,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      ]),
    );
    await waitFor(() =>
      expect(watched).toHaveAttribute("aria-pressed", "true"),
    );
    expect(panel).toBeVisible();
  });

  it("moves focus to Watched from the note's link too, since it goes with the note", async () => {
    const { user, note, mark, button, answer } = await openNote();
    await user.click(button);
    act(() => within(note).getByRole("link", { name: "Sign in" }).focus());
    answer();
    await signedIn();
    await waitFor(() => expect(button).not.toBeInTheDocument());
    expect(mark("Watched")).toHaveFocus();
  });

  it("moves focus to Watched after a press that doesn't focus the button, as in Safari", async () => {
    const { mark, button, answer } = await openNote();
    fireEvent.click(button);
    expect(button).toHaveFocus();
    answer();
    await signedIn();
    await waitFor(() => expect(button).not.toBeInTheDocument());
    expect(mark("Watched")).toHaveFocus();
  });

  it("leaves focus where the visitor has moved it meanwhile", async () => {
    const { user, mark, button, answer } = await openNote();
    await user.click(button);
    await user.click(mark("Watchlist"));
    answer();
    await signedIn();
    await waitFor(() => expect(button).not.toBeInTheDocument());
    expect(mark("Watchlist")).toHaveFocus();
  });

  it("says once, each time, that the demo can't start, with focus still on the button", async () => {
    const { user, panel, note, button, answer } = await openNote(() =>
      HttpResponse.json({ detail: "Refused" }, { status: 429 }),
    );
    await user.click(button);
    answer();
    const notice = { name: "The demo is busy. Try again later." };
    const first = await screen.findByRole("status", notice);
    await waitFor(() => expect(button).toHaveAccessibleName("try the demo"));
    expect(screen.getAllByRole("status", notice)).toHaveLength(1);

    // a repeat that ends the same way is heard only if the earlier notice has gone
    await user.click(button);
    await waitFor(() => expect(first).not.toBeInTheDocument());
    await screen.findByRole("status", notice);
    await waitFor(() => expect(button).toHaveAccessibleName("try the demo"));
    expect(screen.getAllByRole("status", notice)).toHaveLength(1);
    expect(note).toHaveTextContent(/ Sign in or try the demo\.$/);
    expect(button).toHaveFocus();
    expect(panel).toBeVisible();
  });

  it.runIf(width < 1024)(
    "stays closed, with focus on its button, once the visitor has closed it",
    async () => {
      const { user, panel, button, answer } = await openNote();
      await user.click(button);
      await user.keyboard("{Escape}");
      const opener = screen.getByRole("button", { name: "Mark, rate or log" });
      await waitFor(() => expect(opener).toHaveFocus());
      answer();
      await signedIn();
      expect(panel).not.toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(opener).toHaveFocus();
    },
  );
});
