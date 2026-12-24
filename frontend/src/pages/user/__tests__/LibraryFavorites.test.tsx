import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { Link, Route, Routes } from "react-router";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import Library from "@/pages/user/Library";
import Watchlist from "@/pages/user/Watchlist";
import { isRecord } from "@/utilities/typeGuards";
import { supplyDragGeometry } from "@tests/helpers/drag-geometry";
import {
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const url = `${apiBaseUrl}/user-movie-data`;
const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const unavailable = { detail: "Unavailable" };
const favorites = "Favorites";
const nextUp = "Next Up";

beforeEach(prepareLibrary);
afterEach(() => act(() => toaster.remove()));

function answerLibrary({
  failFavoritesOn,
  beforeFavorites,
  nextUpOrder = [1, 2],
}: {
  failFavoritesOn?: number;
  beforeFavorites?: Promise<void>;
  nextUpOrder?: number[];
} = {}) {
  const films = [1, 2, 3].map((id) => {
    const movie = storedFilm(id);
    return {
      ...movie,
      user_movie_data: createMockUserMovieData({
        ...movie.user_movie_data,
        user_next_up: id < 3,
        user_favorite: id < 3,
        user_liked: id < 3,
        user_rating: id === 2 ? null : 8,
      }),
    };
  });
  const ranked = { favorites: [2, 1], next_up: [...nextUpOrder] };
  const counts = { favorites: 0, grid: 0 };
  const moves: { id: number; body: unknown }[] = [];
  const saves: { id: number; body: unknown }[] = [];
  server.use(
    http.get(`${url}/movies`, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      if (params.get("sort") === "place") {
        const list =
          params.get("favorite") === "true"
            ? "favorites"
            : params.get("next_up") === "true"
              ? "next_up"
              : undefined;
        if (!list) return HttpResponse.json(unavailable, { status: 422 });
        if (list === "favorites") {
          const read = ++counts.favorites;
          await beforeFavorites;
          if (read === failFavoritesOn)
            return HttpResponse.json(unavailable, { status: 503 });
        }
        return libraryMoviesResponse(
          request,
          ranked[list].flatMap((id) =>
            films.filter((film) => film.tmdb_id === id),
          ),
        );
      }
      if (params.get("watched") === "true") counts.grid++;
      return libraryMoviesResponse(request, films);
    }),
    http.put(`${url}/:id/place`, async ({ params, request }) => {
      const id = Number(params.id);
      const body: unknown = await request.json();
      moves.push({ id, body });
      if (
        !isRecord(body) ||
        (body.list !== "favorites" && body.list !== "next_up") ||
        typeof body.position !== "number" ||
        !Number.isInteger(body.position) ||
        body.position < 1
      )
        return HttpResponse.json(unavailable, { status: 422 });
      const order = ranked[body.list];
      const index = order.indexOf(id);
      const film = films.find((item) => item.tmdb_id === id);
      if (!film || index === -1)
        return HttpResponse.json({ detail: "Film has left" }, { status: 409 });
      order.splice(index, 1);
      order.splice(body.position - 1, 0, id);
      return HttpResponse.json(film.user_movie_data);
    }),
    http.patch(`${url}/:id`, async ({ params, request }) => {
      const id = Number(params.id);
      const body: unknown = await request.json();
      saves.push({ id, body });
      const film = films.find((item) => item.tmdb_id === id);
      if (!film || !isRecord(body) || body.user_favorite !== false)
        return HttpResponse.json(unavailable, { status: 422 });
      const before = film.user_movie_data;
      // film 1 was just favorited from an existing watched record
      const reversed = id === 1 && body.press === true;
      const record = {
        ...before,
        user_favorite: false,
        user_liked: reversed ? false : before.user_liked,
      };
      film.user_movie_data = record;
      ranked.favorites = ranked.favorites.filter((filmId) => filmId !== id);
      return HttpResponse.json({ ...mockMovieSave(record, before), reversed });
    }),
  );
  return { counts, moves, saves };
}

function visit({ hover = true, width = 1024 } = {}) {
  supplyListGeometry({ x: 800, y: 800 });
  mockViewport(width, 800);
  const match = vi.mocked(window.matchMedia).getMockImplementation();
  if (!match) throw new Error("Viewport media mock is missing");
  vi.mocked(window.matchMedia).mockImplementation((query) => {
    const media = match(query);
    return query === "(hover: hover)" ? { ...media, matches: hover } : media;
  });
  const { unmount } = renderLibrary(
    <>
      <nav aria-label="Film pages">
        <Link to="/library">Library</Link>
        <Link to="/watchlist">Watchlist</Link>
      </nav>
      <Routes>
        <Route path="/library" element={<Library />} />
        <Route path="/watchlist" element={<Watchlist />} />
      </Routes>
      <Toaster />
    </>,
    "/library",
  );
  return { user: userEvent.setup(), unmount };
}

const section = (name: string) => screen.findByRole("region", { name });
const findGrid = () => screen.findByRole("grid", { name: "Films" });
const cardName = (id: number) => ({ name: `Film ${id}` });
const removeName = (id: number) => ({
  name: `Remove Film ${id} from Favorites`,
});
const placeName = (id: number, list: string) => ({
  name: `Place of Film ${id} in ${list}`,
});

function filmNames(region: HTMLElement) {
  return within(region)
    .getAllByRole("article")
    .map((card) => card.getAttribute("aria-label"));
}

const namesOf = (ids: number[]) => ids.map((id) => cardName(id).name);

async function expectFilms(region: HTMLElement, ids: number[]) {
  await waitFor(() => expect(filmNames(region)).toEqual(namesOf(ids)));
}

async function expectGridFilms(ids: number[]) {
  await waitFor(() =>
    expect(filmNames(screen.getByRole("grid", { name: "Films" }))).toEqual(
      namesOf(ids),
    ),
  );
}

async function openArrange(
  user: ReturnType<typeof userEvent.setup>,
  list: string,
) {
  const region = await section(list);
  const button = within(region).getByRole("button", { name: "Arrange" });
  await user.click(button);
  const dialog = await screen.findByRole("dialog", { name: `Arrange ${list}` });
  return { button, dialog };
}

function expectPlaces(dialog: HTMLElement, list: string, ids: number[]) {
  const fields = within(dialog).getAllByRole("textbox");
  expect(fields).toHaveLength(ids.length);
  ids.forEach((id, index) => {
    expect(fields[index]).toHaveAccessibleName(placeName(id, list).name);
    expect(fields[index]).toHaveValue(String(index + 1));
  });
}

async function closeArrange(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
) {
  await user.click(within(dialog).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(dialog).not.toBeVisible());
}

// Favorites show no numbers outside Arrange: neither Next Up's place badge nor its field
function expectNoPlaces(row: HTMLElement) {
  expect(
    within(row).queryByRole("button", { name: /^Place of / }),
  ).not.toBeInTheDocument();
  expect(
    within(row).queryByRole("textbox", { name: /^Place of / }),
  ).not.toBeInTheDocument();
}

it("shows Favorites above the grid with numbers only in Arrange", async () => {
  answerLibrary();
  const { user } = visit();
  const row = await section(favorites);
  const grid = await findGrid();
  await expectFilms(row, [2, 1]);
  await expectFilms(grid, [1, 2, 3]);
  expect(row.compareDocumentPosition(grid)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expectNoPlaces(row);
  const { button, dialog } = await openArrange(user, favorites);
  expectPlaces(dialog, favorites, [2, 1]);
  await closeArrange(user, dialog);
  await waitFor(() => expect(button).toHaveFocus());
});

it("drags a Favorite to a new place without showing row numbers", async () => {
  const { counts, moves } = answerLibrary();
  const { user } = visit();
  const row = await section(favorites);
  await expectFilms(row, [2, 1]);
  const list = within(row).getByRole("list");
  supplyDragGeometry(list, "x", { viewport: 200 });
  const film = within(list).getByRole("article", cardName(2));

  await user.pointer([
    { keys: "[MouseLeft>]", target: film, coords: { x: 40, y: 30 } },
    { target: list, coords: { x: 140, y: 30 } },
    { keys: "[/MouseLeft]", target: list, coords: { x: 140, y: 30 } },
  ]);

  await waitFor(() =>
    expect(moves).toEqual([
      { id: 2, body: { list: "favorites", position: 2 } },
    ]),
  );
  await waitFor(() => expect(counts.favorites).toBe(2));
  await expectFilms(row, [1, 2]);
  expectNoPlaces(row);
});

it.each([
  { filter: "Liked", films: [1, 2] },
  { filter: "Rated", films: [1, 3] },
])(
  "keeps Favorites in order when $filter narrows the grid",
  async ({ filter, films }) => {
    const { counts } = answerLibrary();
    const { user } = visit();
    const row = await section(favorites);
    const grid = await findGrid();
    await expectFilms(row, [2, 1]);
    await expectFilms(grid, [1, 2, 3]);
    await user.click(screen.getByRole("button", { name: filter }));
    await expectGridFilms(films);
    await expectFilms(row, [2, 1]);
    expect(counts.favorites).toBe(1);
  },
);

it("shows a bookmark on an unrated favorite wanted again with the Liked filter on", async () => {
  answerLibrary();
  const { user } = visit();
  const row = await section(favorites);
  await findGrid();
  await user.click(screen.getByRole("button", { name: "Liked" }));
  await expectGridFilms([1, 2]);

  const card = within(within(row).getByRole("article", cardName(2)));
  expect(card.queryByRole("img", { name: "Liked" })).not.toBeInTheDocument();
  expect(card.queryByRole("img", { name: "Watched" })).not.toBeInTheDocument();
  expect(card.getByRole("img", { name: "On your watchlist" })).toBeVisible();
});

it("holds the grid until Favorites returns on the first load", async () => {
  const response = gate();
  onTestFinished(response.release);
  const { counts } = answerLibrary({ beforeFavorites: response.wait });
  visit();
  await waitFor(() => expect(counts.grid).toBe(1));
  expect(screen.queryByRole("grid", { name: "Films" })).not.toBeInTheDocument();
  response.release();
  expect(await screen.findByRole("button", { name: "Liked" })).toBeVisible();
  await expectFilms(await section(favorites), [2, 1]);
  await expectFilms(await findGrid(), [1, 2, 3]);
});

it("reveals the skip link on focus and moves to the films and filters", async () => {
  answerLibrary();
  const { user } = visit();
  await section(favorites);
  const skip = screen.getByRole("link", { name: "Skip to your films" });
  const films = await section("Films");
  expect(getComputedStyle(skip).clipPath).toBe("inset(50%)");
  await user.tab();
  await user.tab();
  await user.tab();
  expect(skip).toHaveFocus();
  expect(getComputedStyle(skip).clipPath).toBe("none");
  await user.keyboard("{Enter}");
  expect(films).toHaveFocus();
  await user.tab();
  expect(within(films).getByRole("button", { name: "Liked" })).toHaveFocus();
});

async function expectRemovalToast(id: number, reversed: boolean) {
  const name = reversed ? "Don't restore" : `Undo, Film ${id}`;
  await waitFor(() => {
    const toast = screen
      .getAllByRole("status", {
        name: "Removed from Favorites.",
      })
      .find((status) => within(status).queryByRole("button", { name }));
    if (!toast) throw new Error(`Missing removal toast with ${name}`);
    expect(toast).toBeVisible();
    if (reversed)
      expect(within(toast).getByText("Like removed.")).toBeVisible();
  });
}

function expectPress(id: number) {
  return { id, body: { press: true, user_favorite: false, time_zone } };
}

it.each([
  { control: "button", removed: 2, remaining: 1, hover: true },
  { control: "menu", removed: 1, remaining: 2, hover: false },
])(
  "presses Remove from Favorites from the row's $control and hands off focus",
  async ({ removed, remaining, hover }) => {
    const { saves } = answerLibrary();
    const { user } = visit({ hover });
    const row = await section(favorites);
    const controlName = (id: number) =>
      hover ? removeName(id) : { name: `Actions for Film ${id}` };
    await user.click(within(row).getByRole("button", controlName(removed)));
    if (!hover) {
      const menu = await screen.findByRole("menu");
      const reason =
        "Watched stays on while this film has your rating or any entries.";
      expect.soft(within(menu).queryByText(reason)).not.toBeInTheDocument();
      await user.click(
        within(menu).getByRole("menuitemcheckbox", { name: /^Watched/ }),
      );
      expect(within(menu).getByText(reason)).toBeVisible();
      await user.click(
        within(menu).getByRole("menuitem", { name: "Remove from Favorites" }),
      );
      await waitFor(() => expect(menu).not.toBeInTheDocument());
    }

    await expectRemovalToast(removed, !hover);
    await expectFilms(row, [remaining]);
    await waitFor(() =>
      expect(
        within(row).getByRole("button", controlName(remaining)),
      ).toHaveFocus(),
    );
    expect(saves).toEqual([expectPress(removed)]);
    const grid = await findGrid();
    await expectFilms(grid, [1, 2, 3]);
    await user.click(screen.getByRole("button", { name: "Liked" }));
    await expectGridFilms(hover ? [1, 2] : [2]);
  },
);

it("presses Remove from Favorites in Arrange, keeping a like unless the server reverses it", async () => {
  const { saves } = answerLibrary();
  const { user } = visit({ width: 390 });
  const { dialog } = await openArrange(user, favorites);
  await user.click(within(dialog).getByRole("button", removeName(2)));
  await expectRemovalToast(2, false);
  await waitFor(() => expectPlaces(dialog, favorites, [1]));
  expect(dialog).toBeVisible();
  await user.click(within(dialog).getByRole("button", removeName(1)));
  await expectRemovalToast(1, true);
  await waitFor(() => expect(dialog).not.toBeVisible());
  expect(saves).toEqual([expectPress(2), expectPress(1)]);
  await expectFilms(await findGrid(), [1, 2, 3]);
  await user.click(screen.getByRole("button", { name: "Liked" }));
  await expectGridFilms([2]);
});

async function move(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  id: number,
  list: string,
) {
  const field = within(dialog).getByRole("textbox", placeName(id, list));
  await user.clear(field);
  await user.type(field, "2{Enter}");
}

it("moves each list by name and leaves Next Up in order after moving Favorites", async () => {
  const { counts, moves } = answerLibrary({ nextUpOrder: [2, 1] });
  const { user, unmount } = visit();
  const visitPage = (name: string) =>
    user.click(
      within(screen.getByRole("navigation", { name: "Film pages" })).getByRole(
        "link",
        { name },
      ),
    );
  await visitPage("Watchlist");
  await expectFilms(await section(nextUp), [2, 1]);
  await visitPage("Library");
  const { dialog: favoritesDialog } = await openArrange(user, favorites);
  const readsBeforeMove = counts.favorites;
  await move(user, favoritesDialog, 2, favorites);
  await waitFor(() =>
    expect(counts.favorites).toBeGreaterThan(readsBeforeMove),
  );
  await waitFor(() => expectPlaces(favoritesDialog, favorites, [1, 2]));
  await closeArrange(user, favoritesDialog);
  await expectFilms(await section(favorites), [1, 2]);

  unmount();
  renderLibrary(<Watchlist />);
  await expectFilms(await section(nextUp), [2, 1]);
  const { dialog: nextUpDialog } = await openArrange(user, nextUp);
  await waitFor(() => expectPlaces(nextUpDialog, nextUp, [2, 1]));
  await move(user, nextUpDialog, 2, nextUp);
  await waitFor(() => expectPlaces(nextUpDialog, nextUp, [1, 2]));
  await waitFor(() =>
    expect(moves).toEqual([
      { id: 2, body: { list: "favorites", position: 2 } },
      { id: 2, body: { list: "next_up", position: 2 } },
    ]),
  );
});

const loadError = "Couldn't load Favorites.";

it("retries an unavailable first Favorites read with the grid in view", async () => {
  const { counts } = answerLibrary({ failFavoritesOn: 1 });
  const { user } = visit();
  const row = await section(favorites);
  expect(await within(row).findByText(loadError)).toBeVisible();
  const grid = await findGrid();
  await expectFilms(grid, [1, 2, 3]);
  await user.click(within(row).getByRole("button", { name: "Retry" }));
  await expectFilms(await section(favorites), [2, 1]);
  expect(screen.getByRole("grid", { name: "Films" })).toBe(grid);
  await expectFilms(grid, [1, 2, 3]);
  expect(counts.grid).toBe(1);
});

it("keeps Favorites and the grid on a later failure and retries in Arrange and the row", async () => {
  const { counts } = answerLibrary({ failFavoritesOn: 2 });
  const { user } = visit();
  const grid = await findGrid();
  await expectFilms(grid, [1, 2, 3]);
  const { dialog } = await openArrange(user, favorites);
  // Let Arrange finish setting initial focus before typing into a place field.
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Done" })).toHaveFocus(),
  );
  await move(user, dialog, 2, favorites);
  expect(await within(dialog).findByText(loadError)).toBeVisible();
  expectPlaces(dialog, favorites, [1, 2]);
  await closeArrange(user, dialog);
  const row = await section(favorites);
  expect(within(row).getByText(loadError)).toBeVisible();
  await expectFilms(row, [1, 2]);
  expect(screen.getByRole("grid", { name: "Films" })).toBe(grid);
  await expectFilms(grid, [1, 2, 3]);

  const { dialog: retryDialog } = await openArrange(user, favorites);
  await user.click(within(retryDialog).getByRole("button", { name: "Retry" }));
  await waitFor(() =>
    expect(within(retryDialog).queryByText(loadError)).not.toBeInTheDocument(),
  );
  expectPlaces(retryDialog, favorites, [1, 2]);
  await closeArrange(user, retryDialog);
  expect(within(row).queryByText(loadError)).not.toBeInTheDocument();
  expect(screen.getByRole("grid", { name: "Films" })).toBe(grid);
  await expectFilms(grid, [1, 2, 3]);
  expect(counts.grid).toBe(1);
});
