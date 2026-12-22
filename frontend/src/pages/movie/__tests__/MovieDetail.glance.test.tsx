import { afterEach, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { fireEvent, screen, within } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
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

const bandName = { name: "Film credits" };

afterEach(() => vi.restoreAllMocks());

it.each([
  { width: 390, band: false },
  { width: 800, band: true },
  { width: 1280, band: true },
])(
  "links the directing credit, available band and both rows at $width px",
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
    const credited: HTMLElement[] = [];

    for (const [rowName, people] of [
      ["Cast", cast],
      ["Crew", crew],
    ] as const) {
      const row = within(screen.getByRole("region", { name: rowName }));
      for (const { id, name } of people) {
        const rowLink = row.getByRole("link", { name });
        expect(rowLink).toBeVisible();
        expect(rowLink).toHaveAttribute("href", `/person/${id}`);
        const rowName = within(rowLink).getByText(name, { exact: true });
        credited.push(rowLink);
        const creditNames = screen
          .getAllByText(name, { exact: true })
          .filter((element) => element !== rowName);
        expect(creditNames).toHaveLength(creditIds.includes(id) ? 1 : 0);
        if (creditIds.includes(id)) {
          const link = screen
            .getAllByRole("link", { name })
            .find((link) => link !== rowLink);
          const creditName = creditNames[0];
          if (!link || !creditName)
            throw new Error(`Missing the credit link for ${name}`);
          expect(link).toHaveAttribute("href", `/person/${id}`);
          expect(link).toContainElement(creditName);
          credited.push(link);
        }
      }
    }

    // Tab reaches each credit and the film's external link
    const user = userEvent.setup();
    const moreOnTmdb = screen.getByRole("link", { name: /^More on TMDB/ });
    const reached = new Set<Element>();
    for (let press = 0; press < 80; press++) {
      await user.tab();
      // the focused element may have no role to query it by
      // eslint-disable-next-line testing-library/no-node-access
      const focused = document.activeElement;
      if (focused) reached.add(focused);
      if (focused === document.body) break;
    }
    for (const link of [...credited, moreOnTmdb])
      expect(reached.has(link)).toBe(true);

    const links = screen.getAllByRole("link");
    expect(
      links.filter((link) =>
        link.getAttribute("href")?.startsWith("https://www.themoviedb.org/"),
      ),
    ).toEqual([
      screen.getByRole("link", {
        name: "More on TMDB, opens TMDB in a new tab",
      }),
      screen.getByRole("link", {
        name: "Full cast and crew, opens TMDB in a new tab",
      }),
    ]);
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
