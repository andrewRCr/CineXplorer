import { expect, it, onTestFinished } from "vitest";
import userEvent from "@testing-library/user-event";
import { useQuery } from "@tanstack/react-query";
import { http, HttpResponse } from "msw/http";
import { Link, Route, Routes } from "react-router";
import { render, screen, waitFor, within } from "@tests/helpers/test-renderer";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockCatalogueFilm,
  createMockMoviePage,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster } from "@/components/core/chakra/toaster";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import { homeWatchlistQuery } from "@/lib/queries";
import type { UserMovieDataPatchSchema } from "@/services/userMovieDataService";
import Home from "../Home";
import { homeHandlers } from "./homeFixtures";
import { movie, prepareWatchlistTests } from "./watchlistSectionTestSupport";

prepareWatchlistTests();

const inWatchlist = "Your watchlist";
const furtherDown = "Popular in theaters";

/** the watchlist as last read, whatever Home makes of it */
function LastRead() {
  const { data, isError, isFetching } = useQuery(homeWatchlistQuery());
  const ids = data?.results?.map(({ tmdb_id }) => tmdb_id).join(" ");
  return (
    <output data-testid="last-read">
      {isFetching ? "reading" : isError ? "failed" : `films ${ids}`.trim()}
    </output>
  );
}

/** Home with these films on the watchlist, and Films 1 to 3 in theaters further down */
async function visitHome(
  ids: number[],
  { watched = [] as number[], failReads = false } = {},
) {
  homeHandlers();
  const site = {
    ids,
    /** films rated in another tab */
    rated: [] as number[],
    failReads,
    /** how often the watchlist has been read */
    reads: 0,
    watched: new Set(watched),
    nextUp: new Set<number>(),
    isNextUpFull: false,
    failSaves: false,
    /** holds a film's save until its gate opens */
    held: new Map<number, Promise<void>>(),
    /** holds the answer to a film's save, once it is saved, until its gate opens */
    late: new Map<number, Promise<void>>(),
  };
  const isSaved = (id: number) => site.ids.includes(id);
  /** the watchlist's films in the server's order, Next Up first */
  const inOrder = () => [
    ...site.nextUp,
    ...site.ids.filter((id) => !site.nextUp.has(id)),
  ];
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () => {
      site.reads += 1;
      return site.failReads
        ? HttpResponse.json({ detail: "Unavailable" }, { status: 503 })
        : HttpResponse.json(
            createMockMoviePage(
              inOrder().map((id) => ({
                ...movie(id),
                user_movie_data: createMockUserMovieData({
                  tmdb_id: id,
                  user_on_watchlist: true,
                  user_next_up: site.nextUp.has(id),
                  user_watched: site.watched.has(id) || site.rated.includes(id),
                  user_rating: site.rated.includes(id) ? 8 : null,
                }),
              })),
            ),
          );
    }),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(
        createMockMoviePage(
          [1, 2, 3].map((id) =>
            createMockCatalogueFilm({
              tmdb_id: id,
              title: `Film ${id}`,
              user_movie_data: createMockUserMovieData({
                tmdb_id: id,
                user_on_watchlist: isSaved(id),
                user_next_up: site.nextUp.has(id),
                user_watched: site.watched.has(id),
              }),
            }),
          ),
        ),
      ),
    ),
    http.get<{ id: string }>(
      `${apiBaseUrl}/user-movie-data/:id/entries`,
      ({ params }) =>
        HttpResponse.json({
          record: createMockUserMovieData({
            tmdb_id: Number(params.id),
            user_on_watchlist: isSaved(Number(params.id)),
            user_watched: site.watched.has(Number(params.id)),
          }),
          entries: [],
        }),
    ),
    http.patch<{ id: string }, UserMovieDataPatchSchema>(
      `${apiBaseUrl}/user-movie-data/:id`,
      async ({ params, request }) => {
        const changes = await request.json();
        const id = Number(params.id);
        await site.held.get(id);
        if (site.failSaves)
          return HttpResponse.json({ detail: "Not saved" }, { status: 400 });
        const wasSaved = isSaved(id);
        const wasNextUp = site.nextUp.has(id);
        const wasWatched = site.watched.has(id);
        // a Like marks a film watched, and a film leaves the watchlist as it is first marked watched
        const watched =
          changes.user_watched ?? (wasWatched || changes.user_liked === true);
        const saved =
          changes.user_on_watchlist ??
          (changes.user_next_up || (wasSaved && (wasWatched || !watched)));
        const isLeftOut = changes.user_next_up === true && site.isNextUpFull;
        if (changes.user_next_up && !isLeftOut) site.nextUp.add(id);
        if (changes.user_next_up === false || !saved) site.nextUp.delete(id);
        if (watched) site.watched.add(id);
        else site.watched.delete(id);
        const others = site.ids.filter((other) => other !== id);
        if (saved !== wasSaved) site.ids = saved ? [id, ...others] : others;
        await site.late.get(id);
        return HttpResponse.json({
          ...mockMovieSave(
            createMockUserMovieData({
              tmdb_id: id,
              user_on_watchlist: saved,
              user_next_up: site.nextUp.has(id),
              user_watched: watched,
              user_liked: changes.user_liked ?? false,
            }),
            { user_on_watchlist: wasSaved, user_next_up: wasNextUp },
          ),
          full_lists: isLeftOut ? ["next_up"] : [],
        });
      },
    ),
  );
  render(
    <AuthContextProvider>
      <EntryDialogHost>
        <Toaster />
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Link to="/elsewhere">Leave</Link>
                <LastRead />
                <Home />
              </>
            }
          />
          <Route path="/elsewhere" element={<Link to="/">Return</Link>} />
        </Routes>
      </EntryDialogHost>
    </AuthContextProvider>,
  );
  const user = userEvent.setup();
  const theaters = () => screen.findByRole("region", { name: furtherDown });
  await within(await theaters()).findByRole("article", { name: "Film 1" });
  const control = (section: string, id: number, name: string) =>
    within(
      within(screen.getByRole("region", { name: section })).getByRole("group", {
        name: `Your actions for Film ${id}`,
      }),
    ).getByRole("button", { name });
  return {
    site,
    user,
    control,
    press: (section: string, id: number, name = "Watchlist") =>
      user.click(control(section, id, name)),
    watchlist() {
      const region = screen.queryByRole("region", { name: inWatchlist });
      return region
        ? within(region)
            .queryAllByRole("article")
            .map((card) => card.getAttribute("aria-label"))
        : [];
    },
    lastRead: (text: string) =>
      waitFor(() =>
        expect(screen.getByTestId("last-read").textContent).toBe(text),
      ),
    undo: async (id: number) =>
      user.click(
        await screen.findByRole("button", { name: `Undo, Film ${id}` }),
      ),
    async comeBack() {
      await user.click(screen.getByRole("link", { name: "Leave" }));
      await user.click(screen.getByRole("link", { name: "Return" }));
      await theaters();
    },
  };
}

/** holds a film's saves until released */
function holdSaves(
  { site }: { site: { held: Map<number, Promise<void>> } },
  id: number,
) {
  const save = gate();
  onTestFinished(() => save.release());
  site.held.set(id, save.wait);
  return save.release;
}

it("stays as it was while films further down are marked, Undo included, and has caught up on the next visit", async () => {
  const home = await visitHome([1, 3]);
  await home.press(furtherDown, 1);
  await home.lastRead("films 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  await home.undo(1);
  await home.lastRead("films 1 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  await home.press(furtherDown, 2);
  await home.press(furtherDown, 3);
  await home.lastRead("films 2 1");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  await home.comeBack();
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 2", "Film 1"]));
});

it("keeps a film in its place when it is taken off and put back further down", async () => {
  const home = await visitHome([1, 2, 3]);
  await home.press(furtherDown, 2);
  await home.lastRead("films 1 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 2", "Film 3"]);
  await home.press(furtherDown, 2);
  await home.lastRead("films 2 1 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 2", "Film 3"]);
  // a film before it leaving moves nothing else
  await home.press(inWatchlist, 1);
  await home.lastRead("films 2 3");
  expect(home.watchlist()).toEqual(["Film 2", "Film 3"]);
});

it("lets a film go as it is marked there, and takes it back on Undo", async () => {
  const home = await visitHome([1, 3]);
  await home.press(inWatchlist, 1);
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 3"]));
  await home.undo(1);
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 1", "Film 3"]));
});

it("takes a film back on Undo after leaving Home and returning", async () => {
  const home = await visitHome([1, 3]);
  await home.press(inWatchlist, 1);
  await home.lastRead("films 3");
  await home.comeBack();
  expect(home.watchlist()).toEqual(["Film 3"]);
  await home.undo(1);
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 1", "Film 3"]));
});

it("lets a film go on Undo once a later visit has shown it", async () => {
  const home = await visitHome([1]);
  await home.press(furtherDown, 2);
  await home.lastRead("films 2 1");
  await home.comeBack();
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 2", "Film 1"]));
  await home.undo(2);
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 1"]));
});

it("keeps its last film when that is taken off further down, even after it was used there, and is gone on the next visit", async () => {
  const home = await visitHome([1], { watched: [1] });
  await home.press(inWatchlist, 1, "Like");
  await waitFor(() =>
    expect(home.control(inWatchlist, 1, "Like")).toHaveAttribute(
      "aria-pressed",
      "true",
    ),
  );
  await home.press(inWatchlist, 1, "Review or log");
  const log = await screen.findByRole("dialog");
  await waitFor(() =>
    expect(within(log).getByRole("button", { name: "Save" })).toBeEnabled(),
  );
  await home.user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  await home.press(furtherDown, 1);
  await home.lastRead("films");
  expect(home.watchlist()).toEqual(["Film 1"]);
  await home.comeBack();
  await waitFor(() => expect(home.watchlist()).toEqual([]));
});

it("tells overlapping saves apart, whichever finishes last", async () => {
  const home = await visitHome([1, 3]);
  const saveBelow = holdSaves(home, 2);
  await home.press(furtherDown, 2);
  await home.press(inWatchlist, 1);
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 3"]));
  saveBelow();
  await home.lastRead("films 2 3");
  expect(home.watchlist()).toEqual(["Film 3"]);

  const saveThere = holdSaves(home, 3);
  await home.press(inWatchlist, 3);
  await home.press(furtherDown, 1);
  await home.lastRead("films 1 2 3");
  saveThere();
  await waitFor(() => expect(home.watchlist()).toEqual([]));
});

it("keeps out a film added further down that the list shows before its save is answered", async () => {
  const home = await visitHome([3]);
  const answer = gate();
  onTestFinished(() => answer.release());
  home.site.late.set(1, answer.wait);
  await home.press(furtherDown, 1);
  await waitFor(() => expect(home.site.ids).toEqual([1, 3]));
  await home.press(furtherDown, 2, "Like");
  await home.lastRead("films 1 3");
  expect(home.watchlist()).toEqual(["Film 3"]);
  answer.release();
  await waitFor(() => expect(home.site.reads).toBe(3));
  await home.lastRead("films 1 3");
  expect(home.watchlist()).toEqual(["Film 3"]);
  await home.comeBack();
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 1", "Film 3"]));
});

it.each([
  { list: "has room", isNextUpFull: false, notice: "Added to Next Up." },
  { list: "is full", isNextUpFull: true, notice: "Added to watchlist." },
])(
  "keeps out a film added to Next Up further down when it $list, until the next visit",
  async ({ isNextUpFull, notice }) => {
    const home = await visitHome([1, 3]);
    home.site.isNextUpFull = isNextUpFull;
    const release = holdSaves(home, 2);
    const card = within(
      screen.getByRole("region", { name: furtherDown }),
    ).getByRole("article", { name: "Film 2" });
    await home.user.click(
      within(card).getByRole("button", { name: "Add Film 2 to Next Up" }),
    );
    await within(card).findByRole("button", {
      name: "Move Film 2 out of Next Up",
    });
    expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
    release();
    await screen.findByRole("status", { name: notice });
    await home.lastRead("films 2 1 3");
    expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
    await home.comeBack();
    await waitFor(() =>
      expect(home.watchlist()).toEqual(["Film 2", "Film 1", "Film 3"]),
    );
  },
);

it("keeps its order while a film on it joins or leaves Next Up further down, until the next visit", async () => {
  const home = await visitHome([1, 2, 3]);
  const pressCorner = async (name: string) =>
    home.user.click(
      await within(
        screen.getByRole("region", { name: furtherDown }),
      ).findByRole("button", { name }),
    );
  await pressCorner("Add Film 3 to Next Up");
  await home.lastRead("films 3 1 2");
  expect(home.watchlist()).toEqual(["Film 1", "Film 2", "Film 3"]);
  await home.comeBack();
  await waitFor(() =>
    expect(home.watchlist()).toEqual(["Film 3", "Film 1", "Film 2"]),
  );
  await pressCorner("Move Film 3 out of Next Up");
  await home.lastRead("films 1 2 3");
  expect(home.watchlist()).toEqual(["Film 3", "Film 1", "Film 2"]);
  await home.comeBack();
  await waitFor(() =>
    expect(home.watchlist()).toEqual(["Film 1", "Film 2", "Film 3"]),
  );
});

it("keeps the last watchlist and Retry through a failed save further down", async () => {
  const home = await visitHome([1]);
  home.site.failReads = true;
  await home.press(inWatchlist, 1);
  await home.lastRead("failed");
  expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
  home.site.failSaves = true;
  await home.press(furtherDown, 2);
  await screen.findByText("Couldn't update your watchlist.");
  expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
  expect(home.watchlist()).toEqual(["Film 1"]);
});

it("lets a film go that is marked there after it was taken off further down", async () => {
  const home = await visitHome([1, 3]);
  await home.press(furtherDown, 1);
  await home.lastRead("films 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  // what is read next is the same list, so only the save tells the two apart
  await home.press(inWatchlist, 1, "Watched");
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 3"]));
});

it("puts back a film marked there without it blinking out, after it was taken off further down", async () => {
  const home = await visitHome([1, 3]);
  await home.press(furtherDown, 1);
  await home.lastRead("films 3");
  const card = within(
    screen.getByRole("region", { name: inWatchlist }),
  ).getByRole("article", { name: "Film 1" });
  await home.press(inWatchlist, 1);
  await home.lastRead("films 1 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  expect(card).toBeInTheDocument();
});

it("still brings its films' own records up to date", async () => {
  const home = await visitHome([1, 3]);
  home.site.rated = [1];
  await home.press(furtherDown, 2);
  await home.lastRead("films 2 1 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  expect(home.control(inWatchlist, 1, "Watched")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

it("stays away while its first film is added further down, until the next visit", async () => {
  const home = await visitHome([1]);
  await home.press(inWatchlist, 1);
  await waitFor(() => expect(home.watchlist()).toEqual([]));
  await home.press(furtherDown, 2);
  await home.lastRead("films 2");
  expect(home.watchlist()).toEqual([]);
  await home.comeBack();
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 2"]));
});

it("holds nothing for a mark further down that leaves the watchlist as it was", async () => {
  const home = await visitHome([1, 3], { watched: [1] });
  await home.press(furtherDown, 1, "Like");
  await waitFor(() => expect(home.site.reads).toBe(2));
  await home.lastRead("films 1 3");
  // taken off in another tab, which the next read shows
  home.site.ids = [3];
  await home.press(furtherDown, 2);
  await home.lastRead("films 2 3");
  expect(home.watchlist()).toEqual(["Film 3"]);
});

it("lets a film go that is marked there, whatever is saved for it further down meanwhile", async () => {
  const home = await visitHome([1, 3]);
  const release = holdSaves(home, 1);
  await home.press(inWatchlist, 1, "Watched");
  await home.press(furtherDown, 1, "Like");
  release();
  await waitFor(() => expect(home.watchlist()).toEqual(["Film 3"]));
  await waitFor(() => expect(home.site.reads).toBe(3));
  await home.lastRead("films 3");
  expect(home.watchlist()).toEqual(["Film 3"]);
});

it("keeps a film taken off further down while putting it back there is unfinished, and if it fails", async () => {
  const home = await visitHome([1, 3]);
  await home.press(furtherDown, 1);
  await home.lastRead("films 3");
  const release = holdSaves(home, 1);
  await home.press(inWatchlist, 1);
  await home.press(furtherDown, 2);
  await home.lastRead("films 2 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
  home.site.failSaves = true;
  release();
  await screen.findByText("Couldn't update your watchlist.");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
});

it("shows the whole list once it can be read, after marks further down while it couldn't", async () => {
  const home = await visitHome([1, 3], { watched: [1], failReads: true });
  expect(await screen.findByRole("button", { name: "Retry" })).toBeVisible();
  home.site.failReads = false;
  await home.press(furtherDown, 1, "Like");
  await home.lastRead("films 1 3");
  expect(home.watchlist()).toEqual(["Film 1", "Film 3"]);
});
