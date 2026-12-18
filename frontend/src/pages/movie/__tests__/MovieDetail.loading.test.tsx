import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { act, screen } from "@tests/helpers/test-renderer";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const film = createMockMovieDetail({
  tmdb_id: 550,
  title: "Fight Club",
  overview: "An insomniac office worker...",
  release_date: "1999-10-15",
});

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});

/** holds the film's detail until released, so the page shows its loading state first */
function holdFilm() {
  const release = gate();
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, async () => {
      await release.wait;
      return HttpResponse.json(film);
    }),
  );
  return release;
}

/** the film page opened from Browse, which Back to Results returns to */
function renderFromBrowse() {
  renderWithRoutes(
    [
      {
        path: "/movie/:id",
        element: (
          <AuthContextProvider>
            <MovieDetail />
          </AuthContextProvider>
        ),
      },
      { path: "/browse", element: <h1>Browse</h1> },
    ],
    { initialRoute: "/movie/550?from=browse" },
  );
}

it("keeps keyboard focus on Back to Results as the film replaces the loading state", async () => {
  const release = holdFilm();
  renderFromBrowse();
  const user = userEvent.setup();
  await user.tab();
  expect(screen.getByRole("link", { name: "Back to Results" })).toHaveFocus();

  act(() => release.release());
  await screen.findByRole("heading", { level: 1, name: "Fight Club" });
  expect(screen.getByRole("link", { name: "Back to Results" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(
    await screen.findByRole("heading", { level: 1, name: "Browse" }),
  ).toBeVisible();
});

it("leaves focus where it is when the loading state's Back to Results no longer holds it", async () => {
  const release = holdFilm();
  renderFromBrowse();
  const user = userEvent.setup();
  await user.tab();
  act(() => screen.getByRole("link", { name: "Back to Results" }).blur());

  act(() => release.release());
  await screen.findByRole("heading", { level: 1, name: "Fight Club" });
  expect(document.body).toHaveFocus();
});
