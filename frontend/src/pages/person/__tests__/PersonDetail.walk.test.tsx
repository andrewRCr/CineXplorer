import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it, vi } from "vitest";
import type { BackStep } from "@/components/navigation/backSteps";
import { apiBaseUrl } from "@/config/baseUrls";
import type { PersonDetail } from "@/types/movie";
import { setupAppTest, signInField, startAt } from "@tests/helpers/app-test";
import { profile, token } from "@tests/helpers/auth";
import { screen, within } from "@tests/helpers/test-renderer";
import { mockViewport } from "@tests/helpers/viewport";
import {
  createMockMovieDetail,
  createMockMovieListItem,
} from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const played = {
  ...createMockMovieListItem({ tmdb_id: 42, title: "High Water" }),
  roles: ["actor"],
  characters: ["Iris"],
  released: true,
} satisfies PersonDetail["films"][number];
const directed = {
  ...createMockMovieListItem({ tmdb_id: 43, title: "Lantern House" }),
  roles: ["director"],
  characters: [],
  released: true,
} satisfies PersonDetail["films"][number];
const step: BackStep = {
  address: "/movie/41?from=browse",
  name: "Low Tide",
  link: { place: "cast", id: person.id },
  top: 120,
};

setupAppTest();

beforeEach(() => {
  mockViewport(1280, 900, false);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);
  server.use(
    http.get(`${apiBaseUrl}/people/${person.id}`, () =>
      HttpResponse.json({ ...person, films: [played, directed] }),
    ),
    http.get(`${apiBaseUrl}/movies/${played.tmdb_id}`, () =>
      HttpResponse.json(
        createMockMovieDetail({ tmdb_id: played.tmdb_id, title: played.title }),
      ),
    ),
  );
});

async function openAsActor(user: ReturnType<typeof userEvent.setup>) {
  startAt(`/person/${person.id}?from=browse`, { steps: [step] });
  await user.click(await screen.findByRole("button", { name: "Actor (1)" }));
  expect(screen.getByRole("link", { name: "Back to Low Tide" })).toBeVisible();
}

async function expectActorChosen() {
  expect(
    await screen.findByRole("button", { name: "Actor (1)", pressed: true }),
  ).toBeVisible();
  const films = within(screen.getByRole("region", { name: "Films" }));
  expect(films.getAllByRole("article")).toEqual([
    films.getByRole("article", { name: played.title }),
  ]);
}

it("returns from a film to the role that was chosen, with the steps before it", async () => {
  const user = userEvent.setup();
  await openAsActor(user);

  await user.click(screen.getByRole("link", { name: played.title }));
  await screen.findByRole("heading", { level: 1, name: played.title });
  await user.click(
    screen.getByRole("link", { name: `Back to ${person.name}` }),
  );

  await expectActorChosen();
  expect(screen.getByRole("link", { name: "Back to Low Tide" })).toBeVisible();
});

it("returns from signing in to the role that was chosen, with no steps", async () => {
  server.use(
    http.post(`${apiBaseUrl}/token/`, () =>
      HttpResponse.json({
        user_id: profile.id,
        access_token: token(),
        username: profile.username,
      }),
    ),
  );
  const user = userEvent.setup();
  await openAsActor(user);

  await user.click(await screen.findByRole("link", { name: "Sign in" }));
  await user.type(await screen.findByRole("textbox", signInField), "viewer");
  await user.type(screen.getByLabelText("Password"), "testpass123");
  await user.click(screen.getByRole("button", { name: "Sign in" }));

  await expectActorChosen();
  expect(screen.getByRole("link", { name: "Back to Results" })).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Back to Low Tide" }),
  ).not.toBeInTheDocument();
});
