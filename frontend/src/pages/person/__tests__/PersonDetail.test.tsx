import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { Link, Outlet, Route, Routes } from "react-router";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { apiBaseUrl } from "@/config/baseUrls";
import { ROUTES } from "@/constants/routes";
import { queryClient } from "@/lib/queryClient";
import { changeOfUser, sessionKey } from "@/lib/session";
import PersonDetail from "@/pages/person/PersonDetail";
import { setupAppTest, startAt } from "@tests/helpers/app-test";
import { authHandlers, clearBrowserAuth, profile } from "@tests/helpers/auth";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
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
      <AuthContextProvider>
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
      </AuthContextProvider>
    </QueryClientProvider>,
    { initialRoute },
  );
  return client;
}

async function expectNotFound() {
  expect(await heading("Person not found")).toBeVisible();
  expect(
    screen.getByText(
      "The person you're looking for doesn't exist or has been removed.",
    ),
  ).toBeVisible();
  expect(screen.getByRole("link", back)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Try again" }),
  ).not.toBeInTheDocument();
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

it("keeps a director's best-known films and their lines when filtering for one small acting part", async () => {
  mockViewport(1280, 900, false);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);
  const ranked = [3, 2, 1, 4, 5, 6, 7, 8, 9, 10];
  const films = Array.from({ length: 12 }, (_, index) => {
    const id = index + 1;
    const rank = ranked.indexOf(id);
    return {
      ...createMockMovieListItem({
        tmdb_id: id,
        title: `Directed Film ${id}`,
        vote_count: rank < 0 ? 100 : 300 - rank,
      }),
      roles: ["director"],
      characters: [],
      released: true,
    };
  });
  server.use(
    http.get(`${peopleUrl}/${person.id}`, () =>
      HttpResponse.json({
        ...person,
        roles: ["director"],
        known_for: ranked,
        films: [
          {
            ...createMockMovieListItem({
              tmdb_id: 13,
              title: "Harbor Lights",
              vote_count: 40,
            }),
            roles: ["actor"],
            characters: ["Passerby"],
            released: true,
          },
          ...films,
        ],
      }),
    ),
  );
  show();
  await heading(person.name);

  const gridSection = screen.getByRole("region", { name: "Films" });
  const grid = within(gridSection);
  const rowSection = screen.getByRole("region", { name: "Known for" });
  const row = within(rowSection);
  const headerRoles = screen
    .getAllByText("Director")
    .filter(
      (label) => !rowSection.contains(label) && !gridSection.contains(label),
    );
  expect(headerRoles).toHaveLength(1);
  expect(screen.queryByText("Director, Actor")).not.toBeInTheDocument();
  expect(grid.getByRole("button", { name: "Director (12)" })).toBeVisible();

  function expectRankedFilmsAndLines() {
    const items = row.getAllByRole("listitem");
    expect(items).toHaveLength(ranked.length);
    for (const [index, id] of ranked.entries()) {
      const element = items[index];
      if (!element) throw new Error(`Missing item for Directed Film ${id}`);
      const item = within(element);
      expect(
        item.getByRole("link", { name: `Directed Film ${id}` }),
      ).toBeVisible();
      expect(item.getByText("Director")).toBeVisible();
    }
  }

  expectRankedFilmsAndLines();
  await userEvent
    .setup()
    .click(grid.getByRole("button", { name: "Actor (1)" }));

  expect(grid.getAllByRole("article")).toEqual([
    grid.getByRole("article", { name: "Harbor Lights" }),
  ]);
  expect(grid.getByText("Passerby")).toBeVisible();
  expectRankedFilmsAndLines();
});

function personSpinner() {
  const link = screen.getByRole("link", back);
  return link.closest(".chakra-container")?.querySelector(".chakra-spinner");
}

function expectPersonSpinner() {
  return waitFor(() => expect(personSpinner()).toBeVisible(), {
    timeout: 3000,
  });
}

it("shows the spinner after a quiet wait with a back link while reading the person, and says so once", async () => {
  const release = holdPerson();
  render(<LiveAnnouncer />);
  const region = screen.getByRole("status");
  show();
  try {
    expect(personSpinner()).toBeNull();
    expect(region).toBeEmptyDOMElement();
    await expectPersonSpinner();
    await waitFor(() => expect(region).toHaveTextContent(/^Loading person$/));
    expect(screen.getAllByRole("status")).toEqual([region]);
    expect(screen.getByRole("link", back)).toBeVisible();
  } finally {
    act(() => release.release());
  }
});

it("says a person isn't there, with a way back and nothing to try again", async () => {
  server.use(
    http.get(`${peopleUrl}/${person.id}`, () =>
      HttpResponse.json({ detail: "No such record." }, { status: 404 }),
    ),
  );
  show();
  await expectNotFound();
  expect(screen.queryByText(/No such record/)).not.toBeInTheDocument();
});

it.each([
  "no-such-number",
  "%20",
  "0x1",
  "1e2",
  "-1",
  "1.00000000000000001",
  "90071992547409930",
])(
  "says the person isn't there without making a read for the ID %s",
  async (id) => {
    let reads = 0;
    server.use(
      http.get(`${peopleUrl}/:id`, () => {
        reads++;
        return HttpResponse.json(person);
      }),
    );
    show(`/person/${id}`);
    await expectNotFound();
    expect(document.title).toBe("Person not found | CineXplorer");
    expect(reads).toBe(0);
  },
);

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
    user_movie_data: null,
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
  show(address, true);
  const watched = { name: "Watched", pressed: true };
  try {
    await heading(person.name);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await heading("Ada Marlow, signed in");
    expect(adaReads).toBe(2);

    await user.click(screen.getByRole("link", { name: "Open Emil" }));
    await heading(second.name);
    expect(screen.getByRole("button", watched)).toBeInTheDocument();
    expect(screen.getByText("Seen 1 of 1")).toBeVisible();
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
    expect(screen.queryByRole("button", watched)).not.toBeInTheDocument();
    await expectPersonSpinner();
    act(() => releaseGuest.release());
    await heading(second.name);
    expect(emilReads).toBe(2);
    expect(screen.getByRole("article", { name: film.title })).toBeVisible();
    expect(screen.queryByRole("button", watched)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Seen /)).not.toBeInTheDocument();
  } finally {
    act(() => releaseGuest.release());
  }
});

it("reads a person again from Try again, handing its focus to the back link", async () => {
  const second = gate();
  const third = gate();
  let reads = 0;
  server.use(
    http.get(`${peopleUrl}/${person.id}`, async () => {
      reads++;
      if (reads === 2) await second.wait;
      if (reads === 3) await third.wait;
      if (reads === 3) return HttpResponse.json(person);
      return HttpResponse.json(
        { detail: "The catalogue is unavailable." },
        { status: 503 },
      );
    }),
  );
  const failure = "Couldn't load this person.";
  const tryAgain = { name: "Try again" };
  show();
  const user = userEvent.setup();
  try {
    expect(await heading(failure)).toBeVisible();
    expect(screen.queryByText(/catalogue|status code/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", back)).toBeVisible();

    await user.click(screen.getByRole("button", tryAgain));
    await expectPersonSpinner();
    expect(screen.getByRole("link", back)).toHaveFocus();
    act(() => second.release());
    expect(await heading(failure)).toBeVisible();
    expect(screen.getByRole("link", back)).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("button", tryAgain)).toHaveFocus();
    await user.keyboard("{Enter}");
    await expectPersonSpinner();
    expect(screen.getByRole("link", back)).toHaveFocus();
  } finally {
    act(() => {
      second.release();
      third.release();
    });
  }
  expect(await heading(person.name)).toBeVisible();
  expect(screen.getByRole("link", back)).toHaveFocus();
  expect(reads).toBe(3);
});

it("keeps the loaded person and title while a failed refresh can be retried", async () => {
  const again = gate();
  let reads = 0;
  server.use(
    http.get(`${peopleUrl}/${person.id}`, async () => {
      reads++;
      if (reads === 2)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
      if (reads > 2) await again.wait;
      return HttpResponse.json(person);
    }),
  );
  const user = userEvent.setup();
  const client = show();
  const name = await heading(person.name);
  await act(() => client.invalidateQueries());
  const tryAgain = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getAllByRole("heading", { level: 1 })).toEqual([name]);
  expect(name).toBeVisible();
  expect(document.title).toBe(`${person.name} | CineXplorer`);
  try {
    await user.click(tryAgain);
    await user.click(tryAgain);
    expect(tryAgain).toHaveFocus();
  } finally {
    act(() => again.release());
  }
  await waitFor(() => expect(tryAgain).not.toBeInTheDocument());
  expect(name).toBeVisible();
  expect(screen.getByRole("link", back)).toHaveFocus();
  expect(reads).toBe(3);
});

it("shows that a person is gone when a refresh returns 404", async () => {
  const client = show();
  const name = await heading(person.name);
  server.use(
    http.get(`${peopleUrl}/${person.id}`, () =>
      HttpResponse.json({ detail: "Not found" }, { status: 404 }),
    ),
  );

  await act(() => client.invalidateQueries());

  await expectNotFound();
  expect(name).not.toBeInTheDocument();
  expect(document.title).toBe("Person not found | CineXplorer");

  server.use(
    http.get(`${peopleUrl}/${person.id}`, () =>
      HttpResponse.json({ detail: "Unavailable" }, { status: 503 }),
    ),
  );
  await act(() => client.invalidateQueries());

  expect(await heading("Couldn't load this person.")).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: person.name }),
  ).not.toBeInTheDocument();
});

it("keeps waiting for the person offline and shows them after reconnecting", async () => {
  onlineManager.setOnline(false);
  onTestFinished(() => onlineManager.setOnline(true));
  show();
  expect(personSpinner()).toBeNull();
  await expectPersonSpinner();
  expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  act(() => onlineManager.setOnline(true));
  expect(await heading(person.name)).toBeVisible();
});
