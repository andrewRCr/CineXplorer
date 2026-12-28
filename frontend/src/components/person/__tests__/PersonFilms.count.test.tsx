import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { Link, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import MovieCard from "@/components/movie/MovieCard";
import { apiBaseUrl } from "@/config/baseUrls";
import { ROUTES } from "@/constants/routes";
import PersonDetail from "@/pages/person/PersonDetail";
import type { UserMovieDataPatchSchema } from "@/services/userMovieDataService";
import type { PersonDetail as PersonData } from "@/types/movie";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { act, screen, waitFor, within } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockMovieListItem,
  createMockUserMovieData,
  mockEntryCreate,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const address = `/person/${person.id}`;
const personUrl = `${apiBaseUrl}/people/${person.id}`;
const marked = {
  ...createMockMovieListItem({ tmdb_id: 90, title: "Amber Shore" }),
  roles: ["writer"],
  characters: [],
  released: true,
  user_movie_data: createMockUserMovieData({ tmdb_id: 90, user_watched: true }),
} satisfies PersonData["films"][number];
const unmarked = {
  ...createMockMovieListItem({ tmdb_id: 91, title: "Cloud Bank" }),
  roles: ["actor"],
  characters: ["Nora"],
  released: true,
  user_movie_data: createMockUserMovieData({ tmdb_id: 91 }),
} satisfies PersonData["films"][number];
const films: PersonData["films"] = [
  marked,
  unmarked,
  {
    ...createMockMovieListItem({ tmdb_id: 92, title: "Blue Light" }),
    roles: ["actor", "director"],
    characters: ["Iris"],
    released: true,
  },
  {
    ...createMockMovieListItem({
      tmdb_id: 93,
      title: "Snow at Dawn",
      release_date: "2099-01-01",
    }),
    roles: ["composer"],
    characters: [],
    released: false,
    user_movie_data: createMockUserMovieData({
      tmdb_id: 93,
      user_watched: true,
    }),
  },
];
const writeUrl = `${apiBaseUrl}/user-movie-data/${unmarked.tmdb_id}`;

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

function readFilms(credits = films) {
  let reads = 0;
  server.use(
    http.get(personUrl, () => {
      reads++;
      return HttpResponse.json({ ...person, roles: ["actor"], films: credits });
    }),
  );
  return () => reads;
}

function show(initialRoute = address) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  renderWithRoute(
    "*",
    <QueryClientProvider client={client}>
      <AuthContextProvider>
        <EntryDialogHost>
          <Routes>
            <Route path={ROUTES.PERSON_DETAIL} element={<PersonDetail />} />
            <Route
              path="/prior"
              element={
                <>
                  <MovieCard movie={unmarked} />
                  <Link to={address}>Open {person.name}</Link>
                </>
              }
            />
          </Routes>
          <Toaster />
        </EntryDialogHost>
      </AuthContextProvider>
    </QueryClientProvider>,
    { initialRoute },
  );
  return client;
}

const card = () => screen.findByRole("article", { name: unmarked.title });
const watchedButton = async () =>
  within(await card()).findByRole("button", { name: "Watched" });

function acceptWatchSaves() {
  let record = unmarked.user_movie_data;
  server.use(
    http.patch<never, UserMovieDataPatchSchema>(
      writeUrl,
      async ({ request }) => {
        const changes = await request.json();
        const before = record;
        record = {
          ...record,
          user_watched: changes.user_watched ?? record.user_watched,
        };
        return HttpResponse.json(mockMovieSave(record, before));
      },
    ),
  );
}

it("counts released films in the selected role and updates after a save without rereading the person", async () => {
  setAuthTokens(token());
  const reads = readFilms();
  acceptWatchSaves();
  const user = userEvent.setup();
  show();

  expect(await screen.findByText("Seen 1 of 3")).toBeVisible();
  expect(screen.getByRole("article", { name: "Snow at Dawn" })).toBeVisible();
  await user.click(await watchedButton());
  expect(await screen.findByText("Seen 2 of 3")).toBeVisible();
  const roles = within(screen.getByRole("group", { name: "Role" }));
  await user.click(roles.getByRole("button", { name: "Actor (2)" }));
  expect(screen.getByText("Seen 1 of 2")).toBeVisible();
  expect(reads()).toBe(1);
});

it("uses the last confirmed save from the tab over a newer person read", async () => {
  setAuthTokens(token());
  readFilms(
    films.map((film) =>
      film.tmdb_id === unmarked.tmdb_id
        ? {
            ...film,
            user_movie_data: {
              ...unmarked.user_movie_data,
              user_watched: true,
            },
          }
        : film,
    ),
  );
  acceptWatchSaves();
  const user = userEvent.setup();
  const client = show("/prior");
  const watched = await watchedButton();

  await user.click(watched);
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(watched).toHaveAttribute("aria-pressed", "true");
  await user.click(watched);
  await waitFor(() => expect(client.isMutating()).toBe(0));
  await user.click(screen.getByRole("link", { name: `Open ${person.name}` }));
  expect(await watchedButton()).toHaveAttribute("aria-pressed", "false");
  expect(await screen.findByText("Seen 1 of 3")).toBeVisible();
});

it("leaves the count unchanged while an optimistic mark is held and when it fails", async () => {
  setAuthTokens(token());
  readFilms();
  const held = gate();
  const started = gate();
  server.use(
    http.patch(writeUrl, async () => {
      started.release();
      await held.wait;
      return HttpResponse.json({ detail: "Save unavailable" }, { status: 503 });
    }),
  );
  show();

  try {
    const watched = await watchedButton();
    expect(watched).toHaveAttribute("aria-pressed", "false");
    await userEvent.setup().click(watched);
    await started.wait;
    expect(watched).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Seen 1 of 3")).toBeVisible();
    act(() => held.release());
    await screen.findByRole("status", { name: "Couldn't save your changes." });
    await waitFor(() =>
      expect(watched).toHaveAttribute("aria-pressed", "false"),
    );
    expect(screen.getByText("Seen 1 of 3")).toBeVisible();
  } finally {
    held.release();
  }
});

it("updates the card and count once a logged viewing is saved", async () => {
  setAuthTokens(token());
  const reads = readFilms();
  const held = gate();
  const started = gate();
  const entry = {
    id: 7,
    tmdb_id: unmarked.tmdb_id,
    watched_on: new Date().toLocaleDateString("en-CA"),
    rating: null,
    review: null,
    rewatch: false,
  };
  const record = {
    ...unmarked.user_movie_data,
    user_watched: true,
    has_entries: true,
    last_logged_on: entry.watched_on,
  };
  server.use(
    http.get(`${writeUrl}/entries`, () =>
      HttpResponse.json({ record: unmarked.user_movie_data, entries: [] }),
    ),
    http.post(`${writeUrl}/entries`, async () => {
      started.release();
      await held.wait;
      return HttpResponse.json(mockEntryCreate({ entry, record }), {
        status: 201,
      });
    }),
  );
  const user = userEvent.setup();
  show();

  try {
    const watched = await watchedButton();
    await user.click(
      within(await card()).getByRole("button", { name: "Review or log" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Review or log" });
    const save = within(dialog).getByRole("button", { name: "Save" });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    await started.wait;
    expect(watched).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Seen 1 of 3")).toBeInTheDocument();
    act(() => held.release());
    expect(await screen.findByText("Seen 2 of 3")).toBeVisible();
    expect(watched).toHaveAttribute("aria-pressed", "true");
    expect(reads()).toBe(1);
  } finally {
    held.release();
  }
});

it("omits the count when signed out", async () => {
  readFilms(films.map((film) => ({ ...film, user_movie_data: null })));
  show();
  await card();
  expect(screen.queryByText(/Seen \d+ of \d+/)).not.toBeInTheDocument();
});

it("omits the count when the role has only upcoming films", async () => {
  setAuthTokens(token());
  readFilms();
  show(`${address}?role=composer`);
  await screen.findByRole("article", { name: "Snow at Dawn" });
  const roles = within(screen.getByRole("group", { name: "Role" }));
  expect(
    roles.getByRole("button", { name: "Composer (1)", pressed: true }),
  ).toBeVisible();
  expect(screen.queryByText(/Seen \d+ of \d+/)).not.toBeInTheDocument();
});
