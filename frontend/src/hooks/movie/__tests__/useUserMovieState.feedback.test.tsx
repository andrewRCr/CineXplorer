import { afterEach, beforeEach, expect, it } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { beginUserChange, getChangeCount } from "@/lib/session";
import type {
  UserMovieDataPatchSchema,
  UserMovieDataSaveResponse,
  UserMovieDataSchema,
} from "@/services/userMovieDataService";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { holdToastClock } from "@tests/helpers/toastClock";
import { gate } from "@tests/helpers/web-locks";
import { mockMovieSave, createMockUserMovieData } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { saveMutationOptions, useUserMovieState } from "../useUserMovieState";

function Probe({
  shown,
  changes,
}: {
  shown: UserMovieDataSchema;
  changes: UserMovieDataPatchSchema;
}) {
  const { state, save } = useUserMovieState(1, shown, "Dune: Part Two");
  const client = useQueryClient();
  return (
    <>
      <output aria-label="Film state">{JSON.stringify(state)}</output>
      <button onClick={() => save(changes)}>Save</button>
      <button onClick={() => save({ user_liked: true })}>Like</button>
      <button onClick={() => beginUserChange(client)}>Change user</button>
    </>
  );
}

beforeEach(() => {
  clearBrowserAuth();
  document.cookie = "csrftoken=feedback-test; path=/";
  act(() => toaster.remove());
});
afterEach(() => act(() => toaster.remove()));

const saveUrl = `${apiBaseUrl}/user-movie-data/1`;
const filmState = () => screen.getByRole("status", { name: "Film state" });
// a toast is in the document a frame before it shows; wait for both
async function toast(name: string) {
  const status = await screen.findByRole("status", { name });
  await waitFor(() => expect(status).toBeVisible());
  return status;
}
const requestBody = (changes: UserMovieDataPatchSchema) => ({
  ...changes,
  time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

function renderProbe(
  shown: UserMovieDataSchema,
  changes: UserMovieDataPatchSchema,
) {
  const user = userEvent.setup();
  render(
    <>
      <Probe shown={shown} changes={changes} />
      <Toaster />
    </>,
  );
  return user;
}

function answerSaves(...replies: UserMovieDataSaveResponse[]) {
  const requests: unknown[] = [];
  server.use(
    http.patch(saveUrl, async ({ request }) => {
      const reply = replies[requests.length];
      requests.push(await request.json());
      if (!reply)
        return HttpResponse.json(
          { detail: "Unexpected save" },
          { status: 400 },
        );
      return HttpResponse.json(reply);
    }),
  );
  return requests;
}

const onNextUp = { user_on_watchlist: true, user_next_up: true };
const liked = { user_watched: true, user_liked: true };
const favorite = { ...liked, user_favorite: true };

type ListCase = {
  name: string;
  initial: Partial<UserMovieDataSchema>;
  accepted: Partial<UserMovieDataSchema>;
  changes: UserMovieDataPatchSchema;
  undo: UserMovieDataPatchSchema;
  title: string;
  description?: string;
  undoTitle: string;
  undoDescription?: string;
};

it.each<ListCase>([
  {
    name: "adding to Next Up also adds to the watchlist",
    initial: {},
    accepted: onNextUp,
    changes: { user_next_up: true },
    undo: { user_next_up: false, user_on_watchlist: false },
    title: "Added to Next Up.",
    description: "Also on your watchlist.",
    undoTitle: "Moved out of Next Up.",
    undoDescription: "Off your watchlist.",
  },
  {
    name: "adding a watchlist film to Next Up says nothing about the watchlist",
    initial: { user_on_watchlist: true },
    accepted: onNextUp,
    changes: { user_next_up: true },
    undo: { user_next_up: false },
    title: "Added to Next Up.",
    undoTitle: "Moved out of Next Up.",
  },
  {
    name: "moving out of Next Up leaves the film on the watchlist",
    initial: onNextUp,
    accepted: { user_on_watchlist: true },
    changes: { user_next_up: false },
    undo: { user_next_up: true },
    title: "Moved out of Next Up.",
    undoTitle: "Added to Next Up.",
  },
  {
    name: "adding to Favorites likes and marks the film watched, removing it from Next Up",
    initial: onNextUp,
    accepted: favorite,
    changes: { user_favorite: true },
    undo: {
      user_favorite: false,
      user_liked: false,
      user_watched: false,
      ...onNextUp,
    },
    title: "Added to Favorites.",
    description: "Marked watched, off your watchlist, liked.",
    undoTitle: "Added to Next Up.",
    undoDescription: "Favorite removed.",
  },
  {
    name: "removing from Favorites leaves the film liked",
    initial: favorite,
    accepted: liked,
    changes: { user_favorite: false },
    undo: { user_favorite: true },
    title: "Removed from Favorites.",
    undoTitle: "Added to Favorites.",
  },
  {
    name: "marking watched removes the film from the watchlist and Next Up",
    initial: onNextUp,
    accepted: { user_watched: true },
    changes: { user_watched: true },
    undo: { user_watched: false, user_liked: false, ...onNextUp },
    title: "Watched.",
    description: "Off your watchlist.",
    undoTitle: "Added to Next Up.",
  },
  {
    name: "removing from the watchlist also removes the film from Next Up",
    initial: onNextUp,
    accepted: {},
    changes: { user_on_watchlist: false },
    undo: onNextUp,
    title: "Removed from watchlist.",
    undoTitle: "Added to Next Up.",
  },
  {
    name: "unliking removes the film from Favorites",
    initial: favorite,
    accepted: { user_watched: true },
    changes: { user_liked: false },
    undo: { user_liked: true, user_favorite: true },
    title: "Like removed.",
    description: "Favorite removed.",
    undoTitle: "Added to Favorites.",
  },
  {
    name: "a watchlist film added to Favorites names what the add changed in order",
    initial: { user_on_watchlist: true },
    accepted: favorite,
    changes: { user_favorite: true },
    undo: {
      user_favorite: false,
      user_liked: false,
      user_watched: false,
      user_on_watchlist: true,
    },
    title: "Added to Favorites.",
    description: "Marked watched, off your watchlist, liked.",
    undoTitle: "Removed from Favorites.",
    undoDescription: "Back on your watchlist.",
  },
  {
    name: "adding to the watchlist says nothing more",
    initial: {},
    accepted: { user_on_watchlist: true },
    changes: { user_on_watchlist: true },
    undo: { user_on_watchlist: false },
    title: "Added to watchlist.",
    undoTitle: "Removed from watchlist.",
  },
  {
    name: "unmarking watched removes the like and the film from Favorites",
    initial: favorite,
    accepted: {},
    changes: { user_watched: false },
    undo: { ...favorite, user_on_watchlist: false },
    title: "Not watched.",
    description: "Like and favorite removed.",
    undoTitle: "Added to Favorites.",
  },
])("$name", async (testCase) => {
  const initial = createMockUserMovieData(testCase.initial);
  const accepted = createMockUserMovieData(testCase.accepted);
  const requests = answerSaves(
    mockMovieSave(accepted, initial),
    mockMovieSave(initial, accepted),
  );
  const user = renderProbe(initial, testCase.changes);
  await user.click(screen.getByRole("button", { name: "Save" }));
  const saved = await toast(testCase.title);
  expect(saved).toHaveAccessibleDescription(testCase.description ?? "");
  await user.click(
    within(saved).getByRole("button", { name: "Undo, Dune: Part Two" }),
  );
  const restored = await toast(testCase.undoTitle);
  expect(restored).toHaveAccessibleDescription(testCase.undoDescription ?? "");
  expect(
    within(restored).queryByRole("button", { name: /^Undo/ }),
  ).not.toBeInTheDocument();
  expect(requests).toEqual([
    requestBody(testCase.changes),
    requestBody({ ...testCase.undo, undo: true }),
  ]);
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(
      JSON.stringify(mockMovieSave(initial, accepted)),
    ),
  );
});

it.each([
  {
    name: "a notice with Undo stays eight seconds after one change",
    initial: liked,
    accepted: favorite,
    changes: { user_favorite: true },
    title: "Added to Favorites.",
    duration: 8000,
  },
  {
    name: "a notice with Undo stays eight seconds after several changes",
    initial: { user_on_watchlist: true },
    accepted: { user_watched: true },
    changes: { user_watched: true },
    title: "Watched.",
    duration: 8000,
  },
  {
    name: "a notice with nothing to undo stays four seconds",
    initial: {},
    accepted: {},
    changes: { user_on_watchlist: false },
    title: "Removed from watchlist.",
    duration: 4000,
  },
])("$name", async ({ initial, accepted, changes, title, duration }) => {
  const clock = holdToastClock();
  const record = createMockUserMovieData(initial);
  answerSaves(mockMovieSave(createMockUserMovieData(accepted), record));
  const user = renderProbe(record, changes);
  await user.click(screen.getByRole("button", { name: "Save" }));
  await clock.expectToLast(
    await screen.findByRole("status", { name: title }),
    duration,
  );
});

it("an Undo's own notice stays four seconds, however many lists it changed", async () => {
  const clock = holdToastClock();
  const initial = createMockUserMovieData(onNextUp);
  const departed = createMockUserMovieData();
  answerSaves(
    mockMovieSave(departed, initial),
    mockMovieSave(initial, departed),
  );
  const user = renderProbe(initial, { user_on_watchlist: false });
  await user.click(screen.getByRole("button", { name: "Save" }));
  const saved = await screen.findByRole("status", {
    name: "Removed from watchlist.",
  });
  await user.click(
    within(saved).getByRole("button", { name: "Undo, Dune: Part Two" }),
  );
  const restored = await screen.findByRole("status", {
    name: "Added to Next Up.",
  });
  // focus left in the notices holds their time
  await user.click(document.body);
  await clock.expectToLast(restored, 4000);
});

it("only the Watched Undo restores the watchlist when Like is queued behind it", async () => {
  const initial = createMockUserMovieData({ user_on_watchlist: true });
  const watched = createMockUserMovieData({ user_watched: true });
  const likedRecord = { ...watched, user_liked: true };
  const held = gate();
  const requests: unknown[] = [];
  server.use(
    http.patch(saveUrl, async ({ request }) => {
      requests.push(await request.json());
      if (requests.length === 1) {
        await held.wait;
        return HttpResponse.json(mockMovieSave(watched, initial));
      }
      if (requests.length === 2)
        return HttpResponse.json(mockMovieSave(likedRecord, watched));
      return HttpResponse.json(mockMovieSave(initial, likedRecord));
    }),
  );
  const user = renderProbe(initial, { user_watched: true });
  try {
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(requests).toEqual([requestBody({ user_watched: true })]),
    );
    await user.click(screen.getByRole("button", { name: "Like" }));
  } finally {
    held.release();
  }
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(
      JSON.stringify(mockMovieSave(likedRecord, watched)),
    ),
  );
  const watchedToast = await toast("Watched.");
  const watchedUndo = within(watchedToast).getByRole("button", {
    name: "Undo, Dune: Part Two",
  });
  expect(
    screen.getAllByRole("button", { name: "Undo, Dune: Part Two" }),
  ).toEqual([watchedUndo]);
  await user.click(watchedUndo);
  const restored = await toast("Added to watchlist.");
  expect(
    within(restored).queryByRole("button", { name: /^Undo/ }),
  ).not.toBeInTheDocument();
  expect(requests).toEqual([
    requestBody({ user_watched: true }),
    requestBody({ user_liked: true }),
    requestBody({
      user_watched: false,
      user_liked: false,
      user_on_watchlist: true,
      undo: true,
    }),
  ]);
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(
      JSON.stringify(mockMovieSave(initial, likedRecord)),
    ),
  );
});

it.each([
  {
    list: "Next Up",
    key: "next_up",
    flag: "user_next_up",
    member: onNextUp,
    removed: "Moved out of Next Up.",
  },
  {
    list: "Favorites",
    key: "favorites",
    flag: "user_favorite",
    member: favorite,
    removed: "Removed from Favorites.",
  },
] as const)(
  "Undo names a full $list when nothing else changed",
  async ({ list, key, flag, member, removed }) => {
    const initial = createMockUserMovieData(member);
    const departed = { ...initial, [flag]: false };
    const full: UserMovieDataSaveResponse = {
      ...mockMovieSave(departed, departed),
      full_lists: [key],
    };
    const requests = answerSaves(mockMovieSave(departed, initial), full);
    const user = renderProbe(initial, { [flag]: false });
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(
      within(await toast(removed)).getByRole("button", {
        name: "Undo, Dune: Part Two",
      }),
    );
    const restored = await toast(`${list} is full.`);
    expect(restored).toHaveAccessibleDescription("Not added back.");
    expect(
      within(restored).queryByRole("button", { name: /^Undo/ }),
    ).not.toBeInTheDocument();
    expect(requests).toEqual([
      requestBody({ [flag]: false }),
      requestBody({ [flag]: true, undo: true }),
    ]);
    await waitFor(() =>
      expect(filmState()).toHaveTextContent(JSON.stringify(full)),
    );
  },
);

it("Undo restores the watchlist and names the full Next Up list", async () => {
  const initial = createMockUserMovieData(onNextUp);
  const departed = createMockUserMovieData();
  const restored = { ...initial, user_next_up: false };
  const full: UserMovieDataSaveResponse = {
    ...mockMovieSave(restored, departed),
    full_lists: ["next_up"],
  };
  const requests = answerSaves(mockMovieSave(departed, initial), full);
  const user = renderProbe(initial, { user_on_watchlist: false });
  await user.click(screen.getByRole("button", { name: "Save" }));
  await user.click(
    within(await toast("Removed from watchlist.")).getByRole("button", {
      name: "Undo, Dune: Part Two",
    }),
  );
  const result = await toast("Added to watchlist.");
  expect(result).toHaveAccessibleDescription("Next Up is full.");
  expect(
    within(result).queryByRole("button", { name: /^Undo/ }),
  ).not.toBeInTheDocument();
  expect(requests).toEqual([
    requestBody({ user_on_watchlist: false }),
    requestBody({ ...onNextUp, undo: true }),
  ]);
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(JSON.stringify(full)),
  );
});

it("Undo names only Next Up when another tab already restored the watchlist", async () => {
  const initial = createMockUserMovieData(onNextUp);
  const departed = createMockUserMovieData();
  const beforeUndo = { ...departed, user_on_watchlist: true };
  const requests = answerSaves(
    mockMovieSave(departed, initial),
    mockMovieSave(initial, beforeUndo),
  );
  const user = renderProbe(initial, { user_on_watchlist: false });
  await user.click(screen.getByRole("button", { name: "Save" }));
  await user.click(
    within(await toast("Removed from watchlist.")).getByRole("button", {
      name: "Undo, Dune: Part Two",
    }),
  );
  const restored = await toast("Added to Next Up.");
  expect(restored).toHaveAccessibleDescription("");
  expect(
    screen.queryByRole("status", { name: "Added to watchlist." }),
  ).not.toBeInTheDocument();
  expect(requests).toEqual([
    requestBody({ user_on_watchlist: false }),
    requestBody({ ...onNextUp, undo: true }),
  ]);
});

it("adding to a full Next Up puts the film on the watchlist alone, and Undo takes it off", async () => {
  const initial = createMockUserMovieData();
  const added = { ...initial, user_on_watchlist: true };
  const full: UserMovieDataSaveResponse = {
    ...mockMovieSave(added, initial),
    full_lists: ["next_up"],
  };
  const removed = mockMovieSave(initial, added);
  const requests = answerSaves(full, removed);
  const user = renderProbe(initial, { user_next_up: true });
  await user.click(screen.getByRole("button", { name: "Save" }));
  const saved = await toast("Added to watchlist.");
  expect(saved).toHaveAttribute("data-type", "success");
  expect(saved).toHaveAccessibleDescription("Next Up is full.");
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(JSON.stringify(full)),
  );
  await user.click(
    within(saved).getByRole("button", { name: "Undo, Dune: Part Two" }),
  );
  expect(await toast("Removed from watchlist.")).toHaveAccessibleDescription(
    "",
  );
  expect(requests).toEqual([
    requestBody({ user_next_up: true }),
    requestBody({ user_on_watchlist: false, undo: true }),
  ]);
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(JSON.stringify(removed)),
  );
});

it("adding a watchlist film to a full Next Up changes nothing and asks for room", async () => {
  const initial = createMockUserMovieData({ user_on_watchlist: true });
  const full: UserMovieDataSaveResponse = {
    ...mockMovieSave(initial, initial),
    full_lists: ["next_up"],
  };
  const requests = answerSaves(full);
  const user = renderProbe(initial, { user_next_up: true });
  await user.click(screen.getByRole("button", { name: "Save" }));
  const notice = await toast("Next Up is full.");
  expect(notice).toHaveAttribute("data-type", "error");
  expect(notice).toHaveAccessibleDescription("Move a film out to make room.");
  expect(within(notice).queryByRole("button")).not.toBeInTheDocument();
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(JSON.stringify(full)),
  );
  expect(requests).toEqual([requestBody({ user_next_up: true })]);
});

it.each([
  {
    detail: "Favorites is full.",
    title: "Favorites is full.",
    description: "Remove a film to make room.",
  },
  {
    detail: "This film can't be saved.",
    title: "Couldn't save your changes.",
    description: "Try again.",
  },
])(
  'a Favorites add refused with "$detail" leaves the film unchanged and says "$title"',
  async ({ detail, title, description }) => {
    const initial = createMockUserMovieData();
    const changes = { user_favorite: true };
    const held = gate();
    const requests: unknown[] = [];
    server.use(
      http.patch(saveUrl, async ({ request }) => {
        requests.push(await request.json());
        await held.wait;
        return HttpResponse.json({ detail }, { status: 409 });
      }),
    );
    const user = renderProbe(initial, changes);
    try {
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(filmState()).toHaveTextContent(
          JSON.stringify({ ...initial, ...changes }),
        ),
      );
    } finally {
      held.release();
    }
    const notice = await toast(title);
    expect(notice).toHaveAttribute("data-type", "error");
    expect(notice).toHaveAccessibleDescription(description);
    expect(within(notice).queryByRole("button")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(filmState()).toHaveTextContent(JSON.stringify(initial)),
    );
    expect(requests).toEqual([requestBody(changes)]);
  },
);

const cases = [
  {
    name: "marking watched removes the watchlist",
    shown: { user_on_watchlist: true },
    changes: { user_watched: true },
    returned: { user_watched: true },
    title: "Watched.",
    description: "Off your watchlist.",
    undo: {
      user_watched: false,
      user_on_watchlist: true,
      user_liked: false,
      undo: true,
    },
  },
  {
    name: "liking also marks watched and removes the watchlist",
    shown: { user_on_watchlist: true },
    changes: { user_liked: true },
    returned: { user_watched: true, user_liked: true },
    title: "Liked.",
    description: "Marked watched, off your watchlist.",
    undo: {
      user_liked: false,
      user_watched: false,
      user_on_watchlist: true,
      undo: true,
    },
  },
  {
    name: "rating also marks watched and removes the watchlist",
    shown: { user_on_watchlist: true },
    changes: { user_rating: 4 },
    returned: { user_watched: true, user_rating: 4 },
    title: "Rated.",
    description: "Marked watched, off your watchlist.",
    undo: {
      user_rating: null,
      user_watched: false,
      user_on_watchlist: true,
      user_liked: false,
      undo: true,
    },
  },
  {
    name: "clearing a rating restores just that rating",
    shown: { user_watched: true, user_rating: 4 },
    changes: { user_rating: null },
    returned: { user_watched: true },
    title: "Rating cleared.",
    description: undefined,
    undo: { user_rating: 4, undo: true },
  },
  {
    name: "unmarking watched clears a like and preserves watchlist membership",
    shown: { user_watched: true, user_liked: true, user_on_watchlist: true },
    changes: { user_watched: false },
    returned: { user_on_watchlist: true },
    title: "Not watched.",
    description: "Like removed.",
    undo: {
      user_watched: true,
      user_liked: true,
      user_on_watchlist: true,
      undo: true,
    },
  },
] satisfies {
  name: string;
  shown: Partial<UserMovieDataSchema>;
  changes: UserMovieDataPatchSchema;
  returned: Partial<UserMovieDataSchema>;
  title: string;
  description: string | undefined;
  undo: UserMovieDataPatchSchema;
}[];

it.each(cases)("$name", async (testCase) => {
  const initial = createMockUserMovieData(testCase.shown);
  const accepted = createMockUserMovieData(testCase.returned);
  const restored = mockMovieSave(initial, accepted);
  const requests = answerSaves(mockMovieSave(accepted, initial), restored);
  const user = renderProbe(initial, testCase.changes);
  await user.click(screen.getByRole("button", { name: "Save" }));
  const saved = await toast(testCase.title);
  expect(saved).toHaveAccessibleDescription(testCase.description ?? "");
  await user.click(
    within(saved).getByRole("button", { name: "Undo, Dune: Part Two" }),
  );
  await waitFor(() =>
    expect(filmState()).toHaveTextContent(JSON.stringify(restored)),
  );
  expect(requests).toEqual([
    requestBody(testCase.changes),
    requestBody(testCase.undo),
  ]);
  if (accepted.user_on_watchlist !== initial.user_on_watchlist)
    expect(await toast("Added to watchlist.")).toBeVisible();
  else
    expect(
      screen.queryByRole("status", { name: "Added to watchlist." }),
    ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: /^Undo/ }),
    ).not.toBeInTheDocument(),
  );
});

it("an old user's Undo cannot send a request", async () => {
  let requests = 0;
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, () => {
      requests++;
      return HttpResponse.json(
        mockMovieSave(createMockUserMovieData({ user_watched: true }), {
          user_watched: true,
          user_rating: 3,
        }),
      );
    }),
  );
  const user = renderProbe(
    createMockUserMovieData({ user_watched: true, user_rating: 3 }),
    { user_rating: null },
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  const undo = await screen.findByRole("button", {
    name: "Undo, Dune: Part Two",
  });
  await user.click(screen.getByRole("button", { name: "Change user" }));
  await user.click(undo);
  expect(requests).toBe(1);
});

it.each([
  {
    name: "watched",
    shown: {},
    changes: { user_watched: true },
    returned: { user_watched: true },
  },
  {
    name: "like marks watched",
    shown: {},
    changes: { user_liked: true },
    returned: { user_watched: true, user_liked: true },
  },
  {
    name: "rating marks watched",
    shown: {},
    changes: { user_rating: 3 },
    returned: { user_watched: true, user_rating: 3 },
  },
  {
    name: "unlike",
    shown: { user_watched: true, user_liked: true },
    changes: { user_liked: false },
    returned: { user_watched: true },
  },
  {
    name: "unwatch without a like",
    shown: { user_watched: true },
    changes: { user_watched: false },
    returned: {},
  },
])("$name stays silent", async ({ shown, changes, returned }) => {
  const accepted = createMockUserMovieData(returned);
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
      HttpResponse.json(mockMovieSave(accepted, shown)),
    ),
  );
  const user = renderProbe(createMockUserMovieData(shown), changes);
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Film state" }),
    ).toHaveTextContent(JSON.stringify(mockMovieSave(accepted, shown))),
  );
  expect(
    screen.queryByRole("button", { name: /^Undo/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(
      /^(Watched|Not watched|Liked|Like removed|Rated|Marked)/,
    ),
  ).not.toBeInTheDocument();
});

it.each([true, false])(
  "watchlist feedback has no description and only a changed field offers Undo: %s",
  async (changed) => {
    const accepted = createMockUserMovieData({ user_watched: true });
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
        HttpResponse.json(
          mockMovieSave(accepted, { ...accepted, user_on_watchlist: changed }),
        ),
      ),
    );
    const user = renderProbe(
      { ...accepted, user_on_watchlist: changed },
      { user_on_watchlist: false },
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.getByText("Removed from watchlist.")).toBeVisible(),
    );
    expect(
      screen.queryByText(/^(Also |Off |Marked |Like (and|removed))/),
    ).not.toBeInTheDocument();
    if (changed)
      expect(
        screen.getByRole("button", { name: "Undo, Dune: Part Two" }),
      ).toBeVisible();
    else
      expect(
        screen.queryByRole("button", { name: /^Undo/ }),
      ).not.toBeInTheDocument();
  },
);

function SilentProbe() {
  const save = useMutation(saveMutationOptions(1));
  return (
    <>
      <button
        onClick={() =>
          save.mutate({
            kind: "save",
            changes: { user_on_watchlist: true },
            silent: true,
            change: getChangeCount(),
          })
        }
      >
        Silent save
      </button>
      <output aria-label="Save status">{save.status}</output>
    </>
  );
}

it.each([true, false])(
  "a silent save suppresses success feedback but keeps errors; succeeds: %s",
  async (success) => {
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
        HttpResponse.json(
          success
            ? mockMovieSave(
                createMockUserMovieData({ user_on_watchlist: true }),
              )
            : { detail: "Try again" },
          { status: success ? 200 : 429 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(
      <>
        <SilentProbe />
        <Toaster />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Silent save" }));
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Save status" }),
      ).toHaveTextContent(success ? "success" : "error"),
    );
    expect(screen.queryByText("Added to watchlist.")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Undo/ }),
    ).not.toBeInTheDocument();
    if (!success)
      await waitFor(() =>
        expect(
          screen.getByText("Couldn't update your watchlist."),
        ).toBeVisible(),
      );
  },
);

it("a refused watched unmark explains the conflict and keeps the film watched", async () => {
  const initial = createMockUserMovieData({ user_watched: true });
  const reason = "Clear the rating and delete this film's entries first.";
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/1`, () =>
      HttpResponse.json({ detail: reason }, { status: 409 }),
    ),
  );
  const user = renderProbe(initial, { user_watched: false });
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.getByText("Couldn't change Watched.")).toBeVisible(),
  );
  expect(screen.getByText(reason)).toBeVisible();
  expect(screen.getByRole("status", { name: "Film state" })).toHaveTextContent(
    JSON.stringify(initial),
  );
});

it("a notice's Undo names its film and still reads Undo", async () => {
  const initial = createMockUserMovieData();
  const added = createMockUserMovieData({ user_on_watchlist: true });
  answerSaves(mockMovieSave(added, initial));
  const user = renderProbe(initial, { user_on_watchlist: true });
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(
    within(await toast("Added to watchlist.")).getByRole("button", {
      name: "Undo, Dune: Part Two",
    }),
  ).toHaveTextContent(/^Undo$/);
});

it("a notice's other buttons are called what they read", async () => {
  const initial = createMockUserMovieData();
  const favored = createMockUserMovieData(favorite);
  const requests: unknown[] = [];
  server.use(
    http.patch(saveUrl, async ({ request }) => {
      requests.push(await request.json());
      if (requests.length === 1)
        return HttpResponse.json({
          ...mockMovieSave(initial, favored),
          reversed: true,
        });
      return requests.length === 2
        ? HttpResponse.json(
            mockMovieSave(createMockUserMovieData(liked), favored),
          )
        : HttpResponse.json({ detail: "Not saved" }, { status: 429 });
    }),
  );
  const user = renderProbe(favored, { user_favorite: false });
  await user.click(screen.getByRole("button", { name: "Save" }));
  const reversed = await toast("Removed from Favorites.");
  expect(within(reversed).getByRole("button")).toHaveAccessibleName(
    "Don't restore",
  );
  act(() => toaster.remove());

  await user.click(screen.getByRole("button", { name: "Save" }));
  await user.click(
    within(await toast("Removed from Favorites.")).getByRole("button", {
      name: "Undo, Dune: Part Two",
    }),
  );
  expect(
    within(await toast("Couldn't save your changes.")).getByRole("button", {
      name: "Try again",
    }),
  ).toHaveTextContent(/^Try again$/);
});
