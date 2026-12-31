import { expectWaitingPicture } from "@tests/helpers/picture";
import { expectPlaceholders } from "@tests/helpers/placeholders";
import { styleSystem } from "@tests/helpers/theme-styles";
import { FilmPoster } from "@/components/movie/sections/FilmPoster";
import { it, expect, beforeEach, afterEach, onTestFinished, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
  act,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  createMockCatalogueFilm,
  createMockMoviePage,
  mockReleaseDate,
} from "@tests/mocks/movieData";
import { gate } from "@tests/helpers/web-locks";
import {
  Toaster,
  toaster,
  priorityToaster,
} from "@/components/core/chakra/toaster";
import { homeWindowQuery } from "@/lib/queries";
import { ReleaseCalendar } from "@/components/movie/sections/ReleaseCalendar";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";

function clearToasts() {
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
}
beforeEach(clearToasts);
afterEach(clearToasts);

it("keeps its named heading and loading placeholders until opening films arrive", async () => {
  const pending = gate();
  onTestFinished(() => pending.release());
  server.use(
    http.get(`${apiBaseUrl}/movies/upcoming`, async () => {
      await pending.wait;
      return HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({
            tmdb_id: 550,
            title: "Opening after loading",
            release_date: mockReleaseDate(7),
          }),
        ]),
      );
    }),
  );
  render(
    <ReleaseCalendar
      title="Most anticipated"
      query={homeWindowQuery("upcoming")}
    />,
  );
  const region = screen.getByRole("region", { name: "Most anticipated" });
  expect(
    within(region).getByRole("heading", { level: 2, name: "Most anticipated" }),
  ).toBeInTheDocument();
  const loading = within(region).getByRole("status", {
    name: "Loading Most anticipated",
  });
  expectPlaceholders(loading);
  expect(
    within(region).queryByRole("heading", { level: 3 }),
  ).not.toBeInTheDocument();
  pending.release();
  expect(
    await within(region).findByRole("link", { name: /Opening after loading/ }),
  ).toHaveAttribute("href", "/movie/550?from=home");
  expect(within(region).queryByRole("status")).not.toBeInTheDocument();
});

it("removes its section after an empty calendar read settles", async () => {
  const pending = gate();
  onTestFinished(() => pending.release());
  server.use(
    http.get(`${apiBaseUrl}/movies/upcoming`, async () => {
      await pending.wait;
      return HttpResponse.json(createMockMoviePage([]));
    }),
  );
  render(
    <ReleaseCalendar
      title="Most anticipated"
      query={homeWindowQuery("upcoming")}
    />,
  );
  expect(
    screen.getByRole("status", { name: "Loading Most anticipated" }),
  ).toBeInTheDocument();
  pending.release();
  await waitFor(() =>
    expect(
      screen.queryByRole("region", { name: "Most anticipated" }),
    ).not.toBeInTheDocument(),
  );
  expect(
    screen.queryByRole("heading", { name: "Most anticipated" }),
  ).not.toBeInTheDocument();
});

it("keeps failures quiet and retries the calendar alone while its sibling stays visible", async () => {
  const retry = gate();
  onTestFinished(() => retry.release());
  let calendarReads = 0;
  let theaterReads = 0;
  server.use(
    http.get(`${apiBaseUrl}/movies/upcoming`, async () => {
      if (++calendarReads === 1)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 500 });
      await retry.wait;
      return HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({
            title: "Recovered opening",
            release_date: mockReleaseDate(7),
          }),
        ]),
      );
    }),
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(
        createMockMoviePage([
          createMockCatalogueFilm({ title: `Theater read ${++theaterReads}` }),
        ]),
      ),
    ),
  );
  render(
    <>
      <PosterRowSection
        title="Popular in theaters"
        query={homeWindowQuery("now-playing")}
      />
      <ReleaseCalendar
        title="Most anticipated"
        query={homeWindowQuery("upcoming")}
      />
      <Toaster />
    </>,
  );
  const region = screen.getByRole("region", { name: "Most anticipated" });
  expect(
    await within(region).findByText("Couldn't load these films."),
  ).toBeInTheDocument();
  expect(
    within(region).getByRole("heading", { level: 2, name: "Most anticipated" }),
  ).toBeInTheDocument();
  await screen.findByRole("article", { name: "Theater read 1" });
  expect(screen.queryByText("Something went wrong.")).not.toBeInTheDocument();
  const button = within(region).getByRole("button", { name: "Retry" });
  await userEvent.setup().click(button);
  await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
  expect(
    screen.getByRole("article", { name: "Theater read 1" }),
  ).toBeInTheDocument();
  expect(within(region).getByText("Couldn't load these films.")).toBeVisible();
  retry.release();
  await within(region).findByRole("link", { name: /Recovered opening/ });
  expect(button).not.toBeInTheDocument();
  expect(
    screen.getByRole("article", { name: "Theater read 1" }),
  ).toBeInTheDocument();
  expect(calendarReads).toBe(2);
  expect(theaterReads).toBe(1);
  expect(screen.queryByText("Something went wrong.")).not.toBeInTheDocument();
});

it("shows opening weeks, dates, first genres, posters and Home links", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  onTestFinished(() => {
    vi.useRealTimers();
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/upcoming`, () =>
      HttpResponse.json(
        createMockMoviePage(
          Array.from({ length: 5 }, (_, i) =>
            createMockCatalogueFilm({
              tmdb_id: i + 1,
              title: `Opening ${i}`,
              release_date: mockReleaseDate(7),
              poster_path: `/opening-${i}.jpg`,
              genre_ids: i === 1 ? [28, 18] : [18, 28],
            }),
          ),
        ),
      ),
    ),
  );
  render(
    <ReleaseCalendar
      title="Most anticipated"
      seeAll="/browse/upcoming"
      query={homeWindowQuery("upcoming")}
    />,
  );
  const region = screen.getByRole("region", { name: "Most anticipated" });
  expect(within(region).getByRole("link", { name: "See all" })).toHaveAttribute(
    "href",
    "/browse/upcoming",
  );
  expect(
    await within(region).findByRole("heading", {
      level: 3,
      name: "Week of November 16",
    }),
  ).toBeInTheDocument();
  expect(
    within(region).getByRole("link", { name: /Opening 0/ }),
  ).toHaveAttribute("href", "/movie/1?from=home");
  expect(within(region).getAllByText("Fri 20").length).toBeGreaterThanOrEqual(
    2,
  );
  const first = within(region).getByRole("link", { name: /Opening 0/ });
  const second = within(region).getByRole("link", { name: /Opening 1/ });
  expect(within(first).getByText("Drama")).toBeVisible();
  expect(within(first).queryByText("Action")).not.toBeInTheDocument();
  expect(within(second).getByText("Action")).toBeVisible();
  expect(within(second).queryByText("Drama")).not.toBeInTheDocument();
  expect(within(first).getByRole("img", { name: "Opening 0" })).toHaveAttribute(
    "src",
    "https://image.tmdb.org/t/p/w342/opening-0.jpg",
  );
  expect(within(region).getByText("and 3 more")).toBeInTheDocument();
});

it("lists the opening weeks soonest first", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  onTestFinished(() => {
    vi.useRealTimers();
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/upcoming`, () =>
      HttpResponse.json(
        createMockMoviePage(
          [21, 7, 28, 14].map((days) =>
            createMockCatalogueFilm({
              tmdb_id: days,
              title: `Opening in ${days} days`,
              release_date: mockReleaseDate(days),
            }),
          ),
        ),
      ),
    ),
  );
  render(
    <ReleaseCalendar
      title="Most anticipated"
      query={homeWindowQuery("upcoming")}
    />,
  );
  const region = screen.getByRole("region", { name: "Most anticipated" });
  const weeks = await within(region).findAllByRole("heading", { level: 3 });
  expect(weeks.map((week) => week.textContent)).toEqual([
    "Week of November 16",
    "Week of November 23",
    "Week of November 30",
    "Week of December 7",
  ]);
});

it("holds the release poster's box and shows its named placeholder if it fails", () => {
  const film = createMockCatalogueFilm({
    title: "Opening film",
    poster_path: "/opening-test.jpg",
  });
  render(<FilmPoster film={film} />, { system: styleSystem });
  const poster = screen.getByRole("img", { name: film.title });
  const box = expectWaitingPicture(poster);
  fireEvent.error(poster);
  const placeholder = screen.getByRole("img", { name: film.title });
  expect(placeholder).not.toHaveAttribute("src");
  expect(box).toContainElement(placeholder);
  expect(placeholder).toBeVisible();
});
