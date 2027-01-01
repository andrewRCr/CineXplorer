import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import {
  PriorityToaster,
  Toaster,
  priorityToaster,
  toaster,
} from "@/components/core/chakra/toaster";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { prefetchHomeFilm } from "@/lib/prefetchHomeFilm";
import { featuredFilmQuery } from "@/lib/queries";
import { changeOfUser } from "@/lib/session";
import Home from "@/pages/home/Home";
import { homeHandlers } from "@/pages/home/__tests__/homeFixtures";
import type { FeaturedMovie } from "@/services/movieService";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { loadPicture } from "@tests/helpers/picture";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { settleToastSubscriptions } from "@tests/helpers/toast";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";

const featuredUrl = `${apiBaseUrl}/movies/featured`;
const { queryKey } = featuredFilmQuery();
const headline = "Track what you watch. Find what's next.";
const film: FeaturedMovie = {
  tmdb_id: 550,
  title: "Fight Club",
  release_date: "1999-10-15",
  backdrop_path: "/featured-test.jpg",
  tagline: null,
  focus_point: null,
  mirrored: false,
  directors: [],
};

function holdSession(signedIn = false) {
  const started = gate();
  const answer = gate();
  onTestFinished(answer.release);
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      started.release();
      await answer.wait;
      return signedIn
        ? HttpResponse.json({
            meta: { is_authenticated: true },
            data: { user: profile },
          })
        : HttpResponse.json({ status: 401 }, { status: 401 });
    }),
  );
  return { started: started.wait, release: answer.release };
}

function startAt(path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const prefetched = prefetchHomeFilm(client, new URL(path, siteOrigin));
  return { client, prefetched };
}

async function renderHome(client: QueryClient, reactStrictMode = false) {
  render(
    <QueryClientProvider client={client}>
      <AuthContextProvider>
        <Home />
      </AuthContextProvider>
      <Toaster />
      <PriorityToaster />
    </QueryClientProvider>,
    { reactStrictMode },
  );
  await settleToastSubscriptions();
}

beforeEach(() => {
  clearBrowserAuth();
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
  authHandlers();
  homeHandlers();
});

it.each([
  ["finishes before the session check", "/?film=0", true],
  ["is still in flight on the hero's StrictMode remount", "/", false],
])("reads Home's film once when it %s", async (_timing, path, finished) => {
  const session = holdSession();
  const filmAnswer = gate();
  onTestFinished(filmAnswer.release);
  let reads = 0;
  let aborts = 0;
  server.use(
    http.get(featuredUrl, async ({ request }) => {
      reads++;
      request.signal.addEventListener("abort", () => aborts++);
      await filmAnswer.wait;
      return HttpResponse.json(film);
    }),
  );

  const { client, prefetched } = startAt(path);
  await renderHome(client, true);
  await session.started;
  await waitFor(() => expect(reads).toBe(1));
  expect(screen.queryByRole("heading", { name: headline })).toBeNull();
  if (finished) {
    filmAnswer.release();
    await prefetched;
  }

  session.release();
  await screen.findByRole("heading", { name: headline });
  filmAnswer.release();
  loadPicture(
    await screen.findByAltText(""),
    `https://image.tmdb.org/t/p/w1280${film.backdrop_path}`,
  );
  expect(await screen.findByRole("link", { name: film.title })).toHaveAttribute(
    "href",
    `/movie/${film.tmdb_id}?from=home`,
  );
  expect(reads).toBe(1);
  expect(aborts).toBe(0);
});

it.each(["succeeds", "fails"])(
  "asks again on mount after the startup read fails, and the new read %s",
  async (result) => {
    const session = holdSession();
    let reads = 0;
    server.use(
      http.get(featuredUrl, () => {
        reads++;
        return reads > 1 && result === "succeeds"
          ? HttpResponse.json(film)
          : HttpResponse.json({}, { status: 503 });
      }),
    );

    const { client, prefetched } = startAt();
    await renderHome(client);
    await session.started;
    await prefetched;
    expect(reads).toBe(1);
    expect(client.getQueryState(queryKey)).toMatchObject({
      status: "error",
      data: undefined,
    });

    session.release();
    expect(
      await screen.findByRole("heading", { name: headline }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Create account" })).toBeVisible();
    if (result === "succeeds") {
      loadPicture(
        await screen.findByAltText(""),
        `https://image.tmdb.org/t/p/w1280${film.backdrop_path}`,
      );
      expect(
        await screen.findByRole("link", { name: film.title }),
      ).toBeVisible();
    } else {
      await waitFor(() => {
        expect(reads).toBe(2);
        expect(client.getQueryState(queryKey)).toMatchObject({
          status: "error",
          fetchStatus: "idle",
        });
      });
      expect(screen.queryByRole("link", { name: film.title })).toBeNull();
    }
    expect(reads).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Something went wrong.")).toBeNull();
  },
);

it.each<{ path: string; storage?: "sessionStorage" | "localStorage" }>([
  { path: "/featured" },
  { path: "/?film=5e2" },
  { path: "/", storage: "sessionStorage" },
  { path: "/", storage: "localStorage" },
])("skips $path with marker storage $storage", async ({ path, storage }) => {
  if (storage) setAuthTokens(token(), storage);
  let reads = 0;
  server.use(
    http.get(featuredUrl, () => {
      reads++;
      return HttpResponse.json(film);
    }),
  );

  await startAt(path).prefetched;
  expect(reads).toBe(0);
});

it("makes no further hero read for a provider session and clears the film on a user change", async () => {
  const session = holdSession(true);
  const filmAnswer = gate();
  onTestFinished(filmAnswer.release);
  let reads = 0;
  server.use(
    http.get(featuredUrl, async () => {
      reads++;
      await filmAnswer.wait;
      return HttpResponse.json(film);
    }),
  );

  const { client, prefetched } = startAt();
  await renderHome(client);
  await session.started;
  await waitFor(() => expect(reads).toBe(1));
  session.release();
  expect(
    await screen.findByRole("heading", { name: "Welcome, Movie" }),
  ).toBeVisible();
  expect(screen.queryByRole("heading", { name: headline })).toBeNull();

  filmAnswer.release();
  await prefetched;
  expect(client.getQueryData(queryKey)).toEqual(film);
  await act(() => changeOfUser(client));
  expect(client.getQueryData(queryKey)).toBeUndefined();
  expect(reads).toBe(1);
});
