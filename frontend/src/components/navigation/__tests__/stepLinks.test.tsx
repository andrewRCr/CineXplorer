import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import SearchField from "@/components/layout/navbar/SearchField";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import type { BackStep } from "@/components/navigation/backSteps";
import { apiBaseUrl } from "@/config/baseUrls";
import Browse from "@/pages/movie/Browse";
import MovieDetail from "@/pages/movie/MovieDetail";
import PersonDetail from "@/pages/person/PersonDetail";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import {
  createMockMovieDetail,
  createMockMovieListItem,
  createMockMoviePage,
  createMockMovieSuggestion,
} from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const movie = createMockMovieDetail({
  tmdb_id: 41,
  title: "Low Tide",
  cast: [{ id: 71, name: "Ada Marlow", character: "Iris" }],
  crew: [
    { id: 72, name: "Emil Vale", job: "Director" },
    { id: 73, name: "Bea Lane", job: "Writer" },
  ],
});
const film = createMockMovieListItem({ tmdb_id: 42, title: "High Water" });
const query = "?from=browse&genres=28";
const pageQuery = `${query}&role=actor&page=4&tmdb_page_start=7`;
const earlier: BackStep = {
  address: `/person/74${query}`,
  name: "Noor Reed",
  link: { place: "films", id: movie.tmdb_id },
  top: 123,
};
const state = { steps: [earlier], landing: { link: earlier.link, top: 31 } };
const top = -42.5;

function Destination() {
  const location = useLocation();
  return (
    <>
      <output aria-label="Destination address">
        {location.pathname}
        {location.search}
      </output>
      <output aria-label="Destination state">
        {JSON.stringify(location.state)}
      </output>
    </>
  );
}

function show(
  pathname: string,
  search: string,
  page: ReactNode,
  destination: string,
  path = pathname,
) {
  renderWithRoutes(
    [
      { path, element: <AuthContextProvider>{page}</AuthContextProvider> },
      { path: destination, element: <Destination /> },
    ],
    { initialEntries: [{ pathname, search, state }] },
  );
}

async function press(
  user: ReturnType<typeof userEvent.setup>,
  link: HTMLElement,
  method: "click" | "Enter",
) {
  if (method === "click") await user.click(link);
  else {
    link.focus();
    await user.keyboard("{Enter}");
  }
}

async function expectDestination(address: string, state: unknown) {
  expect(
    (await screen.findByRole("status", { name: "Destination address" }))
      .textContent,
  ).toBe(address);
  expect(
    JSON.parse(
      screen.getByRole("status", { name: "Destination state" }).textContent ||
        "null",
    ),
  ).toEqual(state);
}

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  mockViewport(1280, 900, false);
  vi.stubGlobal("innerHeight", 900);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);
  server.use(
    http.get(`${apiBaseUrl}/movies/${movie.tmdb_id}`, () =>
      HttpResponse.json(movie),
    ),
    http.get(`${apiBaseUrl}/people/${person.id}`, () =>
      HttpResponse.json({
        ...person,
        films: [{ ...film, roles: ["actor"], characters: [], released: true }],
      }),
    ),
  );
});

afterEach(() => vi.unstubAllGlobals());

const credits = [
  { place: "directors", name: "Emil Vale", id: 72, region: undefined },
  { place: "writers", name: "Bea Lane", id: 73, region: "Film credits" },
  { place: "stars", name: "Ada Marlow", id: 71, region: "Film credits" },
  { place: "cast", name: "Ada Marlow", id: 71, region: "Cast" },
  { place: "crew", name: "Emil Vale", id: 72, region: "Crew" },
] as const;

it.each(
  credits.flatMap((credit) =>
    (["click", "Enter"] as const).map((method) => ({ ...credit, method })),
  ),
)(
  "records the $place link on $method",
  async ({ place, name, id, region, method }) => {
    const user = userEvent.setup();
    const pathname = `/movie/${movie.tmdb_id}`;
    show(pathname, pageQuery, <MovieDetail />, "/person/:id", "/movie/:id");
    await screen.findByRole("heading", { level: 1, name: movie.title });
    const credit = region
      ? within(screen.getByRole("region", { name: region })).getByRole("link", {
          name,
        })
      : screen.getAllByRole("link", { name })[0];
    if (!credit) throw new Error("Expected a director link");
    vi.spyOn(credit, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, top, 80, 20),
    );

    await press(user, credit, method);

    await expectDestination(`/person/${id}${query}`, {
      steps: [
        earlier,
        {
          address: pathname + pageQuery,
          name: movie.title,
          link: { place, id },
          top,
        },
      ],
    });
    expect(credit).toHaveAttribute("data-step-place", place);
    expect(credit).toHaveAttribute("data-step-id", String(id));
  },
);

it.each(["click", "Enter"] as const)(
  "records the poster link in a person's grid on %s",
  async (method) => {
    const user = userEvent.setup();
    const pathname = `/person/${person.id}`;
    show(pathname, pageQuery, <PersonDetail />, "/movie/:id", "/person/:id");
    const poster = await screen.findByRole("link", { name: film.title });
    vi.spyOn(poster, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 275.5, 80, 120),
    );

    await press(user, poster, method);

    await expectDestination(`/movie/${film.tmdb_id}${query}`, {
      steps: [
        earlier,
        {
          address: pathname + pageQuery,
          name: person.name,
          link: { place: "films", id: film.tmdb_id },
          top: 275.5,
        },
      ],
    });
    expect(poster).toHaveAttribute("data-step-place", "films");
    expect(poster).toHaveAttribute("data-step-id", String(film.tmdb_id));
  },
);

it.each(["Control", "Meta", "Alt", "Shift", "middle"])(
  "leaves a %s press on a name to the browser",
  async (key) => {
    const user = userEvent.setup();
    const prevented: boolean[] = [];
    show(
      `/movie/${movie.tmdb_id}`,
      query,
      <div
        onClick={(event) => prevented.push(event.defaultPrevented)}
        onAuxClick={(event) => prevented.push(event.defaultPrevented)}
      >
        <MovieDetail />
      </div>,
      "/person/:id",
      "/movie/:id",
    );
    const cast = await screen.findByRole("region", { name: "Cast" });
    const link = within(cast).getByRole("link", { name: "Ada Marlow" });
    if (key === "middle")
      await user.pointer({ target: link, keys: "[MouseMiddle]" });
    else {
      await user.keyboard(`{${key}>}`);
      await user.click(link);
      await user.keyboard(`{/${key}}`);
    }
    expect(prevented).toEqual([false]);
    expect(
      screen.queryByRole("status", { name: "Destination state" }),
    ).not.toBeInTheDocument();
  },
);

it("opens a film from Explore without steps or landing markers", async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/movies/browse`, () =>
      HttpResponse.json(createMockMoviePage([film])),
    ),
  );
  show(
    "/browse",
    "",
    <Routes>
      <Route element={<MovieCollectionLayout renderPageHeader={false} />}>
        <Route index element={<Browse />} />
      </Route>
    </Routes>,
    "/movie/:id",
    "/browse/*",
  );
  const poster = await screen.findByRole("link", { name: film.title });

  await user.click(poster);

  await expectDestination(`/movie/${film.tmdb_id}?from=browse`, null);
  expect(poster).not.toHaveAttribute("data-step-place");
  expect(poster).not.toHaveAttribute("data-step-id");
});

it("opens a film from the search suggestions without steps", async () => {
  const user = userEvent.setup();
  server.use(
    http.get(`${apiBaseUrl}/movies/suggestions`, () =>
      HttpResponse.json([
        createMockMovieSuggestion({
          tmdb_id: film.tmdb_id,
          title: film.title,
          year: 2021,
        }),
      ]),
    ),
  );
  show("/browse", "", <SearchField />, "/movie/:id");

  await user.type(
    screen.getByRole("combobox", { name: "Search films" }),
    "high",
  );
  await user.click(
    await screen.findByRole("option", { name: "High Water 2021" }),
  );

  await expectDestination(
    `/movie/${film.tmdb_id}?from=search&query=high`,
    null,
  );
});
