import { Route, Routes } from "react-router";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import Library from "@/pages/user/Library";
import LibraryHistory from "@/pages/user/LibraryHistory";
import {
  filmPage,
  prepareLibrary,
  renderLibrary,
} from "@tests/helpers/library";
import { historyEntry, historyPage } from "@tests/helpers/history";
import { gate } from "@tests/helpers/web-locks";
import {
  mockEntryCreate,
  createMockMovieListItem,
  createMockMovieSuggestion,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const today = "2026-11-14";
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-14T18:00:00Z"));
  prepareLibrary();
  act(() => toaster.remove());
});
afterEach(() => {
  act(() => toaster.remove());
  vi.useRealTimers();
});

for (const page of ["Library", "History"]) {
  it.each([
    ["immediate", false],
    ["delayed", true],
  ] as const)(
    `${page} logs from empty and focuses its heading with %s refresh`,
    async (_, delayed) => {
      let saved = false;
      const refreshed = gate();
      const initial = createMockUserMovieData({ tmdb_id: 1 });
      const record = {
        ...initial,
        user_watched: true,
        has_entries: true,
        last_logged_on: today,
      };
      const suggestion = createMockMovieSuggestion({
        title: "Film 1",
        year: 2020,
      });
      const film = createMockMovieListItem({
        tmdb_id: suggestion.tmdb_id,
        title: suggestion.title,
        release_date: "2020-01-01",
        poster_path: suggestion.poster_path,
      });
      const entry = {
        id: 1,
        tmdb_id: 1,
        watched_on: today,
        rating: null,
        review: null,
        rewatch: false,
      };
      server.use(
        http.get(
          `${apiBaseUrl}/user-movie-data/movies`,
          async ({ request }) => {
            const params = new URL(request.url).searchParams;
            if (params.get("favorite") === "true")
              return HttpResponse.json(filmPage([], 1, 0));
            if (params.get("watched") !== "true") return;
            if (saved && delayed) await refreshed.wait;
            return HttpResponse.json({
              ...filmPage(saved ? [1] : [], 1, saved ? 1 : 0),
              results: saved ? [{ ...film, user_movie_data: record }] : [],
            });
          },
        ),
        http.get(`${apiBaseUrl}/user-movie-data/history`, async () => {
          if (saved && delayed) await refreshed.wait;
          return HttpResponse.json(
            historyPage(
              saved
                ? [
                    historyEntry(1, {
                      title: film.title,
                      day: today,
                      watched_on: today,
                    }),
                  ]
                : [],
            ),
          );
        }),
        http.get(`${apiBaseUrl}/movies/suggestions`, () =>
          HttpResponse.json([suggestion]),
        ),
        http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
          HttpResponse.json({
            record: saved ? record : initial,
            entries: saved ? [entry] : [],
          }),
        ),
        http.post(
          `${apiBaseUrl}/user-movie-data/1/entries`,
          async ({ request }) => {
            const body = await request.json();
            expect(body).toMatchObject({
              watched_on: today,
              rating: null,
              review: null,
              rewatch: false,
            });
            expect(body).not.toHaveProperty("liked");
            saved = true;
            return HttpResponse.json(
              mockEntryCreate({ record, entry }, initial),
              { status: 201 },
            );
          },
        ),
      );
      renderLibrary(
        <EntryDialogHost>
          <Routes>
            <Route path="/library" element={<Library />} />
            <Route path="/history" element={<LibraryHistory />} />
          </Routes>
          <Toaster />
        </EntryDialogHost>,
        page === "Library" ? "/library" : "/history",
      );
      const empty =
        page === "Library" ? "Your Library is empty" : "Your history is empty";
      await screen.findByText(empty);
      const expectHeadingFocus = () =>
        expect(
          screen.getByRole("heading", { name: page, level: 1 }),
        ).toHaveFocus();
      const user = userEvent.setup();
      try {
        await user.click(screen.getByRole("button", { name: "Log a film" }));
        const dialog = await screen.findByRole("dialog", {
          name: "Review or log",
        });
        expect(
          within(dialog).getByRole("switch", { name: "Watched on" }),
        ).toBeChecked();
        expect(within(dialog).getByLabelText("Date watched")).toHaveValue(
          today,
        );
        await user.type(
          within(dialog).getByRole("combobox", { name: "Film" }),
          "Film",
        );
        await user.click(
          await screen.findByRole("option", {
            name: "Film 1 2020",
          }),
        );
        const save = within(dialog).getByRole("button", {
          name: "Save",
        });
        await waitFor(() => expect(save).toBeEnabled());
        await user.click(save);
        await waitFor(() =>
          expect(
            screen.queryByRole("dialog", { name: "Review or log" }),
          ).not.toBeInTheDocument(),
        );
        if (delayed) {
          // the empty-state opener can outlive the dialog while its list refresh is pending
          expect(
            screen.getByRole("button", { name: "Log a film" }),
          ).toBeVisible();
          await waitFor(expectHeadingFocus);
        }
      } finally {
        await act(async () => refreshed.release());
      }
      expect(
        (await screen.findAllByRole("link", { name: "Film 1" }))[0],
      ).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Log a film" }),
      ).not.toBeInTheDocument();
      await waitFor(expectHeadingFocus);
    },
  );
}
