import { afterEach, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { fireEvent, screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";
import type { MovieDetail as Movie } from "@/types/movie";

const cast = [
  { id: 1, name: "First Actor" },
  { id: 2, name: "Second Actor" },
  { id: 3, name: "Third Actor" },
  { id: 4, name: "Fourth Actor" },
];
const crew = [
  { id: 5, name: "First Director", job: "Director" },
  { id: 6, name: "Second Director", job: "Director" },
  { id: 7, name: "Third Director", job: "Director" },
  { id: 8, name: "First Writer", job: "Writer" },
  { id: 9, name: "Second Writer", job: "Screenplay" },
  { id: 10, name: "Editor", job: "Editor" },
];

async function show(width: number, overrides: Partial<Movie>) {
  mockViewport(width, 900);
  const movie = createMockMovieDetail(overrides);
  server.use(
    http.get(`${apiBaseUrl}/movies/${movie.tmdb_id}`, () =>
      HttpResponse.json(movie),
    ),
  );
  renderWithRoute("/movie/:id", <MovieDetail />, {
    initialRoute: `/movie/${movie.tmdb_id}`,
  });
  await screen.findByRole("heading", { name: movie.title, level: 1 });
}

const linkName = (name: string) => `${name}, opens TMDB in a new tab`;
const bandName = { name: "Film credits" };

afterEach(() => vi.restoreAllMocks());

it.each([
  { width: 390, band: false },
  { width: 800, band: true },
  { width: 1280, band: true },
])(
  "shows the directing credit and the available band and people links at $width px",
  async ({ width, band }) => {
    await show(width, { cast, crew });

    expect(screen.getByText("Directed by", { exact: true })).toBeVisible();
    if (band) {
      const billing = within(screen.getByRole("region", bandName));
      expect(billing.getByText("Written by", { exact: true })).toBeVisible();
      expect(billing.getByText("Starring", { exact: true })).toBeVisible();
    } else {
      expect(screen.queryByRole("region", bandName)).not.toBeInTheDocument();
    }
    const creditIds = band ? [1, 2, 3, 5, 6, 8, 9] : [5, 6];

    for (const [rowName, people] of [
      ["Cast", cast],
      ["Crew", crew],
    ] as const) {
      const row = within(screen.getByRole("region", { name: rowName }));
      for (const { id, name } of people) {
        const rowLink = row.getByRole("link", { name: linkName(name) });
        const creditLinks = screen
          .queryAllByRole("link", { name: linkName(name) })
          .filter((link) => link !== rowLink);
        expect(creditLinks).toHaveLength(creditIds.includes(id) ? 1 : 0);
        for (const link of [rowLink, ...creditLinks]) {
          expect(link).toHaveAttribute(
            "href",
            `https://www.themoviedb.org/person/${id}`,
          );
          expect(link).toHaveAttribute("target", "_blank");
          expect(link).toHaveAttribute("rel", "noopener noreferrer");
        }
      }
    }
  },
);

it.each([
  { width: 1280, imagesFail: false },
  { width: 390, imagesFail: true },
])(
  "shows only available film details at $width px",
  async ({ width, imagesFail }) => {
    await show(width, {
      backdrop_path: imagesFail ? "/broken-still.jpg" : null,
      poster_path: imagesFail ? "/broken-poster.jpg" : null,
      tagline: "",
      overview: "",
      cast: [],
      crew: [],
      release_date: null,
      runtime: 0,
      us_certification: null,
      genres: [],
      genre_ids: [],
      spoken_languages: [],
      production_companies: [],
      vote_count: 0,
    });

    const poster = () =>
      screen.getByRole("img", { name: "Poster for Test Movie" });
    if (imagesFail) {
      fireEvent.error(screen.getByAltText(""));
      fireEvent.error(poster());
    }
    expect(screen.queryByAltText("")).not.toBeInTheDocument();
    expect(poster()).not.toHaveAttribute("src");
    expect(screen.getByText("Not yet rated")).toBeVisible();
    expect(screen.getByRole("link", { name: /^More on TMDB/ })).toBeVisible();
    expect(screen.queryByRole("region", bandName)).not.toBeInTheDocument();
    for (const role of ["term", "definition"]) {
      expect(screen.queryByRole(role)).not.toBeInTheDocument();
    }
    for (const name of ["Cast", "Crew"]) {
      expect(screen.queryByRole("region", { name })).not.toBeInTheDocument();
    }
    expect(
      screen.queryByRole("button", { name: "Read more" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        /Directed by|Written and directed by|Written by|Starring|•|^\+?0(?:h 0m)?$/i,
      ),
    ).not.toBeInTheDocument();
  },
);
