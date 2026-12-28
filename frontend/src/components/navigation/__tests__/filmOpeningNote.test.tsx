import { useQuery } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, expect, it } from "vitest";
import { act, render, fireEvent, screen } from "@tests/helpers/test-renderer";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import {
  createMockCatalogueFilm,
  createMockMovieListItem,
  createMockMoviePage,
  mockReleaseDate,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import { activityQuery, homeWindowQuery } from "@/lib/queries";
import { HeroCredit } from "@/components/movie/HeroCredit";
import MovieCard from "@/components/movie/MovieCard";
import HistoryChangesRow from "@/components/movie/library/HistoryChangesRow";
import HistoryEntryRow from "@/components/movie/library/HistoryEntryRow";
import { LargeFilmCard } from "@/components/movie/sections/LargeFilmCard";
import { ReleaseCalendar } from "@/components/movie/sections/ReleaseCalendar";
import { RecentlyWatched } from "@/pages/home/RecentlyWatched";
import { BackToCollectionLink } from "../BackToCollectionLink";
import { clearFilmOpening, readFilmOpening } from "../filmOpeningNote";

const identity = { tmdb_id: 947, title: "Lawrence of Arabia" };
const poster = { poster_path: "/lawrence.jpg" };
const still = { backdrop_path: "/desert.jpg" };
const pictures = { ...identity, ...poster, ...still };
const film = createMockMovieListItem(pictures);
const releaseDate = mockReleaseDate(7);
const viewing = {
  ...identity,
  ...poster,
  id: 1,
  watched_on: "2026-11-14",
  rewatch: false,
  rating: null,
  review: null,
  release_date: "1962-12-11",
};
const next = { tmdb_id: 62, title: "2001: A Space Odyssey" };
const filmLink = (name = identity.title) =>
  screen.getByRole<HTMLAnchorElement>("link", { name });

function RecentViewings() {
  return <RecentlyWatched result={useQuery(activityQuery({ page: 1 }))} />;
}

const links = [
  {
    name: "poster card",
    element: <MovieCard movie={film} />,
    note: pictures,
  },
  {
    name: "large card",
    element: (
      <LargeFilmCard
        film={film}
        artworkPath={still.backdrop_path}
        onArtworkError={() => {}}
      />
    ),
    note: pictures,
  },
  {
    name: "release calendar",
    element: (
      <ReleaseCalendar
        title="Opening soon"
        query={homeWindowQuery("upcoming")}
      />
    ),
    note: pictures,
  },
  {
    name: "history viewing",
    element: (
      <HistoryEntryRow
        entry={{ ...viewing, kind: "viewing", day: "2026-11-14" }}
        showDay
      />
    ),
    note: { ...identity, ...poster },
  },
  {
    name: "history change",
    element: (
      <HistoryChangesRow
        changes={{
          kind: "changes",
          field: "watchlist",
          day: "2026-11-14",
          count: 1,
          films: [
            {
              ...identity,
              rating: null,
              release_date: viewing.release_date,
              poster_path: null,
            },
          ],
        }}
        showDay
      />
    ),
    note: { ...identity, poster_path: null },
  },
  {
    name: "recent viewing",
    element: <RecentViewings />,
    note: { ...identity, ...poster },
  },
  {
    name: "hero credit",
    element: (
      <HeroCredit
        film={{
          ...film,
          tagline: "A desert epic",
        }}
        directors={["David Lean"]}
        href="/movie/947?from=home"
        showTagline
      />
    ),
    note: identity,
  },
];

afterEach(() => {
  clearFilmOpening(identity.tmdb_id);
  clearFilmOpening(next.tmdb_id);
});

const presses = links.flatMap((link) => [
  { ...link, method: "pointer" },
  { ...link, method: "Enter" },
]);

it.each(presses)(
  "records the $name by $method",
  async ({ element, note, method }) => {
    server.use(
      http.get(`${apiBaseUrl}/movies/upcoming`, () =>
        HttpResponse.json(
          createMockMoviePage([
            createMockCatalogueFilm({ ...pictures, release_date: releaseDate }),
          ]),
        ),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/entries`, () =>
        HttpResponse.json({
          page: 1,
          total_pages: 1,
          total_results: 1,
          results: [viewing],
        }),
      ),
    );
    const user = userEvent.setup();
    render(element);
    const link = await screen.findByRole("link", {
      name: new RegExp(identity.title),
    });
    if (method === "Enter") {
      act(() => link.focus());
      await user.keyboard("{Enter}");
    } else {
      await user.click(link);
    }
    expect(readFilmOpening(identity.tmdb_id)).toStrictEqual(note);
  },
);

it("records a changed still after a poster card redraws", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<MovieCard movie={film} />);
  rerender(<MovieCard movie={{ ...film, backdrop_path: null }} />);
  await user.click(filmLink());
  expect(readFilmOpening(identity.tmdb_id)).toStrictEqual({
    ...identity,
    ...poster,
    backdrop_path: null,
  });
});

it("retains only the last film and clears it by ID", async () => {
  const user = userEvent.setup();
  render(
    <>
      <MovieCard movie={film} />
      <MovieCard movie={createMockMovieListItem(next)} />
    </>,
  );
  await user.click(filmLink());
  expect(readFilmOpening(identity.tmdb_id)).toStrictEqual(pictures);
  await user.click(filmLink(next.title));
  expect(readFilmOpening(identity.tmdb_id)).toBeUndefined();
  expect(readFilmOpening(next.tmdb_id)?.title).toBe(next.title);
  clearFilmOpening(identity.tmdb_id);
  expect(readFilmOpening(next.tmdb_id)?.title).toBe(next.title);
  clearFilmOpening(next.tmdb_id);
  expect(readFilmOpening(next.tmdb_id)).toBeUndefined();
});

it.each([
  { name: "Control", press: { ctrlKey: true } },
  { name: "Command", press: { metaKey: true } },
  { name: "Alt", press: { altKey: true } },
  { name: "Shift", press: { shiftKey: true } },
  { name: "middle button", press: { button: 1 } },
  { name: "a target", target: "_blank" },
  { name: "an already cancelled click", cancelled: true },
])("leaves no note for $name", ({ press, target, cancelled }) => {
  render(
    <div
      onClickCapture={cancelled ? (event) => event.preventDefault() : undefined}
      onClick={(event) => event.preventDefault()}
    >
      <MovieCard movie={film} />
    </div>,
  );
  const link = filmLink();
  if (target) link.target = target;
  fireEvent.click(link, press);
  expect(readFilmOpening(identity.tmdb_id)).toBeUndefined();
});

it("returns from a person to a film without making a note", async () => {
  renderWithRoutes(
    [
      {
        path: "/person/:id",
        element: <BackToCollectionLink searchParams={new URLSearchParams()} />,
      },
      { path: "/movie/:id", element: <h1>{identity.title}</h1> },
    ],
    {
      initialEntries: [
        {
          pathname: "/person/1",
          state: {
            steps: [
              {
                address: `/movie/${identity.tmdb_id}`,
                name: identity.title,
                link: { place: "directors", id: 1 },
                top: 0,
              },
            ],
          },
        },
      ],
    },
  );
  await userEvent.setup().click(filmLink(`Back to ${identity.title}`));
  expect(
    await screen.findByRole("heading", { name: identity.title }),
  ).toBeVisible();
  expect(readFilmOpening(identity.tmdb_id)).toBeUndefined();
});
