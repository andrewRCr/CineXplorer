import userEvent from "@testing-library/user-event";
import {
  expectWaitingPicture,
  loadPicture,
  pictureBox,
} from "@tests/helpers/picture";
import { styleSystem } from "@tests/helpers/theme-styles";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import MovieCard from "@/components/movie/MovieCard";
import { FilmPoster } from "@/components/movie/sections/FilmPoster";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import {
  clearFilmOpening,
  filmOpeningClick,
  recordFilmOpening,
} from "@/components/navigation/filmOpeningNote";
import { gate } from "@tests/helpers/web-locks";
import {
  fireEvent,
  renderWithRoute,
  renderWithRoutes,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import {
  createMockMovieDetail,
  createMockMovieListItem,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";
import type { MovieDetail as Movie } from "@/types/movie";

const film = createMockMovieDetail({
  tmdb_id: 550,
  title: "Fight Club",
  backdrop_path: "/fight-club-still.jpg",
  backdrop_aim: null,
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
    system: styleSystem,
  });
  await filmHeading(movie);
}

function pictureSources(image = screen.getByAltText("")) {
  // a picture's sources are not exposed in the accessibility tree
  // eslint-disable-next-line testing-library/no-node-access
  const sources = image.parentElement?.querySelectorAll("source");
  return Array.from(sources ?? []);
}

/** reads the film again in place, as a refresh after its data goes stale does */
function Refresh() {
  const queryClient = useQueryClient();
  return (
    <button type="button" onClick={() => void queryClient.invalidateQueries()}>
      Refresh
    </button>
  );
}

function expectBackBeforeFilmContent() {
  const back = screen.getByRole("link", { name: "Back to Results" });
  expect(back).toAppearBefore(poster());
  expect(back).toAppearBefore(
    screen.getByRole("heading", { name: film.title, level: 1 }),
  );
}

afterEach(() => vi.restoreAllMocks());

it.each([1280, 800])(
  "shows a decorative, cropped still with the wide sources at %i px before it loads",
  async (width) => {
    await show(width);

    expect(screen.queryByAltText("")).toHaveAttribute("src", stillUrl);
    const image = screen.getByAltText("");
    expectWaitingPicture(image, "background");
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
  },
);

it("shows a cropped still with just w1280 on a phone before it loads", async () => {
  await show(390);

  expect(screen.queryByAltText("")).toHaveAttribute("src", stillUrl);
  const image = screen.getByAltText("");
  expect(image).not.toHaveAttribute("srcset");
  expect(pictureSources()).toHaveLength(0);
  expect(getComputedStyle(image).objectFit).toBe("cover");
});

it("places the band's still by the film's aim before it loads", async () => {
  const width = 390;
  const height = 180;
  const aim = { x: 0.5, y: 0.5, aspect: 1.5 };
  await show(width, { ...film, backdrop_aim: aim });

  const image = screen.getByAltText("");
  const box = pictureBox(image);
  box.style.width = `${width}px`;
  box.style.height = `${height}px`;

  const scaledHeight = width / aim.aspect;
  const top = Math.max(
    height - scaledHeight,
    Math.min(0, height / 3 - aim.y * scaledHeight),
  );
  expect(getComputedStyle(image).objectPosition).toBe(`0px ${top}px`);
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
      <Link to={filmPath(film)} onClick={filmOpeningClick(film)}>
        Open {film.title}
      </Link>
      <Link to={filmPath(nextFilm)} onClick={filmOpeningClick(nextFilm)}>
        Open {nextFilm.title}
      </Link>
      <MovieDetail />
    </>,
    { initialRoute: filmPath(nextFilm) },
  );
  await filmHeading(nextFilm);

  await user.click(screen.getByRole("link", { name: `Open ${film.title}` }));
  await filmHeading(film);
  await screen.findByRole("region", { name: "Your film" });
  expect(screen.queryByAltText("")).toHaveAttribute("src", stillUrl);
  fireEvent.error(screen.getByAltText(""));
  await waitFor(() =>
    expect(screen.queryByAltText("")).not.toBeInTheDocument(),
  );

  await user.click(
    screen.getByRole("link", { name: `Open ${nextFilm.title}` }),
  );
  await filmHeading(nextFilm);
  await screen.findByRole("region", { name: "Your film" });
  expect(screen.queryByAltText("")).toHaveAttribute(
    "src",
    tmdb("w1280", "/second-film-still.jpg"),
  );
});

it("tries new image paths when the same film is read again after its images failed", async () => {
  mockViewport(1280, 900);
  serve(film);
  const user = userEvent.setup();
  renderWithRoute(
    "/movie/:id",
    <>
      <Refresh />
      <MovieDetail />
    </>,
    { initialRoute: filmPath(film) },
  );
  await filmHeading(film);
  fireEvent.error(screen.getByAltText(""));
  fireEvent.error(poster());
  await waitFor(() =>
    expect(screen.queryByAltText("")).not.toBeInTheDocument(),
  );
  await waitFor(() => expect(poster()).not.toHaveAttribute("src"));

  serve({
    ...film,
    backdrop_path: "/fight-club-still-new.jpg",
    poster_path: "/fight-club-poster-new.jpg",
  });
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() =>
    expect(screen.queryByAltText("")).toHaveAttribute(
      "src",
      tmdb("w1280", "/fight-club-still-new.jpg"),
    ),
  );
  expect(poster()).toHaveAttribute(
    "src",
    tmdb("w342", "/fight-club-poster-new.jpg"),
  );
});

it.each([1280, 800])(
  "names the poster for the film at %i px",
  async (width) => {
    await show(width);

    expectWaitingPicture(poster());
    expect(poster()).toHaveAttribute("alt", posterName);
  },
);

it.each([1280, 800, 390])(
  "offers both poster densities at %i px",
  async (width) => {
    await show(width);

    expect(poster()).toHaveAttribute("src", posterUrl);
    expect(poster()).not.toHaveAttribute("srcset");
    const sources = pictureSources(poster());
    expect(sources).toHaveLength(1);
    expect(sources[0]).toHaveAttribute("media", "(min-resolution: 2dppx)");
    expect(sources[0]).toHaveAttribute(
      "srcset",
      tmdb("w500", "/fight-club-poster.jpg"),
    );
  },
);

type PosterSource = "card" | "calendar" | "row";

function openFromPoster(source: PosterSource, seen: boolean) {
  const movie = {
    ...film,
    backdrop_path: null,
    poster_path: `/${source}-${seen}-opening.jpg`,
  };
  const card = createMockMovieListItem(movie);
  mockViewport(1280, 900);
  const matchMedia = vi.mocked(window.matchMedia).getMockImplementation();
  if (!matchMedia) throw new Error("Expected a viewport media mock");
  vi.mocked(window.matchMedia).mockImplementation((query) =>
    query === "(min-resolution: 2dppx)"
      ? { ...matchMedia(query), matches: true }
      : matchMedia(query),
  );
  serve(movie);
  onTestFinished(() => clearFilmOpening(movie.tmdb_id));
  const small = tmdb("w342", movie.poster_path);
  const large = tmdb("w500", movie.poster_path);
  renderWithRoutes(
    [
      {
        path: "/",
        element:
          source === "card" ? (
            <MovieCard movie={card} showControls={false} />
          ) : (
            <>
              {source === "row" && seen && (
                <FilmPoster film={{ ...card, title: "Earlier poster" }} />
              )}
              <Link to={filmPath(movie)} onClick={filmOpeningClick(card)}>
                {source === "calendar" ? (
                  <FilmPoster film={card} />
                ) : (
                  <TmdbPicture
                    src={tmdb("w92", movie.poster_path)}
                    alt={movie.title}
                  />
                )}
                Open film
              </Link>
            </>
          ),
      },
      { path: "/movie/:id", element: <MovieDetail /> },
    ],
    { system: styleSystem },
  );
  if (source === "row" && seen) {
    loadPicture(screen.getByRole("img", { name: "Earlier poster" }));
  }
  loadPicture(screen.getByRole("img", { name: movie.title }));
  fireEvent.click(
    screen.getByRole("link", {
      name: source === "card" ? movie.title : /Open film/,
    }),
  );
  expect(
    screen.getByRole("heading", { name: movie.title, level: 1 }),
  ).toBeVisible();
  return { small, large };
}

it.each(["card", "calendar", "row"] satisfies PosterSource[])(
  "opens from a %s on the previously shown w342 until w500 covers it",
  async (source) => {
    const { small, large } = openFromPoster(source, true);
    const replacement = poster();
    const box = expectWaitingPicture(replacement);
    const underneath = within(box).getByAltText("");
    expect(underneath).toHaveAttribute("src", small);
    expect(underneath).not.toHaveAttribute("srcset");
    expect(underneath).toBeVisible();
    expect(within(box).getAllByRole("img")).toEqual([replacement]);

    loadPicture(replacement, large);
    expect(replacement).toBeVisible();
    expect(underneath).not.toBeInTheDocument();
    await screen.findByRole("region", { name: "Your film" });
  },
);

it("keeps the plain box for a w92 row until the film's own poster loads or fails", async () => {
  openFromPoster("row", false);
  const box = expectWaitingPicture(poster());
  expect(within(box).queryByAltText("")).toBeNull();
  await screen.findByRole("region", { name: "Your film" });
  fireEvent.error(poster());
  expect(poster()).not.toHaveAttribute("src");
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

it.each([
  { notePath: null, detailPath: null, before: false, after: false },
  { notePath: undefined, detailPath: null, before: true, after: false },
  {
    notePath: null,
    detailPath: film.backdrop_path,
    before: false,
    after: true,
  },
  {
    notePath: film.backdrop_path,
    detailPath: film.backdrop_path,
    before: true,
    after: false,
  },
])(
  "settles the still's room from $notePath to $detailPath",
  async ({ notePath, detailPath, before, after }) => {
    mockViewport(1280, 900);
    const details = gate();
    const movie = { ...film, backdrop_path: detailPath };
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, async () => {
        await details.wait;
        return HttpResponse.json(movie);
      }),
    );
    recordFilmOpening({ ...movie, backdrop_path: notePath });
    onTestFinished(() => clearFilmOpening(movie.tmdb_id));
    renderWithRoute("/movie/:id", <MovieDetail />, {
      initialRoute: filmPath(movie),
      system: styleSystem,
    });
    try {
      expect(
        screen.getByRole("heading", { name: film.title, level: 1 }),
      ).toBeVisible();
      const back = screen.getByRole("link", { name: "Back to Results" });
      // the link's backing is absolutely placed over the band and in the grid when the band is absent
      // eslint-disable-next-line testing-library/no-node-access
      const backing = back.parentElement?.parentElement;
      if (!backing) throw new Error("Expected the Back link's backing");
      if (before) {
        expect(backing).toHaveStyle({ position: "absolute" });
      } else {
        expect(backing).not.toHaveStyle({ position: "absolute" });
      }
      if (notePath) {
        fireEvent.error(screen.getByAltText(""));
        expect(screen.queryByAltText("")).not.toBeInTheDocument();
        expect(backing).toHaveStyle({ position: "absolute" });
      } else {
        expect(screen.queryByAltText("")).not.toBeInTheDocument();
      }
      details.release();
      await screen.findByRole("region", { name: "Your film" });
      expect(screen.getByRole("link", { name: "Back to Results" })).toBe(back);
      if (after) {
        expect(backing).toHaveStyle({ position: "absolute" });
        expect(screen.getByAltText("")).toHaveAttribute("src", stillUrl);
        expect(screen.getByAltText("")).toHaveStyle({ opacity: "0" });
        loadPicture(screen.getByAltText(""), stillUrl);
        expect(backing).toHaveStyle({ position: "absolute" });
      } else {
        expect(backing).not.toHaveStyle({ position: "absolute" });
      }
    } finally {
      details.release();
    }
  },
);

it("keeps a shown still and its framing through a delayed and failed refresh", async () => {
  const movie = {
    ...film,
    backdrop_path: "/refreshed-still.jpg",
    backdrop_aim: { x: 0.5, y: 0.5, aspect: 1.5 },
  };
  mockViewport(390, 900);
  serve(film);
  renderWithRoute(
    "/movie/:id",
    <>
      <Refresh />
      <MovieDetail />
    </>,
    { initialRoute: filmPath(film), system: styleSystem },
  );
  await filmHeading(film);
  const shown = screen.getByAltText("");
  loadPicture(shown, stillUrl);
  const box = pictureBox(shown);
  box.style.width = "390px";
  box.style.height = "180px";
  const user = userEvent.setup();
  const refresh = screen.getByRole("button", { name: "Refresh" });
  serve({ ...film, backdrop_aim: { x: 0.5, y: 0.4, aspect: 1.5 } });
  await user.click(refresh);
  await waitFor(() =>
    expect(getComputedStyle(shown).objectPosition).toBe("0px -44px"),
  );

  serve(movie);
  await user.click(refresh);
  const replacement = await screen.findByAltText(
    (alt, image) =>
      alt === "" &&
      image?.getAttribute("src") === tmdb("w1280", movie.backdrop_path),
  );
  expect(shown).toBeVisible();
  expect(getComputedStyle(shown).objectPosition).toBe("0px -44px");
  expect(replacement).toHaveStyle({ opacity: "0" });
  expect(getComputedStyle(replacement).objectPosition).toBe("0px -70px");
  fireEvent.error(replacement);
  expect(screen.getByAltText("")).toBe(shown);
  expect(shown).toBeVisible();
});
