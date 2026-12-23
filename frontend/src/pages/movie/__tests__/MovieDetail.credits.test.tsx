import { expect, it } from "vitest";
import { http, HttpResponse } from "msw/http";
import { screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { server } from "@tests/mocks/server";
import {
  createMockMovieDetail,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";
import { setAuthTokens } from "@/utilities/tokenUtils";

it("shows cast with its film link, then crew, then the visitor's log", async () => {
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
  const record = createMockUserMovieData({ tmdb_id: 550, has_entries: true });
  const movie = createMockMovieDetail({
    tmdb_id: 550,
    user_movie_data: record,
    cast: [{ id: 1, name: "Actor", character: "Detective" }],
    crew: [
      { id: 2, name: "Filmmaker", job: "Writer" },
      { id: 2, name: "Filmmaker", job: "Director" },
    ],
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () => HttpResponse.json(movie)),
    http.get(`${apiBaseUrl}/user-movie-data/550/entries`, () =>
      HttpResponse.json({
        record,
        entries: [
          {
            id: 8,
            tmdb_id: 550,
            watched_on: "2026-11-14",
            rating: 7,
            review: "",
            rewatch: false,
          },
        ],
      }),
    ),
  );
  renderWithRoute(
    "/movie/:id",
    <AuthContextProvider>
      <EntryDialogHost>
        <MovieDetail />
      </EntryDialogHost>
    </AuthContextProvider>,
    { initialRoute: "/movie/550" },
  );
  const log = await screen.findByRole("region", { name: "Your log" });
  const cast = screen.getByRole("region", { name: "Cast" });
  const crew = screen.getByRole("region", { name: "Crew" });
  expect(
    screen
      .getAllByRole("region")
      .filter((row) => [cast, crew, log].includes(row)),
  ).toEqual([cast, crew, log]);

  const castLink = within(cast).getByRole("link", {
    name: "Full cast and crew, opens TMDB in a new tab",
  });
  const movieLink = screen.getByRole("link", {
    name: "More on TMDB, opens TMDB in a new tab",
  });
  const actor = within(cast).getByRole("listitem");
  const filmmaker = within(crew).getByRole("listitem");
  expect(within(actor).getByText("Actor", { exact: true })).toBeVisible();
  expect(
    within(filmmaker).getByText("Filmmaker", { exact: true }),
  ).toBeVisible();
  expect(actor).toHaveTextContent("Detective");
  expect(filmmaker).toHaveTextContent("Director, Writer");

  const links = screen.getAllByRole("link");
  expect(within(actor).getByRole("link", { name: "Actor" })).toHaveAttribute(
    "href",
    "/person/1",
  );
  const filmmakerLinks = screen.getAllByRole("link", { name: "Filmmaker" });
  expect(filmmakerLinks).toHaveLength(2);
  expect(filmmakerLinks).toContain(
    within(filmmaker).getByRole("link", { name: "Filmmaker" }),
  );
  for (const link of filmmakerLinks)
    expect(link).toHaveAttribute("href", "/person/2");
  expect(
    links.filter((link) =>
      link.getAttribute("href")?.startsWith("https://www.themoviedb.org/"),
    ),
  ).toEqual([movieLink, castLink]);

  for (const [link, href] of [
    [movieLink, "https://www.themoviedb.org/movie/550"],
    [castLink, "https://www.themoviedb.org/movie/550/cast"],
  ] as const) {
    expect(link).toHaveAttribute("href", href);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});
