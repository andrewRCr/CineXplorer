import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { it, expect, onTestFinished, vi } from "vitest";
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
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { mockViewport } from "@tests/helpers/viewport";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import {
  createMockCatalogueFilm,
  createMockMoviePage,
  createMockUserMovieData,
  mockReleaseDate,
  mockEntryCreate,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { apiBaseUrl } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { homeWatchlistQuery } from "@/lib/queries";
import type { EntryCreateInput } from "@/services/userMovieDataService";
import Home from "@/pages/home/Home";
import { homeHandlers } from "./homeFixtures";
import { movie, prepareWatchlistTests } from "./watchlistSectionTestSupport";

prepareWatchlistTests();

const still = (id: number) => ({ ...movie(id), backdrop_path: `/${id}.jpg` });

function visitHomeWatchlist(
  initial: ReturnType<typeof movie>[],
  waitForUpdate?: Promise<void>,
) {
  homeHandlers();
  let films = initial;
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, async () => {
      if (films !== initial) await waitForUpdate;
      return HttpResponse.json(createMockMoviePage(films));
    }),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({
            title: "Film 1",
            user_movie_data:
              films.find((film) => film.tmdb_id === 1)?.user_movie_data ?? null,
          }),
        ]),
      ),
    ),
    http.get(`${apiBaseUrl}/movies/upcoming`, () =>
      HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({
            tmdb_id: 948,
            title: "Opening soon",
            release_date: mockReleaseDate(7),
          }),
        ]),
      ),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AuthContextProvider>
        <EntryDialogHost>
          <Home />
          <button>Elsewhere on Home</button>
        </EntryDialogHost>
      </AuthContextProvider>
    </QueryClientProvider>,
  );
  return {
    user: userEvent.setup(),
    setFilms(next: typeof films) {
      films = next;
    },
    async refresh() {
      await act(async () => {
        await client.refetchQueries({
          queryKey: homeWatchlistQuery().queryKey,
        });
      });
    },
  };
}

const homeWatchlist = () =>
  screen.findByRole("region", { name: "Your watchlist" });
const rowCard = (region: HTMLElement, id: number) =>
  within(region).getByRole("article", { name: `Film ${id}` });
const filmLink = (region: HTMLElement, id: number) =>
  within(region).getByRole("link", {
    name: new RegExp(`(?:^|\\s)Film ${id}(?:\\s|$)`),
  });

/** Home's watchlist as the server lists it, once this film's Next Up save is answered */
function saveNextUp(id: number, nextUp: boolean, saved: () => void) {
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/${id}`, () => {
      saved();
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({
            tmdb_id: id,
            user_on_watchlist: true,
            user_next_up: nextUp,
          }),
          { user_on_watchlist: true, user_next_up: !nextUp },
        ),
      );
    }),
  );
}

it.each([
  {
    change: "joins Next Up",
    initial: [movie(1), movie(2), movie(3)],
    next: [movie(3, { nextUp: true }), movie(1), movie(2)],
    pressed: "Add Film 3 to Next Up",
    after: "Move Film 3 out of Next Up",
  },
  {
    change: "moves out of Next Up",
    initial: [movie(3, { nextUp: true }), movie(2, { nextUp: true }), movie(1)],
    next: [movie(2, { nextUp: true }), movie(1), movie(3)],
    pressed: "Move Film 3 out of Next Up",
    after: "Add Film 3 to Next Up",
  },
])(
  "keeps focus on a film's Next Up control as it $change and moves along the row",
  async ({ initial, next, pressed, after }) => {
    const home = visitHomeWatchlist(initial);
    saveNextUp(3, after.startsWith("Move"), () => home.setFilms(next));
    const region = await homeWatchlist();
    within(rowCard(region, 3)).getByRole("button", { name: pressed }).focus();
    await home.user.keyboard("{Enter}");
    await waitFor(() =>
      expect(
        within(region)
          .getAllByRole("article")
          .map((card) => card.getAttribute("aria-label")),
      ).toEqual(next.map(({ title }) => title)),
    );
    await waitFor(() =>
      expect(
        within(rowCard(region, 3)).getByRole("button", { name: after }),
      ).toHaveFocus(),
    );
  },
);

it("keeps focus on the menu button of a film added to Next Up from its menu", async () => {
  mockViewport(390, 800, true);
  const home = visitHomeWatchlist([movie(1), movie(2)]);
  saveNextUp(2, true, () =>
    home.setFilms([movie(2, { nextUp: true }), movie(1)]),
  );
  const region = await homeWatchlist();
  await home.user.click(
    within(region).getByRole("button", { name: "Actions for Film 2" }),
  );
  await home.user.click(
    await screen.findByRole("menuitem", { name: "Add to Next Up" }),
  );
  await waitFor(() =>
    expect(within(region).getAllByRole("article")[0]).toHaveAccessibleName(
      "Film 2",
    ),
  );
  await waitFor(() =>
    expect(
      within(region).getByRole("button", { name: "Actions for Film 2" }),
    ).toHaveFocus(),
  );
});

it("follows a film to the large card's link when joining Next Up puts it there", async () => {
  const home = visitHomeWatchlist([still(1), still(2)]);
  saveNextUp(2, true, () => home.setFilms([still(2), still(1)]));
  const region = await homeWatchlist();
  within(rowCard(region, 2))
    .getByRole("button", { name: "Add Film 2 to Next Up" })
    .focus();
  await home.user.keyboard("{Enter}");
  await waitFor(() => expect(rowCard(region, 1)).toBeVisible());
  await waitFor(() => expect(filmLink(region, 2)).toHaveFocus());
});

const removalCases = [
  {
    destination: "the next film's control",
    initial: [movie(1), movie(2), movie(3)],
    next: [movie(2), movie(3)],
    removed: 1,
    target: 2,
    control: true,
  },
  {
    destination: "the previous film's control",
    initial: [movie(1), movie(2)],
    next: [movie(1)],
    removed: 2,
    target: 1,
    control: true,
  },
  {
    destination: "the new large card's link",
    initial: [movie(1), still(2), movie(3)],
    next: [still(2), movie(3)],
    removed: 1,
    target: 2,
    control: false,
  },
  {
    destination: "the first replacement film's link",
    initial: [movie(1), movie(2)],
    next: [movie(3), still(4)],
    removed: 1,
    target: 3,
    control: false,
  },
  {
    destination: "the first replacement film's large link",
    initial: [movie(1), movie(2)],
    next: [still(3), movie(4)],
    removed: 1,
    target: 3,
    control: false,
  },
  {
    destination: "Home's main heading",
    initial: [movie(1)],
    next: [],
    removed: 1,
    target: null,
    control: false,
  },
];

function removalTarget(
  region: HTMLElement,
  target: number | null,
  control?: string,
) {
  if (target === null) return screen.getByRole("heading", { level: 1 });
  if (control)
    return within(rowCard(region, target)).getByRole("button", {
      name: control,
    });
  return filmLink(region, target);
}

function markWatched(id: number, saved: () => void | Promise<void>) {
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/${id}`, async () => {
      await saved();
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({
            tmdb_id: id,
            user_watched: true,
            user_on_watchlist: false,
          }),
          { user_on_watchlist: true },
        ),
      );
    }),
  );
}

it("hands arrow focus to the first whole watchlist film and still moves film focus after a removal", async () => {
  supplyListGeometry({ x: 720 }, { stride: 184, itemSize: 168 });
  mockViewport(768, 800, false);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(720);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1640);
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    options: ScrollToOptions | number = {},
  ) {
    if (typeof options === "object") this.scrollLeft = options.left ?? 0;
    fireEvent.scroll(this);
  });
  const films = Array.from({ length: 9 }, (_, index) => movie(index + 1));
  const home = visitHomeWatchlist(films);
  markWatched(8, () =>
    home.setFilms(films.filter((film) => film.tmdb_id !== 8)),
  );
  const region = await homeWatchlist();
  const list = await within(region).findByRole("list");
  const next = { name: "Next films" };
  within(region).getByRole("button", next).focus();
  await home.user.keyboard("{Enter}{Enter}");
  await waitFor(() => expect(filmLink(region, 6)).toHaveFocus());
  expect(list).toHaveAccessibleName("Your watchlist");
  expect(within(region).queryByRole("button", next)).not.toBeInTheDocument();
  expect(
    within(region).getByRole("button", { name: "Previous films" }),
  ).toBeVisible();

  const watched = (id: number) =>
    within(rowCard(region, id)).getByRole("button", { name: "Watched" });
  watched(8).focus();
  await home.user.keyboard("{Enter}");
  await waitFor(() => expect(watched(9)).toHaveFocus());
});

it.each(removalCases)(
  "focuses $destination after marking a film watched",
  async ({ initial, next, removed, target, control }) => {
    const home = visitHomeWatchlist(initial);
    markWatched(removed, () => home.setFilms(next));
    const region = await homeWatchlist();
    const card = rowCard(region, removed);
    await home.user.click(
      within(card).getByRole("button", { name: "Watched" }),
    );
    await waitFor(() => expect(card).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        removalTarget(region, target, control ? "Watched" : undefined),
      ).toHaveFocus(),
    );
  },
);

it("focuses the next film's menu button once a film marked from its menu leaves", async () => {
  mockViewport(390, 800, true);
  const home = visitHomeWatchlist([movie(1), movie(2)]);
  markWatched(1, () => home.setFilms([movie(2)]));
  const region = await homeWatchlist();
  await home.user.click(
    within(region).getByRole("button", { name: "Actions for Film 1" }),
  );
  const menu = await screen.findByRole("menu");
  await home.user.click(
    within(menu).getByRole("menuitemcheckbox", { name: "Watched" }),
  );
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await waitFor(() =>
    expect(
      within(region).queryByRole("button", { name: "Actions for Film 1" }),
    ).not.toBeInTheDocument(),
  );
  expect(
    within(region).getByRole("button", { name: "Actions for Film 2" }),
  ).toHaveFocus();
});

function answerLog(id: number, saved: () => void | Promise<void>) {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/${id}/entries`, () =>
      HttpResponse.json({ record: movie(id).user_movie_data, entries: [] }),
    ),
    http.post<never, EntryCreateInput>(
      `${apiBaseUrl}/user-movie-data/${id}/entries`,
      async ({ request }) => {
        const data = await request.json();
        await saved();
        return HttpResponse.json(
          mockEntryCreate(
            {
              entry: {
                id: 7,
                tmdb_id: id,
                watched_on: data.watched_on ?? null,
                rating: null,
                review: null,
                rewatch: false,
              },
              record: createMockUserMovieData({
                tmdb_id: id,
                user_watched: true,
                user_on_watchlist: false,
                has_entries: true,
                last_logged_on: data.watched_on,
              }),
            },
            { user_on_watchlist: true },
          ),
          { status: 201 },
        );
      },
    ),
  );
}

const logButton = (card: HTMLElement) =>
  within(card).getByRole("button", { name: "Review or log" });
const logDialog = { name: "Review or log" };

it.each(
  removalCases.flatMap((scenario) => [
    { ...scenario, timing: "before" },
    { ...scenario, timing: "after" },
  ]),
)(
  "focuses $destination when the watchlist refreshes $timing Log closes",
  async ({ initial, next, removed, target, control, timing }) => {
    const write = gate();
    const written = gate();
    const read = gate();
    const home = visitHomeWatchlist(
      initial,
      timing === "after" ? read.wait : undefined,
    );
    onTestFinished(() => {
      write.release();
      read.release();
    });
    answerLog(removed, async () => {
      home.setFilms(next);
      written.release();
      if (timing === "before") await write.wait;
    });
    const region = await homeWatchlist();
    const card = rowCard(region, removed);
    const opener = logButton(card);
    await home.user.click(opener);
    const dialog = await screen.findByRole("dialog", logDialog);
    const save = within(dialog).getByRole("button", { name: "Save" });
    await waitFor(() => expect(save).toBeEnabled());
    await home.user.click(save);
    await written.wait;

    if (timing === "before") {
      const cancel = within(dialog).getByRole("button", { name: "Cancel" });
      cancel.focus();
      await home.refresh();
      await waitFor(() => expect(card).not.toBeInTheDocument());
      expect(dialog).toBeVisible();
      expect(cancel).toHaveFocus();
      write.release();
    } else {
      await waitFor(() =>
        expect(screen.queryByRole("dialog", logDialog)).not.toBeInTheDocument(),
      );
      await waitFor(() => expect(opener).toHaveFocus());
      read.release();
    }

    await waitFor(() => expect(card).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        removalTarget(region, target, control ? "Review or log" : undefined),
      ).toHaveFocus(),
    );
  },
);

function refuseReads(status = 503, read?: Promise<void>) {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, async () => {
      await read;
      return HttpResponse.json({ detail: "Unavailable" }, { status });
    }),
  );
}

it.each([
  { status: 503, destination: "the surviving mark" },
  { status: 404, destination: "Retry" },
])(
  "focuses $destination when the watchlist refresh answers $status after a mark",
  async ({ status }) => {
    const home = visitHomeWatchlist([movie(1), movie(2), movie(3)]);
    markWatched(2, () => refuseReads(status));
    const region = await homeWatchlist();
    const watched = within(rowCard(region, 2)).getByRole("button", {
      name: "Watched",
    });
    await home.user.click(watched);
    const retry = await within(region).findByRole("button", { name: "Retry" });
    await waitFor(() => expect(status === 404 ? retry : watched).toHaveFocus());
  },
);

it.each(["before", "after"])(
  "restores the surviving Log control when the watchlist refresh fails %s the dialog closes",
  async (timing) => {
    const home = visitHomeWatchlist([movie(1), movie(2), movie(3)]);
    const write = gate();
    const reading = gate();
    const written = gate();
    onTestFinished(() => {
      write.release();
      reading.release();
    });
    answerLog(2, async () => {
      refuseReads(503, timing === "after" ? reading.wait : undefined);
      written.release();
      if (timing === "before") await write.wait;
    });
    const region = await homeWatchlist();
    const opener = logButton(rowCard(region, 2));
    await home.user.click(opener);
    const dialog = await screen.findByRole("dialog", logDialog);
    const save = within(dialog).getByRole("button", { name: "Save" });
    await waitFor(() => expect(save).toBeEnabled());
    await home.user.click(save);
    await written.wait;

    if (timing === "before") {
      await home.refresh();
      await within(region).findByText("Couldn't load these films.");
      expect(dialog).toBeVisible();
      write.release();
    } else {
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(opener).toHaveFocus();
      reading.release();
    }

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(
      await within(region).findByRole("button", { name: "Retry" }),
    ).toBeVisible();
    expect(opener).toHaveFocus();
  },
);

it.each(["another control", "the same film in another section"])(
  "keeps the visitor's focus on %s when a late refresh removes the watched film",
  async (destination) => {
    const home = visitHomeWatchlist([movie(1), movie(2)]);
    const write = gate();
    onTestFinished(() => write.release());
    markWatched(1, async () => {
      await write.wait;
      home.setFilms([movie(2)]);
    });
    const region = await homeWatchlist();
    const card = rowCard(region, 1);
    await home.user.click(
      within(card).getByRole("button", { name: "Watched" }),
    );
    const elsewhere =
      destination === "another control"
        ? screen.getByRole("button", { name: "Elsewhere on Home" })
        : filmLink(
            await screen.findByRole("region", { name: "Popular in theaters" }),
            1,
          );
    elsewhere.focus();
    expect(elsewhere).toHaveFocus();
    write.release();
    await waitFor(() => expect(card).not.toBeInTheDocument());
    expect(elsewhere).toHaveFocus();
  },
);

it.each(["large card", "row"])(
  "follows a focused film to its link when it moves to the %s",
  async (destination) => {
    const promote = destination === "large card";
    const home = visitHomeWatchlist([promote ? movie(1) : still(1), movie(2)]);
    const region = await homeWatchlist();
    if (promote) logButton(rowCard(region, 1)).focus();
    else filmLink(region, 1).focus();
    home.setFilms([promote ? still(1) : movie(1), movie(2)]);
    await home.refresh();
    await waitFor(() =>
      expect(within(region).getAllByRole("listitem")).toHaveLength(
        promote ? 1 : 2,
      ),
    );
    expect(filmLink(region, 1)).toHaveFocus();
  },
);

it("returns focus to the large card's link when its film moved while Log was open", async () => {
  const home = visitHomeWatchlist([movie(1), movie(2)]);
  answerLog(1, () => {});
  const region = await homeWatchlist();
  const card = rowCard(region, 1);
  await home.user.click(logButton(card));
  const dialog = await screen.findByRole("dialog", logDialog);
  const save = within(dialog).getByRole("button", { name: "Save" });
  await waitFor(() => expect(save).toBeEnabled());
  const cancel = within(dialog).getByRole("button", { name: "Cancel" });
  cancel.focus();
  home.setFilms([still(1), movie(2)]);
  await home.refresh();
  await waitFor(() => expect(card).not.toBeInTheDocument());
  expect(cancel).toHaveFocus();
  await home.user.click(cancel);
  await waitFor(() => expect(filmLink(region, 1)).toHaveFocus());
});

it("returns Log focus to the next film in the order just before removal", async () => {
  const home = visitHomeWatchlist([movie(1), movie(3)]);
  answerLog(1, () => {});
  const region = await homeWatchlist();
  const card = rowCard(region, 1);
  await home.user.click(logButton(card));
  const dialog = await screen.findByRole("dialog", logDialog);
  home.setFilms([movie(1), movie(2), movie(3)]);
  await home.refresh();
  await within(region).findByRole("article", { name: "Film 2", hidden: true });

  home.setFilms([movie(2), movie(3)]);
  await home.refresh();
  await waitFor(() => expect(card).not.toBeInTheDocument());
  await home.user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(logButton(rowCard(region, 2))).toHaveFocus());
});
