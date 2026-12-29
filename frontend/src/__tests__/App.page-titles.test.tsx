import { afterEach, beforeEach, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { openLink, setupAppTest, startAt } from "@tests/helpers/app-test";
import { token } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

setupAppTest();

const originalTitle = document.title;

beforeEach(() => {
  document.title = "CineXplorer";
});

afterEach(() => {
  document.title = originalTitle;
});

function expectTitle(title: string) {
  return waitFor(() => expect(document.title).toBe(`${title} | CineXplorer`));
}

it.each([
  ["/", "Home"],
  ["/featured", "Home"],
  ["/browse", "Explore"],
  ["/browse/now-playing", "In theaters"],
  ["/browse/upcoming", "Coming soon"],
  ["/search?query=film", "Search results"],
  ["/login", "Sign in"],
  ["/register", "Create account"],
  ["/forgot-password", "Reset your password"],
  ["/privacy", "Privacy policy"],
  ["/terms", "Terms of service"],
  ["/forbidden", "Access denied"],
  ["/missing-page", "Page not found"],
  ["/browse/sequential", "Sequential browse"],
  ["/dev/typography-debug", "Typography debug"],
  ["/dev/layout-debug", "Layout debug"],
])("sets the title for %s", async (path, title) => {
  startAt(path);
  await expectTitle(title);
});

it("sets the theme debug title", async () => {
  // load the dev-only module before timing the routed render
  await import("@/pages/dev/theme-debug/ThemeDebug");
  startAt("/dev/theme-debug");
  await expectTitle("Theme debug");
});

it.each([
  ["/watchlist", "Watchlist"],
  ["/library", "Library"],
  ["/history", "History"],
  ["/testlogin", "Test sign-in"],
])("sets the signed-in title for %s", async (path, title) => {
  setAuthTokens(token());
  startAt(path);
  await expectTitle(title);
});

it("titles the sign-in check before redirecting a signed-out visitor", async () => {
  const session = gate();
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      await session.wait;
      return HttpResponse.json({ status: 401 }, { status: 401 });
    }),
  );
  try {
    startAt("/privacy");
    await expectTitle("Privacy policy");
    openLink("/library");
    await expectTitle("Checking your sign-in");
    expect(
      screen.queryByText("Checking your sign-in..."),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByText(
        "Checking your sign-in...",
        {},
        { timeout: 3000 },
      ),
    ).toBeVisible();
  } finally {
    session.release();
  }
  await expectTitle("Sign in");
  expect(window.location.search).toBe("?next=%2Flibrary");
});

it("replaces the previous film's title while loading and restores it on Back", async () => {
  const first = createMockMovieDetail({ tmdb_id: 82, title: "First film" });
  const second = createMockMovieDetail({ tmdb_id: 83, title: "Second film" });
  const secondResponse = gate();
  server.use(
    http.get(`${apiBaseUrl}/movies/82`, () => HttpResponse.json(first)),
    http.get(`${apiBaseUrl}/movies/83`, async () => {
      await secondResponse.wait;
      return HttpResponse.json(second);
    }),
  );
  startAt("/movie/82");
  await expectTitle(first.title);
  try {
    openLink("/movie/83");
    await expectTitle("Film");
  } finally {
    secondResponse.release();
  }
  await expectTitle(second.title);
  window.history.back();
  await expectTitle(first.title);
});

it("keeps the generic film title when the loaded film has a blank name", async () => {
  const film = createMockMovieDetail({ tmdb_id: 82, title: "   " });
  server.use(
    http.get(`${apiBaseUrl}/movies/82`, () => HttpResponse.json(film)),
  );
  startAt("/movie/82");
  expect(await screen.findByText("A great test movie")).toBeVisible();
  await expectTitle("Film");
});

it("uses the person's name after showing the loading title", async () => {
  const response = gate();
  server.use(
    http.get(`${apiBaseUrl}/people/${person.id}`, async () => {
      await response.wait;
      return HttpResponse.json(person);
    }),
  );
  startAt(`/person/${person.id}`);
  try {
    await expectTitle("Person");
  } finally {
    response.release();
  }
  await expectTitle(person.name);
});

it.each([
  ["movie", "movies", 404, "Film not found"],
  ["movie", "movies", 500, "Couldn’t load film"],
  ["person", "people", 404, "Person not found"],
  ["person", "people", 500, "Couldn’t load person"],
])(
  "sets the title for a %s request to %s returning %i",
  async (kind, resource, status, title) => {
    server.use(
      http.get(`${apiBaseUrl}/${resource}/82`, () =>
        HttpResponse.json({ detail: "Unavailable" }, { status }),
      ),
    );
    startAt(`/${kind}/82`);
    await expectTitle(title);
  },
);
