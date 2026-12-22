import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LuX } from "react-icons/lu";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { useQueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@tests/helpers/test-renderer";
import {
  authHandlers,
  clearBrowserAuth,
  token,
  profile,
} from "@tests/helpers/auth";
import {
  mockMovieSave,
  createMockMovieDetail,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { mockViewport } from "@tests/helpers/viewport";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { isRecord } from "@/utilities/typeGuards";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { beginUserChange } from "@/lib/session";
import { FilmPanel } from "../FilmPanel";

let record = createMockUserMovieData({
  tmdb_id: 550,
  user_rating: 7,
  user_watched: true,
});
let requests: unknown[] = [];
function Session() {
  const auth = useAuthContext();
  return (
    <>
      <output aria-label="Session">{auth?.status}</output>
      <output aria-label="Visitor">{auth?.user?.username}</output>
    </>
  );
}
function ChangeUser() {
  const client = useQueryClient();
  return (
    <button onPointerDown={() => beginUserChange(client)}>Change user</button>
  );
}
function Harness({ children }: { children: ReactNode }) {
  return (
    <AuthContextProvider>
      <Session />
      {children}
      <button>After rating</button>
      <ChangeUser />
      <Toaster />
    </AuthContextProvider>
  );
}
async function show(rating: number | null = 7) {
  record = { ...record, user_rating: rating, user_watched: rating !== null };
  const view = render(
    <Harness>
      <FilmPanel
        movie={createMockMovieDetail({ tmdb_id: 550, user_movie_data: record })}
      />
    </Harness>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Visitor")).toHaveTextContent(
      profile.username,
    ),
  );
  return view;
}
const group = () => screen.getByRole("radiogroup", { name: "Your rating" });
const checkedStar = () => within(group()).getByRole("radio", { checked: true });

function starWithBounds(name: string) {
  const star = within(group()).getByRole("radio", { name });
  vi.spyOn(star, "getBoundingClientRect").mockReturnValue(
    new DOMRect(80, 80, 32, 32),
  );
  return star;
}

function pressStar(name: string, half = false) {
  const star = starWithBounds(name);
  fireEvent.click(star, { detail: 1, clientX: half ? 88 : 104 });
  return star;
}

async function moveTouchOverAnotherHalf() {
  const star = starWithBounds("2 stars");
  await act(async () => {
    star.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        pointerType: "touch",
        clientX: 88,
      }),
    );
  });
}
async function openControls(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole("button", { name: /^(Your film:|Mark, rate or log$)/ }),
  );
  return screen.findByRole("dialog", { name: "Your film" });
}
function timedUser() {
  // Testing Library detects fake clocks through the Jest timer API
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync });
}
async function arrows(user: ReturnType<typeof userEvent.setup>, keys: string) {
  const selected = within(group()).getByRole("radio", { checked: true });
  act(() => selected.focus());
  expect(selected).toHaveFocus();
  if (vi.isFakeTimers()) await advance(0);
  await user.keyboard(keys);
}
async function advance(ms: number) {
  await act(async () => vi.advanceTimersByTimeAsync(ms));
}
async function saved(value: number | null) {
  await waitFor(() =>
    expect(requests).toEqual([
      {
        user_rating: value,
        press: true,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    ]),
  );
}
beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
  mockViewport(1280, 900, false);
  record = createMockUserMovieData({
    tmdb_id: 550,
    user_rating: 7,
    user_watched: true,
  });
  requests = [];
  act(() => toaster.remove());
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/:id`, async ({ request }) => {
      const body: unknown = await request.json();
      requests.push(body);
      if (
        !isRecord(body) ||
        !(body.user_rating === null || typeof body.user_rating === "number")
      )
        return HttpResponse.json({ detail: "Invalid rating" }, { status: 422 });
      const previous = record;
      record = {
        ...record,
        user_rating: body.user_rating,
        user_watched: record.user_watched || body.user_rating !== null,
      };
      return HttpResponse.json(mockMovieSave(record, previous));
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  act(() => toaster.remove());
});

it("saves a pointer selection once at once, with two points per star", async () => {
  await show(null);
  expect(
    screen.queryByRole("button", { name: "Clear rating" }),
  ).not.toBeInTheDocument();
  await userEvent
    .setup()
    .click(within(group()).getByRole("radio", { name: "4 stars" }));
  await waitFor(() =>
    expect(requests).toEqual([
      {
        user_rating: 8,
        press: true,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    ]),
  );
  expect(
    within(group()).getByRole("radio", { checked: true }),
  ).toHaveAccessibleName("4 stars");
  expect(screen.getByRole("button", { name: "Clear rating" })).toBeVisible();
});

const reversals = [
  {
    name: "clearing a first rating reverses its mark",
    initial: null,
    clear: true,
    reversed: true,
  },
  {
    name: "clearing a replacement rating is a new mark",
    initial: 6,
    clear: true,
    reversed: false,
  },
  {
    name: "choosing the previous rating reverses a replacement",
    initial: 6,
    clear: false,
    reversed: true,
  },
];
it.each(
  [false, true].flatMap((touch) =>
    reversals.map((test) => ({ ...test, touch })),
  ),
)("$name (touch: $touch)", async ({ initial, clear, reversed, touch }) => {
  mockViewport(1280, 900, touch);
  await show(initial);
  const previous = record;
  const marked = { ...previous, user_rating: 8, user_watched: true };
  const nextRating = clear ? null : initial;
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
      const body: unknown = await request.json();
      const first = requests[0];
      requests.push(body);
      if (!isRecord(body) || body.user_rating !== (first ? nextRating : 8))
        return HttpResponse.json(
          { detail: "Unexpected rating" },
          { status: 422 },
        );
      if (requests.length === 1)
        return HttpResponse.json(mockMovieSave(marked, previous));
      const restores =
        isRecord(first) &&
        first.press === true &&
        first.user_rating === marked.user_rating &&
        isRecord(body) &&
        body.press === true &&
        body.user_rating === previous.user_rating;
      const accepted = restores
        ? previous
        : { ...marked, user_rating: nextRating };
      return HttpResponse.json({
        ...mockMovieSave(accepted, marked),
        reversed: restores,
      });
    }),
  );
  pressStar("4 stars");
  // the confirmed state includes the server-derived Watched flag for a first rating
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Watched" })).toHaveAttribute(
      "aria-pressed",
      "true",
    ),
  );
  if (clear && !touch)
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Clear rating" }));
  else pressStar(clear ? "4 stars" : "3 stars");
  const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  await waitFor(() =>
    expect(requests).toEqual([
      { user_rating: 8, press: true, time_zone },
      { user_rating: nextRating, press: true, time_zone },
    ]),
  );
  if (clear) {
    const feedback = await screen.findByRole("status", {
      name: "Rating cleared",
    });
    if (reversed) {
      expect(feedback).toHaveAccessibleDescription(
        "Also restored: not watched.",
      );
      expect(
        within(feedback).getByRole("button", { name: "Don't restore" }),
      ).toBeInTheDocument();
    } else {
      expect(
        within(feedback).getByRole("button", { name: "Undo" }),
      ).toBeInTheDocument();
    }
  } else {
    expect(
      await within(group()).findByRole("radio", {
        name: "3 stars",
        checked: true,
      }),
    ).toBeVisible();
  }
});

it("saves arrow changes once after 500ms still", async () => {
  await show();
  const user = timedUser();
  await arrows(user, "{ArrowRight}{ArrowRight}");
  expect(
    within(group()).getByRole("radio", { checked: true }),
  ).toHaveAccessibleName("4.5 stars");
  await advance(499);
  expect(requests).toEqual([]);
  await advance(1);
  await saved(9);
});

it("flushes once on leaving the stars, without flushing between radio items", async () => {
  await show();
  const user = timedUser();
  await arrows(user, "{ArrowRight}{ArrowRight}");
  await advance(30);
  expect(requests).toEqual([]);
  await user.click(screen.getByRole("button", { name: "After rating" }));
  await advance(600);
  await saved(9);
});

it.each(["zero", "Clear"])(
  "%s clears the rating and offers its feedback",
  async (how) => {
    await show();
    const user = timedUser();
    if (how === "zero") {
      await arrows(user, "{ArrowLeft>7/}");
      await advance(500);
    } else
      await user.click(screen.getByRole("button", { name: "Clear rating" }));
    await saved(null);
    // the answer and the toast arrive on the real clock once the save is sent
    vi.useRealTimers();
    await waitFor(() =>
      expect(screen.getByText("Rating cleared")).toBeVisible(),
    );
    expect(
      screen.queryByRole("button", { name: "Clear rating" }),
    ).not.toBeInTheDocument();
  },
);

it.each(["4 stars", "5 stars"])(
  "pointer activation of %s consumes the keyboard preview once",
  async (name) => {
    await show();
    const user = timedUser();
    await arrows(user, "{ArrowRight}");
    expect(requests).toEqual([]);
    await user.click(within(group()).getByRole("radio", { name }));
    await advance(600);
    await saved(name === "4 stars" ? 8 : 10);
  },
);

it("Clear replaces a pending keyboard value with only a null save", async () => {
  await show();
  const user = timedUser();
  await arrows(user, "{ArrowRight}");
  await user.click(screen.getByRole("button", { name: "Clear rating" }));
  await advance(600);
  await saved(null);
});

it("hands focus to the first star when Clear goes from the keyboard, saving only the clear", async () => {
  await show();
  const user = userEvent.setup();
  const clear = screen.getByRole("button", { name: "Clear rating" });
  act(() => clear.focus());

  await user.keyboard("{Enter}");
  await saved(null);
  await waitFor(() => expect(clear).not.toBeInTheDocument());
  expect(within(group()).getByRole("radio", { name: "1 star" })).toHaveFocus();
  // a save the handoff started would follow within the keyboard's 500ms
  await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
  await saved(null);
});

it.each([null, 7])(
  "phones show the stars in the film controls with a rating of %s",
  async (rating) => {
    mockViewport(390, 900, true);
    await show(rating);
    const user = userEvent.setup();
    const dialog = await openControls(user);
    expect
      .soft(screen.queryByRole("button", { name: "Rate" }))
      .not.toBeInTheDocument();
    const stars = within(group());
    expect(group()).toBeVisible();
    if (rating === null)
      expect(stars.queryByRole("radio", { checked: true })).toBeNull();
    else
      expect(
        stars.getByRole("radio", { name: "3.5 stars", checked: true }),
      ).toBeVisible();
    await user.click(stars.getByRole("radio", { name: "5 stars" }));
    await saved(10);
    expect(screen.getAllByRole("dialog")).toEqual([dialog]);
  },
);

it.each([390, 1280])(
  "keeps rating text out of the page at %ipx",
  async (width) => {
    mockViewport(width, 900);
    await show(null);
    if (width === 390) await openControls(userEvent.setup());
    expect(screen.queryByText("Your rating")).not.toBeInTheDocument();
    expect(screen.queryByText("Not rated")).not.toBeInTheDocument();
  },
);

it.each(["anonymous", "resolving"])(
  "rating stays empty and inert while %s",
  async (status) => {
    clearBrowserAuth();
    const held = gate();
    if (status === "resolving")
      server.use(
        http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
          await held.wait;
          return HttpResponse.json({ status: 401 }, { status: 401 });
        }),
      );
    const view = render(
      <Harness>
        <FilmPanel
          movie={createMockMovieDetail({
            tmdb_id: 550,
            user_movie_data: record,
          })}
        />
      </Harness>,
    );
    try {
      await waitFor(() =>
        expect(screen.getByLabelText("Session")).toHaveTextContent(status),
      );
      expect(
        within(group()).queryByRole("radio", { checked: true }),
      ).not.toBeInTheDocument();
      const star = within(group()).getByRole("radio", { name: "4 stars" });
      expect(star).toHaveAttribute("aria-disabled", "true");
      const panel = within(screen.getByRole("region", { name: "Your film" }));
      expect(panel.queryByRole("status")).not.toBeInTheDocument();
      const user = userEvent.setup();
      await user.click(star);
      if (status === "anonymous")
        expect(panel.getByRole("status")).toHaveTextContent(
          "Sign in to mark films watched, rate and log them, and keep a watchlist.",
        );
      else expect(panel.queryByRole("status")).not.toBeInTheDocument();
      act(() => star.focus());
      await user.keyboard("{ArrowRight}");
      expect(
        within(group()).queryByRole("radio", { checked: true }),
      ).not.toBeInTheDocument();
      expect(requests).toEqual([]);
      expect(getComputedStyle(group()).opacity).toBe("0.5");
    } finally {
      held.release();
      view.unmount();
    }
  },
);

it.each(["unmount", "film", "user"])(
  "discards an unsaved keyboard preview on %s change",
  async (change) => {
    const view = await show();
    const user = timedUser();
    await arrows(user, "{ArrowRight}");
    if (change === "unmount") view.unmount();
    else if (change === "film")
      view.rerender(
        <Harness>
          <FilmPanel
            movie={createMockMovieDetail({
              tmdb_id: 551,
              user_movie_data: null,
            })}
          />
        </Harness>,
      );
    else await user.click(screen.getByRole("button", { name: "Change user" }));
    await advance(600);
    expect(requests).toEqual([]);
  },
);

it("a refused rating restores the confirmed stars and shows the save error", async () => {
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json({ detail: "Unavailable" }, { status: 400 });
    }),
  );
  await show();
  await userEvent
    .setup()
    .click(within(group()).getByRole("radio", { name: "5 stars" }));
  await waitFor(() =>
    expect(screen.getByText("Failed to save changes")).toBeVisible(),
  );
  expect(
    within(group()).getByRole("radio", { checked: true }),
  ).toHaveAccessibleName("3.5 stars");
  expect(requests).toEqual([
    {
      user_rating: 10,
      press: true,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  ]);
});

it.each([390, 1280])("clears the rating with an × at %ipx", async (width) => {
  mockViewport(width, 900, false);
  await show();
  const user = userEvent.setup();
  if (width === 390) await openControls(user);
  const clear = screen.getByRole("button", { name: "Clear rating" });
  expect(clear).toContainHTML(renderToStaticMarkup(<LuX />));
  await user.click(clear);
  await saved(null);
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Clear rating" }),
    ).not.toBeInTheDocument(),
  );
  expect(within(group()).queryByRole("radio", { checked: true })).toBeNull();
});

it.each([
  [390, 7, "3.5 stars"],
  [390, 8, "4 stars"],
  [1280, 7, "3.5 stars"],
  [1280, 8, "4 stars"],
] as const)(
  "at %ipx a touch press on a rated %i clears it without a button",
  async (width, rating, name) => {
    mockViewport(width, 900, true);
    await show(rating);
    if (width === 390) await openControls(userEvent.setup());
    expect
      .soft(screen.queryByRole("button", { name: "Clear rating" }))
      .not.toBeInTheDocument();
    pressStar(name, rating === 7);
    await saved(null);
    expect(within(group()).queryByRole("radio", { checked: true })).toBeNull();
  },
);

it.each([
  [8, null, false],
  [8, null, true],
  [7, 8, false],
  [7, 8, true],
] as const)(
  "a positionless touch activation changes %i to %s (after touch move: %s)",
  async (rating, next, moved) => {
    mockViewport(1280, 900, true);
    await show(rating);
    const star = checkedStar();
    if (moved) {
      act(() => star.focus());
      await moveTouchOverAnotherHalf();
    }
    fireEvent.click(star, { detail: 0 });
    await saved(next);
    if (next === null)
      expect(
        within(group()).queryByRole("radio", { checked: true }),
      ).toBeNull();
    else {
      expect(checkedStar()).toHaveAccessibleName("4 stars");
      fireEvent.click(checkedStar(), { detail: 0 });
      await waitFor(() => expect(record.user_rating).toBeNull());
      expect(requests).toHaveLength(2);
    }
  },
);

it("shows the saved half, whole and cleared rating through a touch move", async () => {
  mockViewport(1280, 900, true);
  await show(null);
  const star = pressStar("4 stars", true);
  expect(star).toHaveFocus();
  const stars = within(group()).getAllByRole("radio");
  const expectFill = (count: number, half: boolean) => {
    stars.forEach((item, index) => {
      if (index < count) expect(item).toHaveAttribute("data-highlighted");
      else expect(item).not.toHaveAttribute("data-highlighted");
      if (half && index === count - 1)
        expect(item).toHaveAttribute("data-half");
      else expect(item).not.toHaveAttribute("data-half");
    });
  };
  await saved(7);
  expectFill(4, true);
  await moveTouchOverAnotherHalf();
  expectFill(4, true);
  fireEvent.click(star, { detail: 0 });
  await waitFor(() => expect(record.user_rating).toBe(8));
  expect(checkedStar()).toHaveAccessibleName("4 stars");
  expectFill(4, false);
  fireEvent.click(star, { detail: 0 });
  await waitFor(() => expect(record.user_rating).toBeNull());
  expectFill(0, false);
  expect(requests).toHaveLength(3);
});
