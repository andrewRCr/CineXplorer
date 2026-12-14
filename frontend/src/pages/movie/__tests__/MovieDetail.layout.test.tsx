import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { act, screen, waitFor, within } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { mockViewport } from "@tests/helpers/viewport";
import { server } from "@tests/mocks/server";
import {
  createMockMovieDetail,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { toaster } from "@/components/core/chakra/toaster";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import useAuthContext from "@/hooks/auth/useAuthContext";
import MovieDetail from "@/pages/movie/MovieDetail";
import { setAuthTokens } from "@/utilities/tokenUtils";

const tagline = "Mischief. Mayhem. Soap.";
const overview = "An insomniac office worker meets a soap maker. "
  .repeat(6)
  .trim();
const movie = createMockMovieDetail({
  tmdb_id: 550,
  title: "Fight Club",
  tagline,
  overview,
  genres: [{ id: 18, name: "Drama" }],
  cast: [{ id: 1, name: "Actor", character: "Detective" }],
  crew: [{ id: 2, name: "Director", job: "Director" }],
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
const watched = () => screen.getByRole("button", { name: "Watched" });
const panel = () => within(screen.getByRole("region", { name: "Your film" }));
const moreOnTmdb = () =>
  screen.getByRole("link", { name: "More on TMDB, opens TMDB in a new tab" });

function Session() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}

async function show(width: number, signedIn = true) {
  const viewport = mockViewport(width, 900);
  if (signedIn) setAuthTokens(token());
  server.use(
    http.get(movieUrl, () =>
      HttpResponse.json({
        ...movie,
        user_movie_data: signedIn ? record : null,
      }),
    ),
    http.get(`${trackingUrl}/entries`, () =>
      HttpResponse.json({ record, entries: [entry] }),
    ),
  );
  renderWithRoute(
    "/movie/:id",
    <AuthContextProvider>
      <EntryDialogHost>
        <Session />
        <MovieDetail />
      </EntryDialogHost>
    </AuthContextProvider>,
    { initialRoute: `/movie/${movie.tmdb_id}` },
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

it.each([
  {
    width: 1280,
    header: ["genre", "score", "credits"],
  },
  {
    width: 800,
    header: ["genre", "score", "credits"],
  },
  {
    width: 390,
    header: ["score", "genre", "credits"],
  },
])(
  "puts the film parts in document order at $width px",
  async ({ width, header }) => {
    await show(width);
    const log = await screen.findByRole("region", { name: "Your log" });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("region", { name: "Your film" })).toHaveLength(
      1,
    );
    const parts = {
      back: screen.getByRole("link", { name: "Back to Results" }),
      poster: screen.getByRole("img", { name: `Poster for ${movie.title}` }),
      title: screen.getByRole("heading", { name: movie.title, level: 1 }),
      year: screen.getByText("2024", { exact: true }),
      runtime: screen.getByText("2h 0m", { exact: true }),
      certificate: screen.getByText("PG-13", { exact: true }),
      genre: screen.getByText("Drama", { exact: true }),
      score: screen.getByText("8.2", { exact: true }),
      credits:
        width === 1280
          ? screen.getByText("Director", { selector: "dt", exact: true })
          : screen.getByText(/^Directed by/),
      actions: screen.getByRole("region", { name: "Your film" }),
      tagline: screen.getByText(tagline),
      overview: screen.getByText(overview),
      facts: screen.getByText("Released", { exact: true }),
      cast: screen.getByRole("region", { name: "Cast" }),
      crew: screen.getByRole("region", { name: "Crew" }),
      log,
    };

    const names = new Map<Element, string>(
      Object.entries(parts).map(([name, element]) => [element, name]),
    );
    // eslint-disable-next-line testing-library/no-node-access
    const elements = [...document.body.querySelectorAll("*")];
    const inDocumentOrder = elements.flatMap(
      (element) => names.get(element) ?? [],
    );
    expect(inDocumentOrder).toEqual([
      "back",
      "poster",
      "title",
      "year",
      "runtime",
      "certificate",
      ...header,
      "tagline",
      "overview",
      "actions",
      "facts",
      "cast",
      "crew",
      "log",
    ]);
    expect(
      screen.queryByRole("heading", { name: "Overview" }),
    ).not.toBeInTheDocument();
  },
);

const desktopCrossings = [
  { from: 1280, to: 800 },
  { from: 800, to: 1280 },
] as const;

describe.each([
  ...desktopCrossings,
  { from: 390, to: 800 },
  { from: 800, to: 390 },
])("resizing from $from to $to px", ({ from, to }) => {
  it("keeps focus on More on TMDB", async () => {
    const { resize } = await show(from);
    const link = moreOnTmdb();
    act(() => link.focus());
    expect(link).toHaveFocus();

    resize(to, 900);

    expect(moreOnTmdb()).toHaveFocus();
  });

  it("keeps an opened overview expanded", async () => {
    const lineHeight = 24;
    const getComputedStyle = window.getComputedStyle;
    vi.stubGlobal("getComputedStyle", (element: Element) => {
      const style = getComputedStyle(element);
      if (element.textContent === overview) {
        Object.defineProperty(style, "lineHeight", {
          value: `${lineHeight}px`,
        });
      }
      return style;
    });
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
      function (this: Element) {
        return this.textContent === overview ? 5 * lineHeight : 0;
      },
    );
    const { resize } = await show(from);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Read more" }));
    expect(
      screen.getByRole("button", { name: "Show less", expanded: true }),
    ).toBeVisible();

    resize(to, 900);

    expect(
      screen.getByRole("button", { name: "Show less", expanded: true }),
    ).toBeVisible();
  });
});

describe.each(desktopCrossings)("$from to $to px", ({ from, to }) => {
  it("keeps focus on Watched", async () => {
    const { resize } = await show(from);
    const mark = watched();
    act(() => mark.focus());
    expect(mark).toHaveFocus();

    resize(to, 900);

    expect(mark).toHaveFocus();
  });

  it("keeps the locked Watched note visible", async () => {
    const { resize } = await show(from);
    await userEvent.setup().click(watched());
    const note =
      "Watched stays on while this film has your rating or any entries.";
    expect(panel().getByRole("status")).toHaveTextContent(note);

    resize(to, 900);

    expect(panel().queryByRole("status")).toHaveTextContent(note);
  });

  it("keeps the sign-in note visible", async () => {
    const { resize } = await show(from, false);
    await userEvent.setup().click(watched());
    expect(panel().getByRole("link", { name: "Sign in" })).toBeVisible();

    resize(to, 900);

    expect(panel().queryByRole("link", { name: "Sign in" })).toBeVisible();
  });

  it("saves a pending keyboard rating once", async () => {
    const requests: unknown[] = [];
    server.use(
      http.patch(trackingUrl, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(
          mockMovieSave({ ...record, user_rating: 9 }, record),
        );
      }),
    );
    const { resize } = await show(from);
    // testing library detects fake timers through the Jest API
    vi.stubGlobal("jest", vi);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const user = userEvent.setup({
      advanceTimers: vi.advanceTimersByTimeAsync,
    });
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
    expect(rating.getByRole("radio", { checked: true })).toHaveAccessibleName(
      "4.5 stars",
    );
    await act(async () => vi.advanceTimersByTimeAsync(499));
    expect(requests).toHaveLength(0);

    resize(to, 900);

    await act(async () => vi.advanceTimersByTimeAsync(501));
    await waitFor(() =>
      expect(requests).toEqual([
        {
          user_rating: 9,
          press: true,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      ]),
    );
  });

  it("returns dialog focus to the same Review or log button", async () => {
    const { resize } = await show(from);
    const user = userEvent.setup();
    const review = panel().getByRole("button", { name: "Review or log" });
    await user.click(review);
    const dialog = await screen.findByRole("dialog", {
      name: "Review or log",
    });

    resize(to, 900);

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(review).toHaveFocus());
  });
});
