import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from "@tanstack/react-query";
import { ChakraProvider } from "@chakra-ui/react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { StrictMode } from "react";
import { createMemoryRouter, Link, Outlet, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { toaster, Toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { createEarlyMovieDetail } from "@/lib/earlyMovieDetail";
import { movieDetailQuery, sessionQuery } from "@/lib/queries";
import { queryClient } from "@/lib/queryClient";
import { changeOfUser, sessionKey } from "@/lib/session";
import MovieDetail from "@/pages/movie/MovieDetail";
import { holdRequests, setShownUser } from "@/services/apiClient";
import { defaultSystem } from "@/theme";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { settleToastSubscriptions } from "@tests/helpers/toast";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const id = 550;
const filmOf = (tmdb_id: number) =>
  createMockMovieDetail({
    tmdb_id,
    title: tmdb_id === id ? "Fight Club" : `Film ${tmdb_id}`,
    genre_ids: [],
  });
const film = filmOf(id);
const key = movieDetailQuery(id).queryKey;
const other = 551;
const next = 552;
const notice = "Something went wrong.";
const failureHeading = "Couldn't load this film.";
const clients: QueryClient[] = [];

function setup(retryDelay = 0) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        ...queryClient.getDefaultOptions().queries,
        retryDelay,
      },
    },
  });
  clients.push(client);
  const early = createEarlyMovieDetail(client);
  return { client, early };
}

beforeEach(() => {
  clearBrowserAuth();
  window.location.href = "http://localhost:3000";
  authHandlers();
});

afterEach(() => {
  act(() => {
    for (const client of clients.splice(0)) client.clear();
    onlineManager.setOnline(true);
    toaster.remove();
  });
  setShownUser(() => undefined);
});

type Read = { film: number; early: boolean; shownUser: string | null };
type Answer = number | typeof film;

/** answers each film's read with the status given, or with that film's own details unless others are given */
function watchFilms(answer: (read: Read) => Answer | Promise<Answer>) {
  const reads: Read[] = [];
  server.use(
    http.get(`${apiBaseUrl}/movies/:id`, async ({ request, params }) => {
      const read = {
        film: Number(params.id),
        early: new URL(request.url).searchParams.get("early") === "true",
        shownUser: request.headers.get("X-Shown-User"),
      };
      reads.push(read);
      const given = await answer(read);
      if (typeof given !== "number") return HttpResponse.json(given);
      return given === 200
        ? HttpResponse.json(filmOf(read.film))
        : HttpResponse.json({ detail: "Read refused." }, { status: given });
    }),
  );
  return {
    modes: () => reads.map((read) => (read.early ? "early" : "page")),
    films: () => reads.map((read) => read.film),
    reads,
  };
}

function show(client: QueryClient, pressImmediately = false) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthContextProvider>
            <Outlet />
            <Toaster />
          </AuthContextProvider>
        ),
        children: [
          {
            path: "/",
            element: (
              <>
                <Link to={`/movie/${id}`}>Open film</Link>
                <Link to={`/movie/${next}`}>Open the next film</Link>
              </>
            ),
          },
          { path: "/movie/:id", element: <MovieDetail /> },
        ],
      },
    ],
    { initialEntries: [pressImmediately ? `/movie/${id}` : "/"] },
  );
  const app = (
    <QueryClientProvider client={client}>
      <ChakraProvider value={defaultSystem}>
        <RouterProvider router={router} />
      </ChakraProvider>
    </QueryClientProvider>
  );
  render(pressImmediately ? <StrictMode>{app}</StrictMode> : app);
  return userEvent.setup();
}

function openFilm(user: ReturnType<typeof userEvent.setup>) {
  return user.click(screen.getByRole("link", { name: "Open film" }));
}

function seeFilm(title = film.title) {
  return screen.findByRole("heading", { level: 1, name: title });
}

function expectLoading() {
  expect(document.title).toBe("Film | CineXplorer");
  expect(
    screen.queryByRole("heading", { name: failureHeading }),
  ).not.toBeInTheDocument();
}

function settled(client: QueryClient) {
  return waitFor(() =>
    expect(client.getQueryState(key)?.fetchStatus ?? "idle").toBe("idle"),
  );
}

it.each([200, 429, 503])(
  "opens a film after its early request answered %i",
  async (status) => {
    const { client, early } = setup();
    const page = gate();
    const network = watchFilms(async ({ early }) => {
      if (early) return status;
      await page.wait;
      return 200;
    });
    const user = show(client);
    await settleToastSubscriptions();
    early.rest(id);
    try {
      await waitFor(() => expect(network.modes()).toEqual(["early"]));
      await settled(client);
      early.rest(id);
      expect(screen.queryByText(notice)).not.toBeInTheDocument();

      await openFilm(user);
      if (status !== 200) {
        await waitFor(() => expect(network.modes()).toEqual(["early", "page"]));
        expectLoading();
      }
    } finally {
      page.release();
    }
    expect(await seeFilm()).toBeVisible();
    expect(network.modes()).toEqual(
      status === 200 ? ["early"] : ["early", "page"],
    );
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  },
);

it.each([200, 429, 503])(
  "opens a film pressed while its early %i is on the way",
  async (status) => {
    const { client, early } = setup(60_000);
    const waiting = gate();
    const page = gate();
    const network = watchFilms(async ({ early }) => {
      await (early ? waiting.wait : page.wait);
      return early ? status : 200;
    });
    const user = show(client);
    await settleToastSubscriptions();
    early.rest(id);
    try {
      await waitFor(() => expect(network.modes()).toEqual(["early"]));
      await openFilm(user);
      expectLoading();
      expect(network.modes()).toEqual(["early"]);

      waiting.release();
      if (status !== 200) {
        await waitFor(() => expect(network.modes()).toEqual(["early", "page"]));
        expectLoading();
      }
      expect(screen.queryByText(notice)).not.toBeInTheDocument();
    } finally {
      waiting.release();
      page.release();
    }
    expect(await seeFilm()).toBeVisible();
    expect(network.modes()).toEqual(
      status === 200 ? ["early"] : ["early", "page"],
    );
  },
);

it.each([200, 429, 503])(
  "leaves a film's ordinary %i read alone when the poster rest is reported after the press",
  async (status) => {
    const { client, early } = setup();
    const waiting = gate();
    let pageReads = 0;
    const network = watchFilms(async ({ film, early }) => {
      if (early) return film === other ? 200 : 429;
      await waiting.wait;
      return ++pageReads === 1 ? status : 200;
    });
    const user = show(client);
    await openFilm(user);
    try {
      await waitFor(() => expect(network.modes()).toEqual(["page"]));
      early.rest(id);
      expectLoading();
      early.rest(other);
      await waitFor(() => expect(network.films()).toEqual([id, other]));
    } finally {
      waiting.release();
    }
    if (status === 429) {
      await screen.findByRole("heading", { name: failureHeading });
      await user.click(screen.getByRole("button", { name: "Try again" }));
    }
    expect(await seeFilm()).toBeVisible();
    expect(network.modes()).toEqual(
      status === 200 ? ["page", "early"] : ["page", "early", "page"],
    );
  },
);

it.each(["before", "during"])(
  "gives the page its full retry budget and ordinary notices after an early 503 %s the press",
  async (when) => {
    const { client, early } = setup();
    const waiting = gate();
    let pageReads = 0;
    const network = watchFilms(async ({ early }) => {
      if (early) {
        await waiting.wait;
        return 503;
      }
      return ++pageReads < 3 ? 503 : 200;
    });
    const user = show(client);
    await settleToastSubscriptions();
    early.rest(id);
    try {
      await waitFor(() => expect(network.modes()).toEqual(["early"]));
      if (when === "before") {
        waiting.release();
        await settled(client);
        expect(screen.queryByText(notice)).not.toBeInTheDocument();
      }
      await openFilm(user);
    } finally {
      waiting.release();
    }
    expect(await seeFilm()).toBeVisible();
    expect(await screen.findByText(notice)).toBeVisible();
    expect(network.modes()).toEqual(["early", "page", "page", "page"]);
  },
);

it("keeps the early read through React's development remount and hands over its failure", async () => {
  const { client, early } = setup();
  // with the sign-in unread, the remount would abort that read, and the connection it leaves can fail the next test's
  client.setQueryData(sessionKey, null);
  const waiting = gate();
  const network = watchFilms(async ({ early }) => {
    if (early) await waiting.wait;
    return early ? 429 : 200;
  });
  early.rest(id);
  try {
    await waitFor(() => expect(network.modes()).toEqual(["early"]));
    const cache = client.getQueryCache();
    const query = cache.find({ queryKey: key, exact: true });
    const events: string[] = [];
    const unsubscribe = cache.subscribe((event) => {
      if (event.query !== query) return;
      if (event.type === "observerAdded" || event.type === "observerRemoved")
        events.push(event.type);
      if (event.type === "updated" && event.action.type === "fetch")
        events.push("fetch");
    });
    try {
      show(client, true);
      expectLoading();
      expect(events).toEqual([
        "observerAdded",
        "observerRemoved",
        "observerAdded",
      ]);
      expect(network.modes()).toEqual(["early"]);
    } finally {
      unsubscribe();
    }
  } finally {
    waiting.release();
  }
  expect(await seeFilm()).toBeVisible();
  expect(network.modes()).toEqual(["early", "page"]);
});

it.each(["before", "during"])(
  "drops an early answer from the previous user when the user changes %s the press",
  async (when) => {
    const { client, early } = setup();
    const waiting = gate();
    const oldAnswer = gate();
    const newFilm = { ...film, title: "New user's film" };
    const network = watchFilms(async ({ early }) => {
      if (!early) return newFilm;
      await waiting.wait;
      oldAnswer.release();
      return { ...film, title: "Old user's film" };
    });
    const user = show(client);
    early.rest(id);
    try {
      await waitFor(() => expect(network.modes()).toEqual(["early"]));
      if (when === "during") await openFilm(user);
      await act(async () => changeOfUser(client));
      early.rest(other);
      expect(
        client.getQueryState(movieDetailQuery(other).queryKey),
      ).toBeUndefined();
      early.leave(other);
      if (when === "during") expect(await seeFilm(newFilm.title)).toBeVisible();
    } finally {
      waiting.release();
    }
    await act(async () => oldAnswer.wait);
    if (when === "before") await openFilm(user);
    expect(await seeFilm(newFilm.title)).toBeVisible();
    expect(network.modes()).toEqual(["early", "page"]);
    expect(
      screen.queryByRole("heading", { name: "Old user's film" }),
    ).not.toBeInTheDocument();
  },
);

it.each([200, 503])(
  "asks only for the latest different rest when the early %i ends",
  async (status) => {
    const { client, early } = setup();
    const waiting = gate();
    const network = watchFilms(async ({ film }) => {
      if (film === id) await waiting.wait;
      return status;
    });
    const user = show(client);
    early.rest(id);
    try {
      await waitFor(() => expect(network.films()).toEqual([id]));
      early.leave(id);
      early.rest(other);
      early.leave(other);
      early.rest(next);
      expect(
        client.getQueryState(movieDetailQuery(other).queryKey),
      ).toBeUndefined();
      expect(
        client.getQueryState(movieDetailQuery(next).queryKey),
      ).toBeUndefined();
    } finally {
      waiting.release();
    }
    await waitFor(() => expect(network.films()).toEqual([id, next]));
    expect(network.modes()).toEqual(["early", "early"]);
    if (status !== 200) return;

    await user.click(screen.getByRole("link", { name: "Open the next film" }));
    expect(await seeFilm(`Film ${next}`)).toBeVisible();
    expect(network.films()).toEqual([id, next]);
  },
);

it("drops a queued rest if the pointer has left and asks again only after leaving a failed rest", async () => {
  const { client, early } = setup();
  const waiting = gate();
  const network = watchFilms(async () => {
    await waiting.wait;
    return 503;
  });
  early.rest(id);
  try {
    await waitFor(() => expect(network.films()).toEqual([id]));
    early.leave(id);
    early.rest(other);
    early.leave(other);
  } finally {
    waiting.release();
  }
  await settled(client);
  expect(
    client.getQueryState(movieDetailQuery(other).queryKey),
  ).toBeUndefined();
  early.rest(id);
  await waitFor(() => expect(network.films()).toEqual([id, id]));
  await settled(client);
  early.rest(id);
  expect(client.getQueryState(key)?.fetchStatus ?? "idle").toBe("idle");
  expect(network.films()).toEqual([id, id]);
});

it.each(["fresh", "stale"])(
  "does not ask for a film with a %s copy",
  async (age) => {
    const { client, early } = setup();
    const network = watchFilms(() => 200);
    client.setQueryData(key, film, {
      updatedAt: age === "fresh" ? Date.now() : 1,
    });
    early.rest(id);
    expect(client.getQueryState(key)?.fetchStatus).toBe("idle");
    early.rest(other);
    await waitFor(() => expect(network.films()).toEqual([other]));
  },
);

it.each(["expired", "mismatched"])(
  "does not start a read with a sign-in that is %s",
  async (kind) => {
    const { client, early } = setup();
    const network = watchFilms(() => 200);
    client.setQueryData(sessionKey, profile);
    setAuthTokens(
      kind === "expired"
        ? token(Math.floor(Date.now() / 1000) - 1)
        : token(undefined, profile.id + 1),
    );
    early.rest(id);
    expect(client.getQueryState(key)).toBeUndefined();

    setAuthTokens(token());
    early.leave(id);
    early.rest(id);
    await waitFor(() => expect(network.modes()).toEqual(["early"]));
  },
);

it.each([429, 503])(
  "does not queue an early read offline or change the page's retry count for %i",
  async (status) => {
    const { client, early } = setup();
    const network = watchFilms(({ film }) => (film === id ? status : 200));
    const user = show(client);
    act(() => onlineManager.setOnline(false));
    early.rest(id);
    expect(client.getQueryState(key)).toBeUndefined();
    await openFilm(user);
    expectLoading();
    expect(network.modes()).toEqual([]);

    act(() => onlineManager.setOnline(true));
    expect(
      await screen.findByRole("heading", { name: failureHeading }),
    ).toBeVisible();
    expect(network.modes()).toEqual(
      status === 429 ? ["page"] : ["page", "page", "page"],
    );

    early.leave(id);
    early.rest(other);
    await waitFor(() => expect(network.modes().at(-1)).toBe("early"));
  },
);

it.each([401, 412, 503])(
  "keeps a %i silent with no film page waiting and still sends the shown user",
  async (status) => {
    const { client, early } = setup();
    const network = watchFilms(() => status);
    let renewals = 0;
    server.use(
      http.post(`${apiBaseUrl}/auth/refresh`, () => {
        renewals++;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    setAuthTokens(token());
    client.setQueryData(sessionKey, profile);
    show(client);
    await settleToastSubscriptions();
    early.rest(id);
    await waitFor(() => {
      expect(network.reads).toEqual([
        { film: id, early: true, shownUser: String(profile.id) },
      ]);
    });
    await settled(client);
    await waitFor(() =>
      expect(client.getQueryState(key)?.error ?? null).toBeNull(),
    );
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open film" })).toBeVisible();
    expect(window.location.href).toBe("http://localhost:3000");
    expect(window.location.reload).not.toHaveBeenCalled();
    expect(renewals).toBe(0);
    expect(network.modes()).toEqual(["early"]);
  },
);

/** open the page of someone remembered, whose sign-in another tab then replaces with someone else's */
async function openThenReplace(client: QueryClient) {
  setAuthTokens(token());
  await client.fetchQuery(sessionQuery());
  const user = show(client);
  await settleToastSubscriptions();
  return {
    user,
    replace: () => setAuthTokens(token(undefined, profile.id + 1)),
  };
}

it.each(["not held", "held"])(
  "leaves the page alone at a rest once its sign-in is gone, and reloads it at the press (details %s)",
  async (details) => {
    const { client, early } = setup();
    const network = watchFilms(() => 200);
    let logReads = 0;
    server.use(
      http.get(`${apiBaseUrl}/user-movie-data/:id/entries`, () => {
        logReads++;
        return HttpResponse.json({ entries: [] });
      }),
    );
    const { user, replace } = await openThenReplace(client);
    if (details === "held") client.setQueryData(key, film);
    replace();

    early.rest(details === "held" ? other : id);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(window.location.reload).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Open film" })).toBeVisible();

    await openFilm(user);
    await waitFor(() => expect(window.location.reload).toHaveBeenCalledOnce());
    if (details === "held") expect(await seeFilm()).toBeVisible();
    expect(network.reads).toEqual([]);
    expect(logReads).toBe(0);
  },
);

it("hands a rest stopped on its way over to the page the press opened, which reloads", async () => {
  const { client, early } = setup();
  const network = watchFilms(() => 200);
  const { user, replace } = await openThenReplace(client);
  // another tab's sign-out holds the request back after the rest has been checked
  const release = holdRequests();
  early.rest(id);
  await openFilm(user);
  replace();
  expect(window.location.reload).not.toHaveBeenCalled();
  release();

  await waitFor(() => expect(window.location.reload).toHaveBeenCalledOnce());
  expect(network.reads).toEqual([]);
});
