import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { ROUTES } from "@/constants/routes";
import PersonDetail from "@/pages/person/PersonDetail";
import type { PersonDetail as PersonData } from "@/types/movie";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { act, screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import {
  createMockMovieListItem,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const films = [
  {
    ...createMockMovieListItem({
      tmdb_id: 81,
      title: "Tomorrow's Harbor",
      release_date: "2099-01-01",
    }),
    roles: ["actor", "director"],
    characters: ["Iris", "June"],
    released: false,
  },
  {
    ...createMockMovieListItem({
      tmdb_id: 82,
      title: "The Quiet Ferry",
      release_date: "2021-04-03",
    }),
    roles: ["actor"],
    characters: [],
    released: true,
  },
  {
    ...createMockMovieListItem({
      tmdb_id: 83,
      title: "Lantern House",
      release_date: "2020-05-09",
    }),
    roles: ["director"],
    characters: [],
    released: true,
  },
] satisfies PersonData["films"];
const personUrl = `${apiBaseUrl}/people/${person.id}`;

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  mockViewport(1280, 900, false);
  vi.stubGlobal("innerHeight", 900);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);
});

afterEach(() => {
  act(() => toaster.remove());
  vi.unstubAllGlobals();
});

function show() {
  renderWithRoute(
    ROUTES.PERSON_DETAIL,
    <AuthContextProvider>
      <PersonDetail />
      <Toaster />
    </AuthContextProvider>,
    { initialRoute: `/person/${person.id}` },
  );
}

it("shows every film as a card under Films, including captions for roles beyond the header", async () => {
  server.use(
    http.get(personUrl, () =>
      HttpResponse.json({ ...person, roles: ["director"], films }),
    ),
  );
  show();

  const region = await screen.findByRole("region", { name: "Films" });
  expect(
    within(region).getByRole("heading", { level: 2, name: "Films" }),
  ).toBeVisible();
  const cards = films.map((film) => {
    const card = within(region).getByRole("article", { name: film.title });
    expect(
      within(card).getByRole("link", { name: film.title }),
    ).toHaveAttribute("href", `/movie/${film.tmdb_id}`);
    return card;
  });
  expect(within(region).getAllByRole("article")).toEqual(cards);
  expect(within(region).getByText("Director, Iris, June")).toBeVisible();
  expect(within(region).getByText("Actor")).toBeVisible();
  expect(within(region).getByText("Director")).toBeVisible();
});

it("shows a card's saved mark without taking any film away or rereading the person", async () => {
  setAuthTokens(token());
  let reads = 0;
  const marks: unknown[] = [];
  server.use(
    http.get(personUrl, () => {
      reads++;
      return HttpResponse.json({
        ...person,
        roles: ["director", "actor"],
        films,
      });
    }),
    http.patch(`${apiBaseUrl}/user-movie-data/82`, async ({ request }) => {
      marks.push(await request.json());
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({
            tmdb_id: 82,
            user_on_watchlist: true,
          }),
        ),
      );
    }),
  );
  show();
  const region = await screen.findByRole("region", { name: "Films" });
  const card = within(region).getByRole("article", { name: "The Quiet Ferry" });
  const watchlist = await within(card).findByRole("button", {
    name: "Watchlist",
  });
  expect(watchlist).toHaveAttribute("aria-pressed", "false");

  await userEvent.setup().click(watchlist);
  await screen.findByRole("status", { name: "Added to watchlist" });

  expect(watchlist).toHaveAttribute("aria-pressed", "true");
  expect(
    within(card).getByRole("img", { name: "On your watchlist" }),
  ).toBeVisible();
  expect(within(region).getAllByRole("article")).toHaveLength(films.length);
  expect(marks).toEqual([expect.objectContaining({ user_on_watchlist: true })]);
  expect(reads).toBe(1);
});

it("shows the Films heading and a message when there are no films", async () => {
  server.use(
    http.get(personUrl, () => HttpResponse.json({ ...person, roles: [] })),
  );
  show();

  const region = await screen.findByRole("region", { name: "Films" });
  expect(
    within(region).getByRole("heading", { level: 2, name: "Films" }),
  ).toBeVisible();
  expect(within(region).getByText("No films to show.")).toBeVisible();
});
