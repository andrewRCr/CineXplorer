import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  RiBookmarkFill,
  RiBookmarkLine,
  RiEyeFill,
  RiEyeLine,
  RiHeart3Fill,
  RiHeart3Line,
} from "react-icons/ri";
import { LuEllipsis, LuPenLine, LuPlus, LuX } from "react-icons/lu";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { render, screen, within, waitFor } from "@tests/helpers/test-renderer";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import {
  mockMovieSave,
  createMockMovieListItem,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import type { UserMovieDataSchema } from "@/services/userMovieDataService";
import { setAuthTokens } from "@/utilities/tokenUtils";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import MovieCard from "../MovieCard";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { GridSkeletonLoader } from "@/components/movie/collection/shared/GridSkeletonLoader";
import { gate } from "@tests/helpers/web-locks";
import { expectResolvedColor, styleSystem } from "@tests/helpers/theme-styles";

function AuthStatus() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}
function Harness({ children }: { children: ReactNode }) {
  return (
    <AuthContextProvider>
      <EntryDialogHost>
        <AuthStatus />
        {children}
      </EntryDialogHost>
    </AuthContextProvider>
  );
}
function hoverDevice(hover = true) {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(hover: hover)" && hover,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}
beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
  hoverDevice();
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/550/entries`, () =>
      HttpResponse.json({
        record: createMockUserMovieData({ tmdb_id: 550 }),
        entries: [],
      }),
    ),
  );
});

it("puts four named controls in one solid row outside the poster link", async () => {
  render(
    <Harness>
      <MovieCard
        movie={createMockMovieListItem({
          tmdb_id: 550,
          user_movie_data: createMockUserMovieData({
            tmdb_id: 550,
            user_on_watchlist: true,
          }),
        })}
        listControl={{ kind: "join-next-up" }}
      />
    </Harness>,
  );
  const group = await screen.findByRole("group", {
    name: "Your actions for Test Movie",
  });
  const controls = within(group).getAllByRole("button");
  expect(controls.map((button) => button.getAttribute("aria-label"))).toEqual([
    "Watched",
    "Like",
    "Watchlist",
    "Review or log",
  ]);
  const log = within(group).getByRole("button", { name: "Review or log" });
  expect(log).toContainHTML(renderToStaticMarkup(<LuPenLine />));
  const style = getComputedStyle(group);
  expect(style).toMatchObject({
    display: "flex",
    flexDirection: "row",
    position: "absolute",
  });
  expect(style.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  const card = screen.getByRole("article", { name: "Test Movie" });
  const poster = within(card).getByRole("link", {
    name: "Test Movie",
  });
  expect(
    poster.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(poster).not.toContainElement(group);
});

it.each([
  ["Watched", "user_watched", RiEyeLine, RiEyeFill],
  ["Like", "user_liked", RiHeart3Line, RiHeart3Fill],
  ["Watchlist", "user_on_watchlist", RiBookmarkLine, RiBookmarkFill],
] as const)(
  "%s uses outlined and filled icons when toggled",
  async (name, field, Outline, Filled) => {
    const requests: unknown[] = [];
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        const changes = await request.json();
        requests.push(changes);
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({
              tmdb_id: 550,
              [field]: true,
              user_watched: field !== "user_on_watchlist",
            }),
          ),
        );
      }),
    );
    render(
      <Harness>
        <MovieCard
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: null,
          })}
        />
      </Harness>,
    );
    const button = await screen.findByRole("button", { name, pressed: false });
    expect.soft(button).toContainHTML(renderToStaticMarkup(<Outline />));
    await userEvent.setup().click(button);
    await waitFor(() =>
      expect(requests).toEqual([
        {
          [field]: true,
          press: true,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      ]),
    );
    expect(screen.getByRole("button", { name, pressed: true })).toContainHTML(
      renderToStaticMarkup(<Filled />),
    );
  },
);

it("opens a fixed film with the date on from a card", async () => {
  render(
    <Harness>
      <MovieCard movie={createMockMovieListItem({ tmdb_id: 550 })} />
    </Harness>,
  );
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: "Review or log" }));
  const dialog = await screen.findByRole("dialog", { name: "Review or log" });
  expect(within(dialog).getByText("Test Movie")).toBeVisible();
  expect(
    within(dialog).queryByRole("button", { name: "Change" }),
  ).not.toBeInTheDocument();
  expect(
    within(dialog).getByRole("switch", { name: "Watched on" }),
  ).toBeChecked();
});

it.each([{ user_rating: 7 }, { has_entries: true }])(
  "keeps Watched focusable and explains the lock for %j",
  async (lock) => {
    let writes = 0;
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, () => {
        writes++;
        return HttpResponse.json(
          mockMovieSave(createMockUserMovieData({ tmdb_id: 550 })),
        );
      }),
    );
    render(
      <Harness>
        <MovieCard
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: createMockUserMovieData({
              tmdb_id: 550,
              user_watched: true,
              ...lock,
            }),
          })}
        />
      </Harness>,
    );
    const watched = await screen.findByRole("button", {
      name: "Watched",
    });
    expect(watched).toHaveAttribute("aria-disabled", "true");
    expect(watched).toBeEnabled();
    expect(watched).toContainHTML(renderToStaticMarkup(<RiEyeFill />));
    expect(watched).toHaveAccessibleDescription(
      "Rated or logged films stay watched.",
    );
    expect(getComputedStyle(watched).opacity).toBe("1");
    const user = userEvent.setup();
    // its name shows once the pointer moves on it
    await user.hover(watched);
    await user.pointer({ target: watched, coords: { x: 1, y: 1 } });
    expect(
      await screen.findByRole("tooltip", {
        name: "Rated or logged films stay watched.",
      }),
    ).toBeVisible();
    await user.click(watched);
    expect(writes).toBe(0);
  },
);

const favorites = { kind: "leave", list: "favorites" } as const;
const favorite = { user_favorite: true, user_liked: true, user_watched: true };

it.each([
  {
    card: "a pool card",
    control: { kind: "join-next-up" },
    marks: { user_on_watchlist: true },
    name: "Add Test Movie to Next Up",
    tip: "Add to Next Up",
    Icon: LuPlus,
  },
  {
    card: "a Next Up card",
    control: { kind: "leave", list: "next_up" },
    marks: { user_on_watchlist: true, user_next_up: true },
    name: "Move Test Movie out of Next Up",
    tip: "Move out of Next Up",
    Icon: LuX,
  },
  {
    card: "a Favorites card",
    control: favorites,
    marks: favorite,
    name: "Remove Test Movie from Favorites",
    tip: "Remove from Favorites",
    Icon: LuX,
  },
  {
    card: "a card of a film in no list",
    control: undefined,
    marks: {},
    name: "Add Test Movie to Next Up",
    tip: "Add to Next Up",
    Icon: LuPlus,
  },
  {
    card: "a card of a film in Next Up",
    control: undefined,
    marks: { user_on_watchlist: true, user_next_up: true },
    name: "Move Test Movie out of Next Up",
    tip: "Move out of Next Up",
    Icon: LuX,
  },
] as const)(
  "shows $name in the corner of $card with the bar",
  async ({ control, marks, name, tip, Icon }) => {
    render(
      <Harness>
        <MovieCard
          movie={createMockMovieListItem({
            user_movie_data: createMockUserMovieData(marks),
          })}
          listControl={control}
        />
      </Harness>,
    );
    const card = screen.getByRole("article", { name: "Test Movie" });
    const bar = await within(card).findByRole("group", {
      name: "Your actions for Test Movie",
    });
    const button = within(card).getByRole("button", { name });
    expect(button).toContainHTML(renderToStaticMarkup(<Icon />));
    expect(bar).not.toContainElement(button);
    expect(
      within(card).getAllByRole("button", { name: /Next Up|Favorites/ }),
    ).toEqual([button]);
    const style = getComputedStyle(button);
    expect(style).toMatchObject({
      position: "absolute",
      top: "6px",
      right: "6px",
      width: "28px",
      height: "28px",
      opacity: "0",
    });
    expect(style.backgroundColor).toBe(getComputedStyle(bar).backgroundColor);
    expect(getComputedStyle(bar).opacity).toBe("0");

    const user = userEvent.setup();
    // jsdom does not match :hover, so exercise chakra's equivalent group state
    card.setAttribute("data-hover", "");
    expect(getComputedStyle(button).opacity).toBe("1");
    expect(getComputedStyle(bar).opacity).toBe("1");
    card.removeAttribute("data-hover");
    expect(getComputedStyle(button).opacity).toBe("0");
    await user.tab();
    await user.tab();
    expect(button).toHaveFocus();
    expect(getComputedStyle(button).opacity).toBe("1");
    expect(getComputedStyle(bar).opacity).toBe("1");
    expect(await screen.findByRole("tooltip", { name: tip })).toBeVisible();
    expect(button).toHaveAccessibleDescription(tip);
  },
);

it.each([
  {
    answer: "is saved",
    reply: (joined: UserMovieDataSchema) =>
      HttpResponse.json(mockMovieSave(joined)),
    settled: "Move Test Movie out of Next Up",
    tip: "Move out of Next Up",
    onWatchlist: true,
  },
  {
    answer: "finds Next Up full",
    reply: (joined: UserMovieDataSchema) =>
      HttpResponse.json({
        ...mockMovieSave({ ...joined, user_next_up: false }),
        full_lists: ["next_up"],
      }),
    settled: "Add Test Movie to Next Up",
    tip: "Add to Next Up",
    onWatchlist: true,
  },
  {
    answer: "fails",
    reply: () => HttpResponse.json({ detail: "Not saved" }, { status: 400 }),
    settled: "Add Test Movie to Next Up",
    tip: "Add to Next Up",
    onWatchlist: false,
  },
])(
  "changes the corner control as it is pressed, and settles it once the save $answer",
  async ({ reply, settled, tip, onWatchlist }) => {
    const requests: unknown[] = [];
    const saving = gate();
    onTestFinished(() => saving.release());
    const joined = createMockUserMovieData({
      tmdb_id: 550,
      user_on_watchlist: true,
      user_next_up: true,
    });
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        requests.push(await request.json());
        await saving.wait;
        return reply(joined);
      }),
    );
    render(
      <Harness>
        <MovieCard
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: null,
          })}
        />
      </Harness>,
    );
    const user = userEvent.setup();
    const control = await screen.findByRole("button", {
      name: "Add Test Movie to Next Up",
    });
    await user.click(control);
    await waitFor(() =>
      expect(control).toHaveAccessibleName("Move Test Movie out of Next Up"),
    );
    await waitFor(() =>
      expect(requests).toEqual([
        {
          user_next_up: true,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      ]),
    );
    saving.release();
    await waitFor(() => expect(control).toHaveAccessibleName(settled));
    await screen.findByRole("button", {
      name: "Watchlist",
      pressed: onWatchlist,
    });
    expect(control).toHaveFocus();
    await user.tab({ shift: true });
    await user.tab();
    expect(await screen.findByRole("tooltip", { name: tip })).toBeVisible();
  },
);

it.each([
  ["user_next_up", "next_up", "Move Test Movie out of Next Up"],
  ["user_favorite", "favorites", "Remove Test Movie from Favorites"],
] as const)(
  "refreshes the available list action when %s changes",
  async (flag, list, name) => {
    const record = createMockUserMovieData({
      tmdb_id: 550,
      user_on_watchlist: true,
      user_next_up: true,
      user_watched: true,
      user_liked: true,
      user_favorite: true,
    });
    const movie = createMockMovieListItem({
      tmdb_id: 550,
      user_movie_data: record,
    });
    const cardProps = { listControl: { kind: "leave", list } } as const;
    const view = render(
      <Harness>
        <MovieCard movie={movie} {...cardProps} />
      </Harness>,
    );
    const user = userEvent.setup();
    await user.hover(
      await screen.findByRole("article", { name: "Test Movie" }),
    );
    expect(await screen.findByRole("button", { name })).toBeInTheDocument();
    view.rerender(
      <Harness>
        <MovieCard
          movie={{ ...movie, user_movie_data: { ...record, [flag]: false } }}
          {...cardProps}
        />
      </Harness>,
    );
    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  },
);

it("shows a round touch button inside a 48px corner target", async () => {
  hoverDevice(false);
  render(
    <Harness>
      <MovieCard movie={createMockMovieListItem()} />
    </Harness>,
    { system: styleSystem },
  );
  const trigger = await screen.findByRole("button", {
    name: "Actions for Test Movie",
  });
  expect.soft(getComputedStyle(trigger)).toMatchObject({
    width: "48px",
    height: "48px",
    position: "absolute",
    top: "0px",
    right: "0px",
  });
  expect(trigger).toContainHTML(renderToStaticMarkup(<LuEllipsis />));
  // the icon's backing has its own box within the button's hit area
  // eslint-disable-next-line testing-library/no-node-access
  const backing = trigger.querySelector("svg")?.parentElement;
  if (!backing) throw new Error("Missing touch button backing");
  expect.soft(getComputedStyle(backing)).toMatchObject({
    width: "28px",
    height: "28px",
    borderRadius: "9999px",
    position: "absolute",
    top: "6px",
    right: "6px",
  });
  expectResolvedColor(
    backing,
    "background-color",
    "var(--chakra-colors-backdrop)",
  );
  expectResolvedColor(backing, "color", "var(--chakra-colors-on-backdrop)");
});

it("shows the film and a row of stacked icon labels before the list action", async () => {
  hoverDevice(false);
  render(
    <Harness>
      <MovieCard
        movie={createMockMovieListItem({
          tmdb_id: 550,
          release_date: "1999-10-15",
          user_movie_data: createMockUserMovieData({
            tmdb_id: 550,
            user_on_watchlist: true,
          }),
        })}
        listControl={{ kind: "join-next-up" }}
      />
    </Harness>,
    { system: styleSystem },
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Actions for Test Movie" }),
  );
  expect(
    screen.queryByRole("group", { name: "Your actions for Test Movie" }),
  ).not.toBeInTheDocument();
  const menu = await screen.findByRole("menu");
  const title = within(menu).getByText("Test Movie");
  const year = within(menu).getByText("1999");
  const row = within(menu).getByRole("group");
  expect(
    title.compareDocumentPosition(year) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    year.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(getComputedStyle(row)).toMatchObject({
    display: "flex",
    flexDirection: "row",
  });
  for (const [name, label, Icon] of [
    ["Watched", "Watched", RiEyeLine],
    ["Like", "Like", RiHeart3Line],
    ["Watchlist", "Watchlist", RiBookmarkFill],
    ["Review or log", "Log", LuPenLine],
  ] as const) {
    const item = within(row).getByRole(
      name === "Review or log" ? "menuitem" : "menuitemcheckbox",
      { name },
    );
    expect(item).toContainHTML(renderToStaticMarkup(<Icon />));
    const text = within(item).getByText(label);
    // eslint-disable-next-line testing-library/no-node-access
    const icon = item.querySelector("svg");
    expect(icon?.compareDocumentPosition(text)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(getComputedStyle(item)).toMatchObject({
      flexDirection: "column",
      minWidth: "48px",
      minHeight: "48px",
    });
  }
  const listAction = within(menu).getByRole("menuitem", {
    name: "Add to Next Up",
  });
  expect(row.compareDocumentPosition(listAction)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(listAction).toContainHTML(renderToStaticMarkup(<LuPlus />));
  expect(getComputedStyle(listAction)).toMatchObject({
    minWidth: "48px",
    minHeight: "48px",
  });
  await user.click(
    within(row).getByRole("menuitem", { name: "Review or log" }),
  );
  expect(
    await screen.findByRole("dialog", { name: "Review or log" }),
  ).toBeVisible();
  await waitFor(() => expect(menu).not.toBeInTheDocument());
});

it.each([
  {
    card: "a film in no list",
    marks: {},
    items: ["Add to Next Up"],
    pressed: { user_next_up: true },
  },
  {
    card: "a film in Next Up",
    marks: { user_on_watchlist: true, user_next_up: true },
    items: ["Move out of Next Up"],
    pressed: { user_next_up: false },
  },
  {
    card: "a Favorites film",
    control: favorites,
    marks: favorite,
    items: ["Add to Next Up", "Remove from Favorites"],
    pressed: { user_next_up: true },
  },
  {
    card: "a Favorites film in Next Up",
    control: favorites,
    marks: { ...favorite, user_on_watchlist: true, user_next_up: true },
    items: ["Move out of Next Up", "Remove from Favorites"],
    pressed: { user_next_up: false },
  },
])(
  "puts the list actions of $card under its menu's marks, and closes the menu at once",
  async ({ control, marks, items, pressed }) => {
    hoverDevice(false);
    const record = createMockUserMovieData({ tmdb_id: 550, ...marks });
    const requests: unknown[] = [];
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(
          mockMovieSave(
            { ...record, ...pressed, user_on_watchlist: true },
            record,
          ),
        );
      }),
    );
    render(
      <Harness>
        <MovieCard
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: record,
          })}
          listControl={control}
        />
      </Harness>,
    );
    const user = userEvent.setup();
    const trigger = await screen.findByRole("button", {
      name: "Actions for Test Movie",
    });
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    const names = ["Review or log", ...items];
    const found = within(menu).getAllByRole("menuitem");
    expect(found).toHaveLength(names.length);
    for (const [index, name] of names.entries())
      expect(found[index]).toHaveAccessibleName(name);
    // a mark's change shows in the menu for half a second first; this one's doesn't
    await user.click(
      within(menu).getByRole("menuitem", {
        name: pressed.user_next_up ? "Add to Next Up" : "Move out of Next Up",
      }),
    );
    expect(menu).toHaveAttribute("data-state", "closed");
    await waitFor(() => expect(menu).not.toBeInTheDocument());
    await waitFor(() =>
      expect(requests).toEqual([
        {
          ...pressed,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      ]),
    );
    const card = screen.getByRole("article", { name: "Test Movie" });
    expect(within(card).queryByText(/watchlist|Next Up/i)).toBeNull();
    await user.click(trigger);
    expect(
      within(await screen.findByRole("menu")).getByRole("menuitem", {
        name: pressed.user_next_up ? "Move out of Next Up" : "Add to Next Up",
      }),
    ).toBeVisible();
  },
);

it("walks the touch menu by arrow key in reading order", async () => {
  hoverDevice(false);
  render(
    <Harness>
      <MovieCard
        movie={createMockMovieListItem({
          user_movie_data: createMockUserMovieData({ user_on_watchlist: true }),
        })}
        listControl={{ kind: "join-next-up" }}
      />
    </Harness>,
  );
  const trigger = await screen.findByRole("button", {
    name: "Actions for Test Movie",
  });
  const user = userEvent.setup();
  trigger.focus();
  await user.keyboard("{ArrowDown}");
  const menu = await screen.findByRole("menu");
  await waitFor(() => expect(menu).toHaveFocus());
  const names = [
    "Watched",
    "Like",
    "Watchlist",
    "Review or log",
    "Add to Next Up",
  ];
  for (const [index, name] of names.entries()) {
    const item = within(menu).getByRole(
      index < 3 ? "menuitemcheckbox" : "menuitem",
      { name },
    );
    if (index) await user.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(menu).toHaveAttribute("aria-activedescendant", item.id),
    );
  }
  await user.keyboard("{ArrowUp}");
  expect(menu).toHaveAttribute(
    "aria-activedescendant",
    within(menu).getByRole("menuitem", { name: "Review or log" }).id,
  );
});

it.each([
  ["Watched", "user_watched", RiEyeLine, RiEyeFill, "Watched"],
  ["Like", "user_liked", RiHeart3Line, RiHeart3Fill, "Liked"],
  [
    "Watchlist",
    "user_on_watchlist",
    RiBookmarkLine,
    RiBookmarkFill,
    "On watchlist",
  ],
] as const)(
  "fills %s in the touch menu, then closes the menu and says so on the poster",
  async (name, field, Outline, Filled, words) => {
    hoverDevice(false);
    const requests: unknown[] = [];
    server.use(
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(
          mockMovieSave(
            createMockUserMovieData({
              tmdb_id: 550,
              [field]: true,
              user_watched: field !== "user_on_watchlist",
            }),
          ),
        );
      }),
    );
    render(
      <Harness>
        <LiveAnnouncer />
        <MovieCard
          movie={createMockMovieListItem({
            tmdb_id: 550,
            user_movie_data: null,
          })}
        />
      </Harness>,
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Actions for Test Movie" }),
    );
    const menu = await screen.findByRole("menu");
    const item = within(menu).getByRole("menuitemcheckbox", {
      name,
      checked: false,
    });
    expect.soft(item).toContainHTML(renderToStaticMarkup(<Outline />));
    await user.click(item);
    await waitFor(() =>
      expect(requests).toEqual([
        {
          [field]: true,
          press: true,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      ]),
    );
    expect(
      within(menu).getByRole("menuitemcheckbox", { name, checked: true }),
    ).toContainHTML(renderToStaticMarkup(<Filled />));
    expect(menu).toBeVisible();
    await waitFor(() => expect(menu).not.toBeInTheDocument());
    const trigger = screen.getByRole("button", {
      name: "Actions for Test Movie",
    });
    await waitFor(() => expect(trigger).toHaveFocus());
    const card = screen.getByRole("article", { name: "Test Movie" });
    expect(within(card).getByText(words)).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "" })).toHaveTextContent(words),
    );
    await waitFor(
      () => expect(within(card).queryByText(words)).not.toBeInTheDocument(),
      { timeout: 2000 },
    );
    await user.click(trigger);
    expect(
      within(await screen.findByRole("menu")).getByRole("menuitemcheckbox", {
        name,
        checked: true,
      }),
    ).toContainHTML(renderToStaticMarkup(<Filled />));
  },
);

it("keeps the touch menu for a second mark, and says the last one on the poster", async () => {
  hoverDevice(false);
  let record = createMockUserMovieData({ tmdb_id: 550, user_watched: true });
  const requests: unknown[] = [];
  server.use(
    http.patch<never, Partial<typeof record>>(
      `${apiBaseUrl}/user-movie-data/550`,
      async ({ request }) => {
        const { user_watched, user_liked } = await request.json();
        requests.push({ user_watched, user_liked });
        const before = record;
        record = {
          ...record,
          user_watched: user_watched ?? record.user_watched,
          user_liked: user_liked ?? record.user_liked,
        };
        return HttpResponse.json(mockMovieSave(record, before));
      },
    ),
  );
  render(
    <Harness>
      <MovieCard
        movie={createMockMovieListItem({
          tmdb_id: 550,
          user_movie_data: record,
        })}
      />
    </Harness>,
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Actions for Test Movie" }),
  );
  const menu = await screen.findByRole("menu");
  const mark = (name: string) =>
    within(menu).getByRole("menuitemcheckbox", { name });
  await user.click(mark("Like"));
  await new Promise((resolve) => setTimeout(resolve, 300));
  await user.click(mark("Watched"));
  // past the first mark's wait, within the second's
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(menu).toBeVisible();
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  const card = screen.getByRole("article", { name: "Test Movie" });
  expect(within(card).getByText("Not watched")).toBeVisible();
  expect(within(card).queryByText("Liked")).not.toBeInTheDocument();
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests).toEqual([
    { user_liked: true, user_watched: undefined },
    { user_watched: false, user_liked: undefined },
  ]);
});

it("closes the touch menu by a tap outside it, which presses nothing under it", async () => {
  hoverDevice(false);
  const pressed = vi.fn();
  render(
    <Harness>
      <MovieCard movie={createMockMovieListItem({ tmdb_id: 550 })} />
      <button onPointerDown={pressed} onMouseDown={pressed} onClick={pressed}>
        Under the finger
      </button>
      <input aria-label="A field under the finger" onFocus={pressed} />
      <a href="#elsewhere">A link under the finger</a>
    </Harness>,
  );
  const user = userEvent.setup();
  const tap = (target: HTMLElement) =>
    user.pointer([{ keys: "[TouchA]", target }]);
  const trigger = await screen.findByRole("button", {
    name: "Actions for Test Movie",
  });
  for (const under of [
    screen.getByRole("button", { name: "Under the finger" }),
    screen.getByRole("textbox", { name: "A field under the finger" }),
    screen.getByRole("link", { name: "A link under the finger" }),
  ]) {
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    await waitFor(() => expect(menu).toHaveFocus());
    await tap(under);
    await waitFor(() => expect(menu).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  }
  expect(pressed).not.toHaveBeenCalled();
  expect(window.location.hash).toBe("");

  // a mouse's click goes on to what it presses, and so does a tap once the menu is closed
  const button = screen.getByRole("button", { name: "Under the finger" });
  await user.click(trigger);
  const menu = await screen.findByRole("menu");
  await waitFor(() => expect(menu).toHaveFocus());
  await user.click(button);
  expect(pressed).toHaveBeenCalledTimes(3);
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await tap(button);
  expect(pressed).toHaveBeenCalledTimes(6);
});

it("reveals the Watched lock reason only after pressing it", async () => {
  hoverDevice(false);
  let writes = 0;
  server.use(
    http.patch(`${apiBaseUrl}/user-movie-data/550`, () => {
      writes++;
      return HttpResponse.json(
        mockMovieSave(createMockUserMovieData({ tmdb_id: 550 })),
      );
    }),
  );
  render(
    <Harness>
      <LiveAnnouncer />
      <MovieCard
        movie={createMockMovieListItem({
          tmdb_id: 550,
          user_movie_data: createMockUserMovieData({
            tmdb_id: 550,
            user_watched: true,
            has_entries: true,
          }),
        })}
      />
    </Harness>,
  );
  const user = userEvent.setup();
  const trigger = await screen.findByRole("button", {
    name: "Actions for Test Movie",
  });
  trigger.focus();
  await user.keyboard("{ArrowDown}");
  const menu = await screen.findByRole("menu");
  const reason = "Rated or logged films stay watched.";
  const watched = within(menu).getByRole("menuitemcheckbox", {
    name: /^Watched/,
  });
  expect(watched).toHaveAttribute("aria-disabled", "true");
  expect(watched).toContainHTML(renderToStaticMarkup(<RiEyeFill />));
  await waitFor(() => expect(watched).toHaveAttribute("data-highlighted"));
  const announcement = screen.getByRole("status", { name: "" });
  expect(announcement).toBeEmptyDOMElement();
  expect.soft(within(menu).queryByText(reason)).not.toBeInTheDocument();
  await user.keyboard("{Enter}");
  expect(menu).toBeVisible();
  expect(within(menu).getByText(reason)).toBeVisible();
  expect(watched).toHaveAccessibleDescription(reason);
  await waitFor(() => expect(announcement).toHaveTextContent(reason));
  expect(writes).toBe(0);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await user.click(trigger);
  expect(
    within(await screen.findByRole("menu")).queryByText(reason),
  ).not.toBeInTheDocument();
});

it("returns focus to the surviving touch trigger after logging", async () => {
  hoverDevice(false);
  render(
    <Harness>
      <MovieCard movie={createMockMovieListItem({ tmdb_id: 550 })} />
    </Harness>,
  );
  const user = userEvent.setup();
  const trigger = await screen.findByRole("button", {
    name: "Actions for Test Movie",
  });
  await user.click(trigger);
  await user.click(
    await screen.findByRole("menuitem", { name: "Review or log" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Review or log" });
  expect(within(dialog).getByText("Test Movie")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(trigger).toHaveFocus());
});

it.each([
  "user_watched",
  "user_liked",
  "user_on_watchlist",
  "user_rating",
  "has_entries",
] as const)(
  "updates the shown controls when %s changes in a refreshed card",
  async (field) => {
    // a like, a rating or a first entry comes to a film already watched
    const watched = field !== "user_watched" && field !== "user_on_watchlist";
    const record = createMockUserMovieData({
      tmdb_id: 550,
      user_watched: watched,
      user_liked: false,
      user_on_watchlist: false,
      user_rating: null,
      has_entries: false,
    });
    const movie = createMockMovieListItem({
      tmdb_id: 550,
      user_movie_data: record,
    });
    const view = render(
      <Harness>
        <MovieCard movie={movie} />
      </Harness>,
    );
    const name =
      field === "user_liked"
        ? "Like"
        : field === "user_on_watchlist"
          ? "Watchlist"
          : "Watched";
    const locks = field === "user_rating" || field === "has_entries";
    const control = await screen.findByRole("button", { name });
    if (locks) expect(control).not.toHaveAttribute("aria-disabled");
    else expect(control).toHaveAttribute("aria-pressed", "false");
    view.rerender(
      <Harness>
        <MovieCard
          movie={{
            ...movie,
            user_movie_data: {
              ...record,
              [field]: field === "user_rating" ? 7 : true,
            },
          }}
        />
      </Harness>,
    );
    expect(screen.getByRole("button", { name })).toHaveAttribute(
      locks ? "aria-disabled" : "aria-pressed",
      "true",
    );
  },
);

it("withholds controls from signed-in placeholder cards", async () => {
  render(
    <Harness>
      <GridSkeletonLoader count={1} />
    </Harness>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Session")).toHaveTextContent("authenticated"),
  );
  expect(screen.queryByRole("group", { hidden: true })).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { hidden: true }),
  ).not.toBeInTheDocument();
});

it.each(["anonymous", "resolving"])(
  "withholds card controls while %s",
  async (status) => {
    clearBrowserAuth();
    const held = gate();
    if (status === "resolving") {
      server.use(
        http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
          await held.wait;
          return HttpResponse.json({}, { status: 401 });
        }),
      );
    }
    const view = render(
      <Harness>
        <MovieCard movie={createMockMovieListItem()} />
      </Harness>,
    );
    try {
      await waitFor(() =>
        expect(screen.getByLabelText("Session")).toHaveTextContent(status),
      );
      expect(
        screen.queryByRole("group", { name: /Your actions/, hidden: true }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Actions for/, hidden: true }),
      ).not.toBeInTheDocument();
    } finally {
      held.release();
      view.unmount();
    }
  },
);

it("leaves Watched unlocked when the film is only liked", async () => {
  render(
    <Harness>
      <MovieCard
        movie={createMockMovieListItem({
          user_movie_data: createMockUserMovieData({
            user_liked: true,
            user_watched: true,
            user_rating: null,
            has_entries: false,
          }),
        })}
      />
    </Harness>,
  );
  expect(
    await screen.findByRole("button", { name: "Watched" }),
  ).not.toHaveAttribute("aria-disabled");
});
