import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { Link, Outlet, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiBaseUrl } from "@/config/baseUrls";
import { ROUTES } from "@/constants/routes";
import { queryClient } from "@/lib/queryClient";
import { changeOfUser, sessionKey } from "@/lib/session";
import PersonDetail from "@/pages/person/PersonDetail";
import type { components } from "@/types/api";
import { setupAppTest, startAt } from "@tests/helpers/app-test";
import { authHandlers, clearBrowserAuth, profile } from "@tests/helpers/auth";
import { act, screen } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockMovieListItem,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const address = `/person/${person.id}`;
const peopleUrl = `${apiBaseUrl}/people`;
const second = { ...person, id: 711, name: "Emil Vale" };
const back = { name: "Back to Results" };
const heading = (name: string) =>
  screen.findByRole("heading", { level: 1, name });

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  server.use(
    http.get(`${peopleUrl}/${person.id}`, () => HttpResponse.json(person)),
    http.get(`${peopleUrl}/${second.id}`, () => HttpResponse.json(second)),
  );
});

function SessionControls() {
  const client = useQueryClient();
  const setSession = (user: typeof profile | null) => {
    client.setQueryData(sessionKey, user);
    void changeOfUser(client);
  };
  return (
    <>
      <button onClick={() => setSession(profile)}>Sign in</button>
      <button onClick={() => setSession(null)}>Sign out</button>
    </>
  );
}

function show(initialRoute = address, controls = false) {
  const defaults = queryClient.getDefaultOptions();
  const client = new QueryClient({
    defaultOptions: {
      queries: { ...defaults.queries, retry: false, gcTime: Infinity },
    },
  });
  renderWithRoute(
    "*",
    <QueryClientProvider client={client}>
      <Routes>
        <Route
          element={
            <>
              <Outlet />
              {controls && (
                <>
                  <Link to={address}>Open Ada</Link>
                  <Link to={`/person/${second.id}`}>Open Emil</Link>
                  <Link to={`${address}?from=browse`}>
                    Open Ada from Browse
                  </Link>
                  <SessionControls />
                </>
              )}
            </>
          }
        >
          <Route path={ROUTES.PERSON_DETAIL} element={<PersonDetail />} />
        </Route>
      </Routes>
    </QueryClientProvider>,
    { initialRoute },
  );
  return client;
}

function holdPerson() {
  const release = gate();
  server.use(
    http.get(`${peopleUrl}/${person.id}`, async () => {
      await release.wait;
      return HttpResponse.json(person);
    }),
  );
  return release;
}

describe("public route", () => {
  setupAppTest();

  it("opens the person with their name as the only first-level heading", async () => {
    startAt(address);
    const name = await heading(person.name);
    expect(screen.getAllByRole("heading", { level: 1 })).toEqual([name]);
    expect(screen.getByRole("link", back)).toBeVisible();
  });
});

it("shows the spinner with a back link while reading the person", () => {
  const release = holdPerson();
  show();
  try {
    expect(
      screen.getByRole("status", { name: "Loading person" }),
    ).toBeVisible();
    expect(screen.getByRole("link", back)).toBeVisible();
  } finally {
    act(() => release.release());
  }
});

it.each([
  [
    404,
    "Person Not Found",
    "The person you're looking for doesn't exist or has been removed.",
  ],
  [503, "Error Loading Person", "The catalogue is unavailable."],
])("shows the state for status %s", async (status, title, message) => {
  server.use(
    http.get(`${peopleUrl}/${person.id}`, () =>
      HttpResponse.json(
        { detail: "The catalogue is unavailable." },
        { status },
      ),
    ),
  );
  show();
  expect(await heading(title)).toBeVisible();
  expect(screen.getByText(message)).toBeVisible();
  expect(screen.getByRole("link", back)).toBeVisible();
});

it("shows an error without making a read for a non-numeric ID", async () => {
  let reads = 0;
  server.use(
    http.get(`${peopleUrl}/:id`, () => {
      reads++;
      return HttpResponse.json(person);
    }),
  );
  show("/person/no-such-number");
  expect(await heading("Error Loading Person")).toBeVisible();
  expect(reads).toBe(0);
});

it.each([false, true])(
  "hands focus to the next back link only if the visitor kept it there (moved: %s)",
  async (moved) => {
    const release = holdPerson();
    const user = userEvent.setup();
    show();
    try {
      await user.tab();
      expect(screen.getByRole("link", back)).toHaveFocus();
      if (moved) await user.tab();
    } finally {
      act(() => release.release());
    }
    await heading(person.name);
    if (moved) expect(document.body).toHaveFocus();
    else expect(screen.getByRole("link", back)).toHaveFocus();
  },
);

describe("scroll position", () => {
  beforeEach(() => {
    vi.stubGlobal("scrollY", 0);
    vi.mocked(window.scrollTo).mockImplementation(
      (leftOrOptions?: number | ScrollToOptions, top?: number) => {
        Object.assign(window, {
          scrollY: typeof leftOrOptions === "number" ? top : leftOrOptions?.top,
        });
      },
    );
  });

  afterEach(() => {
    vi.mocked(window.scrollTo).mockReset();
    vi.unstubAllGlobals();
  });

  it.each([
    ["Open Emil", second.name, 0],
    ["Open Ada from Browse", person.name, 1200],
  ])("%s controls the scroll position for %s", async (link, name, top) => {
    const user = userEvent.setup();
    show(address, true);
    await heading(person.name);
    window.scrollTo(0, 1200);
    await user.click(screen.getByRole("link", { name: link }));
    await heading(name);
    expect(window.scrollY).toBe(top);
  });
});

it("rereads the open person on sign-in and sign-out and clears another person's cached marks", async () => {
  const releaseGuest = gate();
  const film = {
    ...createMockMovieListItem(),
    roles: ["actor"],
    characters: [],
    released: true,
  };
  const signedInFilm = {
    ...film,
    user_movie_data: createMockUserMovieData({ user_watched: true }),
  };
  let adaReads = 0;
  let emilReads = 0;
  server.use(
    http.get(`${peopleUrl}/${person.id}`, () => {
      adaReads++;
      return HttpResponse.json({
        ...person,
        name:
          adaReads === 3
            ? "Ada Marlow, signed out"
            : adaReads === 2
              ? "Ada Marlow, signed in"
              : person.name,
      });
    }),
    http.get(`${peopleUrl}/${second.id}`, async () => {
      emilReads++;
      if (emilReads === 1)
        return HttpResponse.json({ ...second, films: [signedInFilm] });
      await releaseGuest.wait;
      return HttpResponse.json({ ...second, films: [film] });
    }),
  );
  const user = userEvent.setup();
  const client = show(address, true);
  const emilMarks = () =>
    client.getQueryData<components["schemas"]["PersonDetailSchema"]>([
      "people",
      "detail",
      second.id,
    ])?.films[0]?.user_movie_data;
  try {
    await heading(person.name);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await heading("Ada Marlow, signed in");
    expect(adaReads).toBe(2);

    await user.click(screen.getByRole("link", { name: "Open Emil" }));
    await heading(second.name);
    expect(emilMarks()?.user_watched).toBe(true);
    await user.click(screen.getByRole("link", { name: "Open Ada" }));
    await heading("Ada Marlow, signed in");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    await heading("Ada Marlow, signed out");
    expect(adaReads).toBe(3);
    expect(emilReads).toBe(1);

    await user.click(screen.getByRole("link", { name: "Open Emil" }));
    expect(
      screen.queryByRole("heading", { level: 1, name: second.name }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "Loading person" }),
    ).toBeVisible();
    act(() => releaseGuest.release());
    await heading(second.name);
    expect(emilReads).toBe(2);
    expect(emilMarks()).toBeUndefined();
  } finally {
    act(() => releaseGuest.release());
  }
});
