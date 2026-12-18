import { expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { server } from "@tests/mocks/server";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";

it("shows the runtime, certificate, release date and named facts once", async () => {
  const movie = createMockMovieDetail({
    tmdb_id: 578,
    title: "A summer film",
    release_date: "1975-06-20",
    runtime: 124,
    us_certification: "PG-13",
    spoken_languages: [
      { iso_639_1: "en", english_name: "English" },
      { iso_639_1: "fr", english_name: "French" },
      { iso_639_1: "de", english_name: "German" },
      { iso_639_1: "es", english_name: "Spanish" },
      { iso_639_1: "it", english_name: "Italian" },
    ],
    production_companies: [
      { id: 1, name: "Universal Pictures" },
      { id: 2, name: "Zanuck/Brown Productions" },
      { id: 3, name: "Example Films" },
      { id: 4, name: "Example Pictures" },
    ],
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/${movie.tmdb_id}`, () =>
      HttpResponse.json(movie),
    ),
  );
  renderWithRoute("/movie/:id", <MovieDetail />, {
    initialRoute: `/movie/${movie.tmdb_id}`,
  });
  await screen.findByRole("heading", { name: movie.title, level: 1 });

  expect(screen.getAllByText("2h 4m")).toHaveLength(1);
  expect(screen.getAllByText("PG-13")).toHaveLength(1);
  expect(screen.getAllByText(/June 20, 1975|6\/20\/1975/)).toHaveLength(1);
  for (const name of [
    "English",
    "French",
    "German",
    "Universal Pictures",
    "Zanuck/Brown Productions",
    "Example Films",
  ]) {
    expect(screen.getAllByText(name, { exact: false })).toHaveLength(1);
  }
  const definitions = screen.getAllByRole("definition");
  expect(definitions).toHaveLength(3);
  const [released, languages, studios] = definitions;
  expect(released).toHaveTextContent("June 20, 1975");
  expect(languages).toHaveTextContent(/^English, French, German \+2$/);
  expect(studios).toHaveTextContent(
    /^Universal Pictures, Zanuck\/Brown Productions, Example Films \+1$/,
  );
});
