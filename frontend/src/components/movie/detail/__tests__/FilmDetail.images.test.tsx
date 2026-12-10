import { afterEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { Link } from "react-router";
import {
  fireEvent,
  renderWithRoute,
  screen,
  waitFor,
} from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";
import type { MovieDetail as Movie } from "@/types/movie";

const film = createMockMovieDetail({
  tmdb_id: 550,
  title: "Fight Club",
  backdrop_path: "/fight-club-still.jpg",
  poster_path: "/fight-club-poster.jpg",
});
const nextFilm = createMockMovieDetail({
  tmdb_id: 551,
  title: "Second Film",
  backdrop_path: "/second-film-still.jpg",
});
const tmdb = (size: string, path: string) =>
  `https://image.tmdb.org/t/p/${size}${path}`;
const stillUrl = tmdb("w1280", "/fight-club-still.jpg");
const posterUrl = tmdb("w342", "/fight-club-poster.jpg");
const posterName = `Poster for ${film.title}`;
const filmPath = (movie: Movie) => `/movie/${movie.tmdb_id}`;
const filmHeading = (movie: Movie) =>
  screen.findByRole("heading", { name: movie.title, level: 1 });
const poster = () => screen.getByRole("img", { name: posterName });

function serve(movie: Movie) {
  server.use(
    http.get(`${apiBaseUrl}/movies/${movie.tmdb_id}`, () =>
      HttpResponse.json(movie),
    ),
  );
}

async function show(width: number, movie = film) {
  mockViewport(width, 900);
  serve(movie);
  renderWithRoute("/movie/:id", <MovieDetail />, {
    initialRoute: filmPath(movie),
  });
  await filmHeading(movie);
}

function pictureSources() {
  const image = screen.getByAltText("");
  // a picture's sources are not exposed in the accessibility tree
  // eslint-disable-next-line testing-library/no-node-access
  const sources = image.parentElement?.querySelectorAll("source");
  return Array.from(sources ?? []);
}

function expectBackBeforeFilmContent() {
  const back = screen.getByRole("link", { name: "Back to Results" });
  expect(back).toAppearBefore(poster());
  expect(back).toAppearBefore(
    screen.getByRole("heading", { name: film.title, level: 1 }),
  );
}

afterEach(() => vi.restoreAllMocks());

it("shows a decorative, cropped still with the wide sources before it loads", async () => {
  await show(1280);

  expect(screen.queryByAltText("")).toHaveAttribute("src", stillUrl);
  const image = screen.getByAltText("");
  expect(image).toHaveAttribute("alt", "");
  expect(image).not.toHaveAttribute("srcset");
  const sources = pictureSources();
  expect(sources).toHaveLength(1);
  expect(sources[0]).toHaveAttribute(
    "media",
    "(min-width: 80rem), (min-resolution: 2dppx)",
  );
  expect(sources[0]).toHaveAttribute(
    "srcset",
    tmdb("original", "/fight-club-still.jpg"),
  );
  const style = getComputedStyle(image);
  expect(style.objectFit).toBe("cover");
  expect(style.objectPosition).toBe("50% 28%");
  expect(style.transform).toBe("none");
});

it("shows the whole still with just w1280 in the narrow layout before it loads", async () => {
  await show(800);

  expect(screen.queryByAltText("")).toHaveAttribute("src", stillUrl);
  const image = screen.getByAltText("");
  expect(image).not.toHaveAttribute("srcset");
  expect(pictureSources()).toHaveLength(0);
  expect(getComputedStyle(image).objectFit).toBe("contain");
});

it.each([1280, 800])(
  "starts with the back link when there is no still at %i px",
  async (width) => {
    await show(width, { ...film, backdrop_path: null });

    expect(screen.queryByAltText("")).not.toBeInTheDocument();
    expectBackBeforeFilmContent();
  },
);

it.each([1280, 800])(
  "removes a failed still and starts with the back link at %i px",
  async (width) => {
    await show(width);

    expect(screen.queryByAltText("")).toHaveAttribute("src", stillUrl);
    fireEvent.error(screen.getByAltText(""));
    await waitFor(() =>
      expect(screen.queryByAltText("")).not.toBeInTheDocument(),
    );
    expectBackBeforeFilmContent();
  },
);

it("tries the next film's still when returning directly to a previously read film", async () => {
  mockViewport(1280, 900);
  serve(film);
  serve(nextFilm);
  const user = userEvent.setup();
  renderWithRoute(
    "/movie/:id",
    <>
      <Link to={filmPath(film)}>Open {film.title}</Link>
      <Link to={filmPath(nextFilm)}>Open {nextFilm.title}</Link>
      <MovieDetail />
    </>,
    { initialRoute: filmPath(nextFilm) },
  );
  await filmHeading(nextFilm);

  await user.click(screen.getByRole("link", { name: `Open ${film.title}` }));
  await filmHeading(film);
  expect(screen.queryByAltText("")).toHaveAttribute("src", stillUrl);
  fireEvent.error(screen.getByAltText(""));
  await waitFor(() =>
    expect(screen.queryByAltText("")).not.toBeInTheDocument(),
  );

  await user.click(
    screen.getByRole("link", { name: `Open ${nextFilm.title}` }),
  );
  await filmHeading(nextFilm);
  expect(screen.queryByAltText("")).toHaveAttribute(
    "src",
    tmdb("w1280", "/second-film-still.jpg"),
  );
});

it.each([1280, 800])(
  "names the poster for the film at %i px",
  async (width) => {
    await show(width);

    expect(poster()).toHaveAttribute("alt", posterName);
  },
);

it("offers both poster densities in the wide layout", async () => {
  await show(1280);

  expect(poster()).toHaveAttribute("src", posterUrl);
  expect(poster()).toHaveAttribute(
    "srcset",
    `${posterUrl} 1x, ${tmdb("w500", "/fight-club-poster.jpg")} 2x`,
  );
});

it("uses only w342 for the poster in the narrow layout", async () => {
  await show(800);

  expect(poster()).toHaveAttribute("src", posterUrl);
  expect(poster()).not.toHaveAttribute("srcset");
});

it.each([1280, 800])(
  "shows a named placeholder when there is no poster at %i px",
  async (width) => {
    await show(width, { ...film, poster_path: null });

    expect(poster()).not.toHaveAttribute("src");
  },
);

it.each([1280, 800])(
  "replaces a failed poster with a named placeholder at %i px",
  async (width) => {
    await show(width);

    fireEvent.error(poster());
    await waitFor(() => expect(poster()).not.toHaveAttribute("src"));
  },
);
