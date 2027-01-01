import { afterEach, beforeEach, expect, it } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import type {
  UserMovieDataPatchSchema,
  UserMovieDataSchema,
  UserMovieDataSaveResponse,
} from "@/services/userMovieDataService";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { holdToastClock } from "@tests/helpers/toastClock";
import { server } from "@tests/mocks/server";

type Press =
  | {
      field:
        "user_liked" | "user_watched" | "user_on_watchlist" | "user_favorite";
      value: boolean;
    }
  | { field: "user_rating"; value: number | null };

const filmState = () => screen.getByRole("status", { name: "Film state" });
const watched = { user_watched: true };
const nextUp = { user_on_watchlist: true, user_next_up: true };
const liked = { ...watched, user_liked: true };
const favorite = { ...liked, user_favorite: true };
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function Probe({ record, mark }: { record: UserMovieDataSchema; mark: Press }) {
  const { state, press } = useUserMovieState(1, record, "Dune: Part Two");
  return (
    <>
      <output aria-label="Film state">{JSON.stringify(state)}</output>
      <button onClick={() => press(mark.field, mark.value)}>Press</button>
      <Toaster />
    </>
  );
}

beforeEach(() => {
  clearBrowserAuth();
  document.cookie = "csrftoken=movie-press-test; path=/";
});
afterEach(() => act(() => toaster.remove()));

function answerSaves(...responses: (UserMovieDataSaveResponse | "refused")[]) {
  const received: unknown[] = [];
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, async ({ request }) => {
      const response = responses[received.length];
      received.push(await request.json());
      if (response === "refused" || response === undefined)
        return HttpResponse.json({ detail: "Save refused" }, { status: 400 });
      return HttpResponse.json(response);
    }),
  );
  return received;
}

async function press(record: UserMovieDataSchema, mark: Press) {
  const user = userEvent.setup();
  render(<Probe record={record} mark={mark} />);
  await user.click(screen.getByRole("button", { name: "Press" }));
  return user;
}

type RestoreCase = {
  name: string;
  before: Partial<UserMovieDataSchema>;
  restored: Partial<UserMovieDataSchema>;
  mark: Press;
  title: string;
  description: string;
  fullLists?: UserMovieDataSaveResponse["full_lists"];
  discard: UserMovieDataPatchSchema;
  accepted: Partial<UserMovieDataSchema>;
};

it.each<RestoreCase>([
  {
    name: "unliking reverses a like, and Don't restore keeps it watched and off both lists",
    before: liked,
    restored: nextUp,
    mark: { field: "user_liked", value: false },
    title: "Like removed.",
    description: "Not watched, back in Next Up.",
    discard: { ...watched, user_next_up: false },
    accepted: watched,
  },
  {
    name: "clearing a first rating returns the film to Next Up and names the watchlist only through it",
    before: { ...watched, user_rating: 8 },
    restored: nextUp,
    mark: { field: "user_rating", value: null },
    title: "Rating cleared.",
    description: "Not watched, back in Next Up.",
    discard: { ...watched, user_next_up: false },
    accepted: watched,
  },
  {
    name: "clearing a first rating restores Watched and the watchlist and names the full Next Up",
    before: { ...watched, user_rating: 8 },
    restored: { user_on_watchlist: true },
    mark: { field: "user_rating", value: null },
    title: "Rating cleared.",
    description: "Not watched, back on your watchlist. Next Up is full.",
    fullLists: ["next_up"],
    discard: watched,
    accepted: watched,
  },
  {
    name: "removing a favorite reverses its like and watched changes and restores both lists",
    before: favorite,
    restored: nextUp,
    mark: { field: "user_favorite", value: false },
    title: "Removed from Favorites.",
    description: "Not watched, back in Next Up, like removed.",
    discard: { ...liked, user_next_up: false },
    accepted: liked,
  },
  {
    name: "reversing an un-mark of Watched restores Like and Favorites, and Don't restore clears both",
    before: {},
    restored: favorite,
    mark: { field: "user_watched", value: true },
    title: "Watched.",
    description: "Liked again, back in Favorites.",
    discard: { user_liked: false, user_favorite: false },
    accepted: watched,
  },
])("$name", async (testCase) => {
  const before = createMockUserMovieData(testCase.before);
  const restored = createMockUserMovieData(testCase.restored);
  const reversal = {
    ...mockMovieSave(restored, before),
    reversed: true,
    full_lists: testCase.fullLists ?? [],
  };
  const accepted = mockMovieSave(
    createMockUserMovieData(testCase.accepted),
    restored,
  );
  const received = answerSaves(reversal, accepted);
  const user = await press(before, testCase.mark);
  const feedback = await screen.findByRole("status", { name: testCase.title });
  expect(feedback).toHaveAccessibleDescription(testCase.description);
  expect(
    within(feedback).queryByRole("button", { name: /^Undo/ }),
  ).not.toBeInTheDocument();
  await user.click(
    within(feedback).getByRole("button", { name: "Don't restore" }),
  );
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(JSON.stringify(accepted)),
  );
  expect(received).toEqual([
    {
      [testCase.mark.field]: testCase.mark.value,
      press: true,
      time_zone: zone,
    },
    { ...testCase.discard, time_zone: zone },
  ]);
  await waitFor(() =>
    expect(screen.getAllByRole("status")).toEqual([filmState()]),
  );
});

it.each([
  {
    name: "a watchlist-only reversal still toasts without either action",
    before: { user_on_watchlist: true },
    restored: {},
    mark: { field: "user_on_watchlist", value: false },
    title: "Removed from watchlist.",
    description: "",
    fullLists: [],
  },
  {
    name: "a Favorites reversal names the full list when the film could not rejoin",
    before: liked,
    restored: liked,
    mark: { field: "user_favorite", value: true },
    title: "Favorites is full.",
    description: "Not added back.",
    fullLists: ["favorites"],
  },
  {
    name: "a reversal names full Favorites even when only Like changed",
    before: watched,
    restored: liked,
    mark: { field: "user_liked", value: true },
    title: "Liked.",
    description: "Favorites is full.",
    fullLists: ["favorites"],
  },
] as const)("$name", async (testCase) => {
  const before = createMockUserMovieData(testCase.before);
  const reversal = {
    ...mockMovieSave(createMockUserMovieData(testCase.restored), before),
    reversed: true,
    full_lists: [...testCase.fullLists],
  };
  const received = answerSaves(reversal);
  await press(before, testCase.mark);
  const feedback = await screen.findByRole("status", { name: testCase.title });
  expect(feedback).toHaveAccessibleDescription(testCase.description);
  expect(
    within(feedback).queryByRole("button", { name: /^Undo/ }),
  ).not.toBeInTheDocument();
  expect(
    within(feedback).queryByRole("button", { name: "Don't restore" }),
  ).not.toBeInTheDocument();
  expect(received).toEqual([
    {
      [testCase.mark.field]: testCase.mark.value,
      press: true,
      time_zone: zone,
    },
  ]);
});

it("reverses Watched alone silently", async () => {
  const before = createMockUserMovieData(watched);
  const reversal = {
    ...mockMovieSave(createMockUserMovieData(), before),
    reversed: true,
  };
  const received = answerSaves(reversal);
  await press(before, { field: "user_watched", value: false });
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(JSON.stringify(reversal)),
  );
  expect(screen.getAllByRole("status")).toEqual([filmState()]);
  expect(received).toEqual([
    { user_watched: false, press: true, time_zone: zone },
  ]);
});

it("shows a save error if Don't restore fails", async () => {
  const before = createMockUserMovieData(liked);
  const reversal = {
    ...mockMovieSave(createMockUserMovieData(nextUp), before),
    reversed: true,
  };
  answerSaves(reversal, "refused");
  const user = await press(before, { field: "user_liked", value: false });
  const feedback = await screen.findByRole("status", {
    name: "Like removed.",
  });
  await user.click(
    within(feedback).getByRole("button", { name: "Don't restore" }),
  );
  const failed = await screen.findByRole("status", {
    name: "Couldn't save your changes.",
  });
  await waitFor(() => expect(failed).toBeVisible());
  expect(
    within(failed).queryByRole("button", { name: "Try again" }),
  ).not.toBeInTheDocument();
});

it.each([
  {
    name: "eight seconds with Don't restore",
    before: liked,
    restored: nextUp,
    mark: { field: "user_liked", value: false },
    title: "Like removed.",
    duration: 8000,
  },
  {
    name: "four seconds without a button",
    before: { user_on_watchlist: true },
    restored: {},
    mark: { field: "user_on_watchlist", value: false },
    title: "Removed from watchlist.",
    duration: 4000,
  },
] as const)("a second press's notice stays $name", async (testCase) => {
  const clock = holdToastClock();
  const before = createMockUserMovieData(testCase.before);
  answerSaves({
    ...mockMovieSave(createMockUserMovieData(testCase.restored), before),
    reversed: true,
  });
  await press(before, testCase.mark);
  await clock.expectToLast(
    await screen.findByRole("status", { name: testCase.title }),
    testCase.duration,
  );
});
