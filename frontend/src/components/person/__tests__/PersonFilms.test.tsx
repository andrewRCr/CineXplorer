import userEvent from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { BrowserRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import AccountControl from "@/components/layout/navbar/AccountControl";
import { PersonName } from "@/components/movie/detail/PersonName";
import { apiBaseUrl } from "@/config/baseUrls";
import { ROUTES } from "@/constants/routes";
import PersonDetail from "@/pages/person/PersonDetail";
import type { PersonDetail as PersonData } from "@/types/movie";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { setupAppTest } from "@tests/helpers/app-test";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { act, screen, within } from "@tests/helpers/test-renderer";
import { TestProviders } from "@tests/helpers/test-providers";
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
  await screen.findByRole("status", { name: "Added to watchlist." });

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

describe("role filter", () => {
  setupAppTest();

  const address = `/person/${person.id}`;
  const query = "from=search&query=boats&page=2&tmdb_page_start=3";
  const moreFilms = [
    ...films,
    {
      ...createMockMovieListItem({
        tmdb_id: 84,
        title: "Harbor Lights",
        release_date: "2019-01-01",
      }),
      roles: ["director", "cinematographer"],
      characters: [],
      released: true,
    },
  ] satisfies PersonData["films"];

  function readFilms(credits: PersonData["films"] = moreFilms) {
    let reads = 0;
    server.use(
      http.get(personUrl, () => {
        reads++;
        return HttpResponse.json({
          ...person,
          roles: ["director"],
          films: credits,
        });
      }),
    );
    return () => reads;
  }

  function openPage(path: string, state: unknown = null) {
    window.history.pushState(
      { usr: state, idx: (window.history.state?.idx ?? 0) + 1 },
      "",
      path,
    );
    return render(
      <TestProviders>
        <BrowserRouter>
          <AuthContextProvider>
            <Routes>
              <Route path="/prior" element={<h1>Previous page</h1>} />
              <Route
                path={ROUTES.PERSON_DETAIL}
                element={
                  <>
                    <AccountControl />
                    <PersonDetail />
                    <PersonName
                      person={{ id: 711, name: "Emil Vale", profilePath: null }}
                    />
                  </>
                }
              />
            </Routes>
          </AuthContextProvider>
        </BrowserRouter>
      </TestProviders>,
    );
  }

  const roleGroup = () => screen.findByRole("group", { name: "Role" });
  const filmCards = () =>
    within(screen.getByRole("region", { name: "Films" })).getAllByRole(
      "article",
    );

  it("lists All and roles by film count, including roles absent from the heading", async () => {
    readFilms();
    openPage(address);
    const group = within(await roleGroup());
    expect(group.getAllByRole("button")).toEqual([
      group.getByRole("button", { name: "All", pressed: true }),
      group.getByRole("button", { name: "Director (3)", pressed: false }),
      group.getByRole("button", { name: "Actor (2)", pressed: false }),
      group.getByRole("button", {
        name: "Cinematographer (1)",
        pressed: false,
      }),
    ]);
  });

  it("has no role buttons for one role", async () => {
    readFilms(films.slice(2));
    openPage(address);
    await screen.findByRole("article", { name: "Lantern House" });
    expect(
      screen.queryByRole("group", { name: "Role" }),
    ).not.toBeInTheDocument();
  });

  it("replaces the address, filters without reading, and clears the role with All", async () => {
    const reads = readFilms();
    const user = userEvent.setup();
    window.history.replaceState({}, "", "/prior");
    openPage(`${address}?${query}`);
    const group = within(await roleGroup());
    await user.click(group.getByRole("button", { name: "Actor (2)" }));
    expect(window.location.search).toBe(`?${query}&role=actor`);
    expect(
      group.getByRole("button", { name: "Actor (2)", pressed: true }),
    ).toBeVisible();
    expect(filmCards()).toEqual(
      films
        .slice(0, 2)
        .map((film) => screen.getByRole("article", { name: film.title })),
    );
    expect(screen.getByText("Iris, June")).toBeVisible();
    expect(screen.queryByText("Director, Iris, June")).not.toBeInTheDocument();
    await user.click(group.getByRole("button", { name: "All" }));
    expect(window.location.search).toBe(`?${query}`);
    expect(
      group.getByRole("button", { name: "All", pressed: true }),
    ).toBeVisible();
    expect(filmCards()).toHaveLength(moreFilms.length);
    expect(reads()).toBe(1);
    act(() => window.history.back());
    expect(
      await screen.findByRole("heading", { name: "Previous page" }),
    ).toBeVisible();
  });

  it("preserves navigation state and the page's scroll position on selection", async () => {
    readFilms();
    const state = {
      origin: { name: "Favourites", order: [3, 1] },
      value: false,
    };
    openPage(address, state);
    const group = within(await roleGroup());
    vi.stubGlobal("scrollY", 120);
    vi.mocked(window.scrollTo).mockImplementation(() => {
      Object.assign(window, { scrollY: 0 });
    });
    try {
      await userEvent
        .setup()
        .click(group.getByRole("button", { name: "Director (3)" }));
      expect(window.history.state.usr).toEqual(state);
      expect(window.scrollY).toBe(120);
    } finally {
      vi.mocked(window.scrollTo).mockReset();
    }
  });

  it("reads the role from a fresh address and keeps it only in the sign-in return address", async () => {
    readFilms();
    const path = `${address}?${query}&role=cinematographer`;
    openPage(path);
    const group = within(await roleGroup());
    expect(
      group.getByRole("button", { name: "Cinematographer (1)", pressed: true }),
    ).toBeVisible();
    const film = screen.getByRole("article", { name: "Harbor Lights" });
    expect(filmCards()).toEqual([film]);
    expect(
      within(film).getByRole("link", { name: "Harbor Lights" }),
    ).toHaveAttribute("href", "/movie/84?from=search&query=boats");
    expect(screen.getByRole("link", { name: "Emil Vale" })).toHaveAttribute(
      "href",
      "/person/711?from=search&query=boats",
    );
    expect(
      screen.getByRole("link", { name: "Back to Results" }),
    ).toHaveAttribute("href", "/search?query=boats");
    const signIn = await screen.findByRole("link", { name: "Sign in" });
    const signInUrl = new URL(
      signIn.getAttribute("href") ?? "",
      window.location.origin,
    );
    expect(signInUrl.searchParams.get("next")).toBe(path);
  });

  it("shows all films for an unknown role", async () => {
    readFilms();
    openPage(`${address}?role=unknown`);
    const group = within(await roleGroup());
    expect(
      group.getByRole("button", { name: "All", pressed: true }),
    ).toBeVisible();
    expect(filmCards()).toHaveLength(moreFilms.length);
  });
});
