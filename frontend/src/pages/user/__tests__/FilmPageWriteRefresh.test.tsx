import { useState } from "react";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, onTestFinished } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { FilmPanel } from "@/components/movie/tracking/FilmPanel";
import { apiBaseUrl } from "@/config/baseUrls";
import type {
  EntryInput,
  UserMovieDataPatchSchema,
} from "@/services/userMovieDataService";
import type { MovieDetail } from "@/types/movie";
import { prepareLibrary, renderLibrary } from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import {
  createMockMovieDetail,
  createMockMovieListItem,
  createMockUserMovieData,
  mockEntryCreate,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import Library from "@/pages/user/Library";
import Watchlist from "@/pages/user/Watchlist";

beforeEach(() => {
  prepareLibrary();
  mockViewport(1280, 800, false);
  supplyListGeometry({ x: 800 });
});
afterEach(() => act(() => toaster.remove()));

function FilmAndList({
  movie,
  favorites,
}: {
  movie: MovieDetail;
  favorites: boolean;
}) {
  const [showList, setShowList] = useState(false);
  const Page = favorites ? Library : Watchlist;
  return (
    <EntryDialogHost>
      <FilmPanel movie={movie} />
      <button onClick={() => setShowList(true)}>Open film lists</button>
      {showList && <Page />}
      <Toaster />
    </EntryDialogHost>
  );
}

it.each([
  {
    list: "Next Up",
    write: "marking a film Watched",
    action: "Watched",
    toast: "Marked as watched",
  },
  {
    list: "Next Up",
    write: "reversing a Watched press",
    action: "Reverse",
    toast: "Marked as not watched",
  },
  {
    list: "Next Up",
    write: "logging a viewing",
    action: "Log",
    toast: "Logged",
  },
  {
    list: "Favorites",
    write: "removing a Like",
    action: "Like",
    toast: "Like removed",
  },
] as const)(
  "shows saved membership in $list when its first read overlaps $write",
  async ({ list, action, toast }) => {
    const favorites = list === "Favorites";
    const ranked = favorites
      ? { user_favorite: true, user_watched: true, user_liked: true }
      : { user_next_up: true, user_on_watchlist: true };
    const initial = createMockUserMovieData({ tmdb_id: 1, ...ranked });
    const watched = createMockUserMovieData({ tmdb_id: 1, user_watched: true });
    const otherFilm = createMockMovieListItem({
      tmdb_id: 2,
      title: "Film 2",
      user_movie_data: createMockUserMovieData({ tmdb_id: 2, ...ranked }),
    });
    let record = initial;
    const firstRead = gate();
    const readStarted = gate();
    let first = true;
    onTestFinished(firstRead.release);
    const url = `${apiBaseUrl}/user-movie-data`;
    server.use(
      http.get(`${url}/movies`, async ({ request }) => {
        const response = libraryMoviesResponse(request, [
          createMockMovieListItem({
            tmdb_id: 1,
            title: "Film 1",
            user_movie_data: record,
          }),
          otherFilm,
        ]);
        if (
          first &&
          new URL(request.url).searchParams.get("sort") === "place"
        ) {
          first = false;
          readStarted.release();
          await firstRead.wait;
        }
        return response;
      }),
      http.patch<never, UserMovieDataPatchSchema>(
        `${url}/1`,
        async ({ request }) => {
          const body = await request.json();
          const before = record;
          const reversed = action === "Reverse" && body.user_watched === false;
          if (
            body.press !== true ||
            (favorites
              ? body.user_liked !== false
              : body.user_watched !== !before.user_watched)
          )
            return HttpResponse.json(
              { detail: "Unexpected press" },
              { status: 422 },
            );
          record = reversed ? initial : watched;
          return HttpResponse.json({
            ...mockMovieSave(record, before),
            reversed,
          });
        },
      ),
      http.get(`${url}/1/entries`, () =>
        HttpResponse.json({ record, entries: [] }),
      ),
      http.post<never, EntryInput>(`${url}/1/entries`, async ({ request }) => {
        const { watched_on, rating, review, rewatch } = await request.json();
        if (!watched_on)
          return HttpResponse.json(
            { detail: "Expected a viewing date" },
            { status: 422 },
          );
        const before = record;
        record = { ...watched, has_entries: true, last_logged_on: watched_on };
        return HttpResponse.json(
          mockEntryCreate(
            {
              record,
              entry: {
                id: 1,
                tmdb_id: 1,
                watched_on,
                rating: rating ?? null,
                review: review ?? null,
                rewatch: rewatch ?? false,
              },
            },
            before,
          ),
          { status: 201 },
        );
      }),
    );

    renderLibrary(
      <FilmAndList
        movie={createMockMovieDetail({ user_movie_data: initial })}
        favorites={favorites}
      />,
      favorites ? "/library" : "/watchlist",
    );
    const user = userEvent.setup();
    if (action === "Reverse") {
      const button = screen.getByRole("button", {
        name: "Watched",
        pressed: false,
      });
      await waitFor(() =>
        expect(button).not.toHaveAttribute("aria-disabled", "true"),
      );
      await user.click(button);
      await screen.findByRole("status", { name: "Marked as watched" });
    }
    await user.click(screen.getByRole("button", { name: "Open film lists" }));
    await readStarted.wait;
    if (action === "Log") {
      await user.click(screen.getByRole("button", { name: "Review or log" }));
      const dialog = within(
        await screen.findByRole("dialog", { name: "Review or log" }),
      );
      const date = dialog.getByRole("switch", { name: "Watched on" });
      await waitFor(() => expect(date).toBeEnabled());
      await user.click(date);
      await user.click(dialog.getByRole("button", { name: "Save" }));
    } else {
      await user.click(
        screen.getByRole("button", {
          name: action === "Reverse" ? "Watched" : action,
        }),
      );
    }
    await screen.findByRole("status", { name: toast });
    firstRead.release();

    const row = within(await screen.findByRole("region", { name: list }));
    expect(await row.findByRole("article", { name: "Film 2" })).toBeVisible();
    expect(
      row
        .getAllByRole("article")
        .map((card) => card.getAttribute("aria-label")),
    ).toEqual(action === "Reverse" ? ["Film 1", "Film 2"] : ["Film 2"]);
  },
);
