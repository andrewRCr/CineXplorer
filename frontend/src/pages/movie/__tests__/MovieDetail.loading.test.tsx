import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import {
  clearFilmOpening,
  filmOpeningClick,
  recordFilmOpening,
} from "@/components/navigation/filmOpeningNote";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import { connectAnnouncer } from "@/lib/announcer";
import { movieDetailQuery } from "@/lib/queries";
import { loadPicture, pictureBox } from "@tests/helpers/picture";
import { mockViewport } from "@tests/helpers/viewport";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { act, fireEvent, screen, waitFor } from "@tests/helpers/test-renderer";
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

it("reads the film again from Try again, handing its focus to Back to Results", async () => {
  const second = gate();
  const third = gate();
  let reads = 0;
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, async () => {
      reads++;
      if (reads === 2) await second.wait;
      if (reads === 3) await third.wait;
      if (reads === 3) return HttpResponse.json(film);
      return HttpResponse.json(
        { detail: "The catalogue is unavailable." },
        { status: 503 },
      );
    }),
  );
  const failure = { level: 1, name: "Couldn't load this film." };
  const back = { name: "Back to Results" };
  const tryAgain = { name: "Try again" };
  renderFromBrowse();
  const user = userEvent.setup();
  try {
    expect(await screen.findByRole("heading", failure)).toBeVisible();
    expect(screen.queryByText(/catalogue|status code/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", back)).toBeVisible();

    await user.click(screen.getByRole("button", tryAgain));
    await waitFor(() =>
      expect(screen.queryByRole("heading", failure)).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", back)).toHaveFocus();
    act(() => second.release());
    expect(await screen.findByRole("heading", failure)).toBeVisible();
    expect(screen.getByRole("link", back)).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("button", tryAgain)).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(screen.queryByRole("heading", failure)).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", back)).toHaveFocus();
  } finally {
    act(() => {
      second.release();
      third.release();
    });
  }
  expect(
    await screen.findByRole("heading", { level: 1, name: "Fight Club" }),
  ).toBeVisible();
  expect(screen.getByRole("link", back)).toHaveFocus();
  expect(reads).toBe(3);
});

it("says a film isn't there, with a way back and nothing to try again", async () => {
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () =>
      HttpResponse.json({ detail: "No such record." }, { status: 404 }),
    ),
  );
  renderFromBrowse();
  expect(
    await screen.findByRole("heading", { level: 1, name: "Film not found" }),
  ).toBeVisible();
  expect(
    screen.getByText(
      "The film you're looking for doesn't exist or has been removed.",
    ),
  ).toBeVisible();
  expect(screen.queryByText(/No such record/)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to Results" })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Try again" }),
  ).not.toBeInTheDocument();
});

it("opens on the pressed film and adds its details without replacing what is already there", async () => {
  mockViewport(1280, 900);
  const held = gate();
  const movie = {
    ...film,
    poster_path: "/pressed-poster.jpg",
    backdrop_path: "/pressed-still.jpg",
    backdrop_aim: { x: 0.5, y: 0.5, aspect: 1.5 },
  };
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, async () => {
      await held.wait;
      return HttpResponse.json(movie);
    }),
  );
  const heard: string[] = [];
  onTestFinished(connectAnnouncer((message) => heard.push(message)));
  const user = userEvent.setup();
  renderWithRoutes(
    [
      {
        path: "/browse",
        element: (
          <Link to="/movie/550?from=browse" onClick={filmOpeningClick(movie)}>
            Open Fight Club
          </Link>
        ),
      },
      { path: "/movie/:id", element: <MovieDetail /> },
    ],
    { initialRoute: "/browse", reactStrictMode: true },
  );

  try {
    await user.click(screen.getByRole("link", { name: "Open Fight Club" }));
    const title = screen.getByRole("heading", { level: 1, name: movie.title });
    const back = screen.getByRole("link", { name: "Back to Results" });
    const image = screen.getByRole("img", { name: "Poster for Fight Club" });
    const box = pictureBox(image);
    const still = screen.getByAltText("");
    expect(document.title).toBe("Fight Club | CineXplorer");
    expect(image).toHaveAttribute(
      "src",
      expect.stringContaining(movie.poster_path),
    );
    expect(still).toHaveAttribute(
      "src",
      expect.stringContaining(movie.backdrop_path),
    );
    loadPicture(
      still,
      `https://image.tmdb.org/t/p/original${movie.backdrop_path}`,
    );
    expect(still).toHaveStyle({ opacity: "0" });
    expect(
      screen.queryByRole("region", { name: "Your film", hidden: true }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Your log", hidden: true }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(movie.overview ?? "")).not.toBeInTheDocument();
    expect(heard).toEqual([]);
    await waitFor(() => expect(heard).toEqual(["Loading film"]), {
      timeout: 3000,
    });

    back.focus();
    act(() => held.release());
    await screen.findByRole("region", { name: "Your film" });
    expect(screen.getByRole("heading", { level: 1, name: movie.title })).toBe(
      title,
    );
    expect(screen.getByRole("link", { name: "Back to Results" })).toBe(back);
    expect(back).toHaveFocus();
    expect(
      pictureBox(screen.getByRole("img", { name: "Poster for Fight Club" })),
    ).toBe(box);
    expect(screen.getByAltText("")).toBe(still);
    expect(still).not.toHaveStyle({ opacity: "0" });
    expect(screen.getByText(movie.overview ?? "")).toBeVisible();
    expect(heard).toEqual(["Loading film"]);
  } finally {
    held.release();
    clearFilmOpening(movie.tmdb_id);
  }
});

it("uses the note again during retry and keeps the film through a failed refresh", async () => {
  mockViewport(1280, 900);
  const retry = gate();
  const refreshed = gate();
  let reads = 0;
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, async () => {
      if (++reads === 2) {
        await retry.wait;
        return HttpResponse.json(film);
      }
      if (reads === 3) refreshed.release();
      return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
    }),
  );
  recordFilmOpening(film);
  onTestFinished(() => clearFilmOpening(film.tmdb_id));
  const user = userEvent.setup();
  renderWithRoutes(
    [
      {
        path: "/movie/:id",
        element: (
          <>
            <MovieDetail />
            <RefreshFilm />
          </>
        ),
      },
    ],
    { initialRoute: "/movie/550?from=browse" },
  );
  try {
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(
      screen.getByRole("heading", { level: 1, name: film.title }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to Results" })).toHaveFocus();
    expect(
      screen.queryByRole("region", { name: "Your film" }),
    ).not.toBeInTheDocument();
  } finally {
    retry.release();
  }
  await screen.findByRole("region", { name: "Your film" });
  await user.click(screen.getByRole("button", { name: "Refresh film" }));
  await refreshed.wait;
  await screen.findByText("Refresh finished");
  expect(
    screen.getByRole("heading", { level: 1, name: film.title }),
  ).toBeVisible();
  expect(screen.getByRole("region", { name: "Your film" })).toBeVisible();
});

it("opens a film as new when it is pressed again after a read that failed", async () => {
  mockViewport(1280, 900);
  const second = gate();
  let reads = 0;
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, async () => {
      if (++reads === 1)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
      await second.wait;
      return HttpResponse.json(film);
    }),
  );
  onTestFinished(() => {
    second.release();
    clearFilmOpening(film.tmdb_id);
  });
  const faded: Element[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value(this: HTMLElement) {
      faded.push(this);
      return Object.assign(new EventTarget(), { cancel: () => undefined });
    },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });
  const title = { level: 1, name: film.title };
  const titleFades = () => {
    const heading = screen.getByRole("heading", title);
    return faded.filter((part) => part.contains(heading)).length;
  };
  const user = userEvent.setup();
  renderWithRoutes(
    [
      {
        path: "/browse",
        element: (
          <Link to="/movie/550?from=browse" onClick={filmOpeningClick(film)}>
            Open the film
          </Link>
        ),
      },
      { path: "/movie/:id", element: <MovieDetail /> },
    ],
    { initialRoute: "/browse" },
  );
  await user.click(screen.getByRole("link", { name: "Open the film" }));
  await screen.findByRole("button", { name: "Try again" });

  await user.click(screen.getByRole("link", { name: "Back to Results" }));
  await user.click(await screen.findByRole("link", { name: "Open the film" }));
  expect(titleFades()).toBe(1);
  await waitFor(() => expect(reads).toBe(2));
  second.release();
  // a read left on its way can fail the next test's
  await screen.findByRole("region", { name: "Your film" });
});

it.each(["a held read", "details already in the browser"])(
  "brings a missing poster's placeholder in with the rest of the page after %s",
  async (start) => {
    const read = gate();
    const posterless = { ...film, poster_path: null };
    let isWaiting = start === "a held read";
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, async () => {
        if (isWaiting) await read.wait;
        return HttpResponse.json(posterless);
      }),
    );
    onTestFinished(() => read.release());
    const user = userEvent.setup();
    renderWithRoutes(
      [
        {
          path: "/browse",
          element: <Link to="/movie/550?from=browse">Open the film</Link>,
        },
        { path: "/movie/:id", element: <MovieDetail /> },
      ],
      { initialRoute: "/browse" },
    );
    const open = () =>
      user.click(screen.getByRole("link", { name: "Open the film" }));
    const heading = { level: 1, name: film.title };
    if (!isWaiting) {
      await open();
      await screen.findByRole("heading", heading);
      await user.click(screen.getByRole("link", { name: "Back to Results" }));
    }
    const faded: Element[] = [];
    const placeholder = () =>
      screen.getByRole("img", { name: `Poster for ${film.title}` });
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value(this: HTMLElement) {
        faded.push(this);
        return Object.assign(new EventTarget(), { cancel: () => undefined });
      },
    });
    onTestFinished(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
    });
    await open();
    if (isWaiting) {
      faded.length = 0;
      isWaiting = false;
      act(() => read.release());
    }
    await screen.findByRole("heading", heading);
    // once, so that two fades don't lie over each other
    expect(faded.filter((part) => part.contains(placeholder()))).toHaveLength(
      1,
    );
  },
);

function RefreshFilm() {
  const client = useQueryClient();
  const [finished, setFinished] = useState(false);
  return (
    <button
      onClick={() =>
        void client.invalidateQueries().then(() => setFinished(true))
      }
    >
      {finished ? "Refresh finished" : "Refresh film"}
    </button>
  );
}

it("shows cached details at once and spends the opening note for that visit", async () => {
  mockViewport(1280, 900);
  const held = holdFilm();
  const user = userEvent.setup();
  renderWithRoutes(
    [
      { path: "/browse", element: <FilmLinks /> },
      { path: "/movie/:id", element: <MovieDetail /> },
    ],
    { initialRoute: "/browse", reactStrictMode: true },
  );

  try {
    await user.click(screen.getByRole("link", { name: "Open with details" }));
    expect(screen.getByRole("region", { name: "Your film" })).toBeVisible();
    expect(screen.getByText(film.overview ?? "")).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Back to Results" }));
    await user.click(
      screen.getByRole("link", { name: "Open without details" }),
    );
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(document.title).toBe("Film | CineXplorer");
  } finally {
    held.release();
    clearFilmOpening(film.tmdb_id);
  }
});

function FilmLinks() {
  const client = useQueryClient();
  const query = movieDetailQuery(film.tmdb_id);
  return (
    <>
      <Link
        to="/movie/550?from=browse"
        onClick={() => {
          client.setQueryData(query.queryKey, film);
          recordFilmOpening(film);
        }}
      >
        Open with details
      </Link>
      <Link
        to="/movie/550"
        onClick={() => client.removeQueries({ queryKey: query.queryKey })}
      >
        Open without details
      </Link>
    </>
  );
}

it("takes the full title with the details and their pictures when they are ready", async () => {
  mockViewport(390, 900);
  const details = gate();
  const note = {
    tmdb_id: film.tmdb_id,
    title: "Dr. Strangelove",
    poster_path: "/short-title-poster.jpg",
    backdrop_path: "/short-title-still.jpg",
  };
  const movie = {
    ...film,
    title:
      "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb",
    poster_path: "/full-title-poster.jpg",
    backdrop_path: "/full-title-still.jpg",
    backdrop_aim: { x: 0.5, y: 0.5, aspect: 1.5 },
  };
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, async () => {
      await details.wait;
      return HttpResponse.json(movie);
    }),
  );
  recordFilmOpening(note);
  onTestFinished(() => clearFilmOpening(note.tmdb_id));
  renderFromBrowse();
  try {
    expect(
      screen.getByRole("heading", { level: 1, name: note.title }),
    ).toBeVisible();
    const shown = screen.getByRole("img", { name: `Poster for ${note.title}` });
    loadPicture(shown, `https://image.tmdb.org/t/p/w342${note.poster_path}`);
    const held = screen.getByAltText("");
    loadPicture(held);
    expect(held).toHaveStyle({ opacity: "0" });

    details.release();
    expect(
      await screen.findByRole("heading", { level: 1, name: movie.title }),
    ).toBeVisible();
    expect(document.title).toBe(`${movie.title} | CineXplorer`);
    const name = `Poster for ${movie.title}`;
    expect(screen.getByRole("img", { name })).toBe(shown);
    expect(shown).toBeVisible();
    const detailPoster = `https://image.tmdb.org/t/p/w342${movie.poster_path}`;
    const replacement = screen.getByAltText(
      (alt, image) =>
        alt === name && image?.getAttribute("src") === detailPoster,
    );
    expect(replacement).toHaveStyle({ opacity: "0" });
    const still = screen.getByAltText("");
    expect(still).toHaveAttribute(
      "src",
      expect.stringContaining(movie.backdrop_path),
    );
    expect(still).toHaveStyle({ opacity: "0" });
    expect(held).not.toBeInTheDocument();

    loadPicture(replacement, detailPoster);
    expect(screen.getByRole("img", { name })).toBe(replacement);
    expect(replacement).toBeVisible();
    expect(shown).not.toBeInTheDocument();
    loadPicture(still);
    expect(still).toBeVisible();
  } finally {
    details.release();
  }
});

it("opens cached details with the shown card poster and keeps it if the new poster fails", async () => {
  mockViewport(390, 900);
  const movie = { ...film, poster_path: "/cached-detail-poster.jpg" };
  const note = { ...film, poster_path: "/cached-card-poster.jpg" };
  const cardPoster = `https://image.tmdb.org/t/p/w342${note.poster_path}`;
  const detailPoster = `https://image.tmdb.org/t/p/w342${movie.poster_path}`;
  function Card() {
    const client = useQueryClient();
    return (
      <Link
        to="/movie/550?from=browse"
        onClick={(event) => {
          client.setQueryData(movieDetailQuery(movie.tmdb_id).queryKey, movie);
          filmOpeningClick(note)(event);
        }}
      >
        <TmdbPicture src={cardPoster} alt={movie.title} />
      </Link>
    );
  }
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () => HttpResponse.json(movie)),
  );
  onTestFinished(() => clearFilmOpening(movie.tmdb_id));
  renderWithRoutes(
    [
      { path: "/browse", element: <Card /> },
      { path: "/movie/:id", element: <MovieDetail /> },
    ],
    { initialRoute: "/browse", reactStrictMode: true },
  );
  loadPicture(screen.getByRole("img", { name: movie.title }));
  await userEvent.click(screen.getByRole("link", { name: movie.title }));

  expect(
    screen.getByRole("button", { name: "Mark, rate or log" }),
  ).toBeVisible();
  const name = `Poster for ${movie.title}`;
  const shown = screen.getByRole("img", { name });
  expect(shown).toHaveAttribute("src", cardPoster);
  expect(shown).toBeVisible();
  const replacement = screen.getByAltText(
    (alt, image) => alt === name && image?.getAttribute("src") === detailPoster,
  );
  expect(replacement).toHaveStyle({ opacity: "0" });
  fireEvent.error(replacement);
  expect(screen.getByRole("img", { name })).toBe(shown);
  expect(shown).toBeVisible();
  expect(replacement).not.toBeInTheDocument();
});
