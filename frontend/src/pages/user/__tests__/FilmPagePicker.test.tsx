import { useLayoutEffect, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  film,
  pickerServer,
} from "@/components/movie/library/__tests__/orderedListPickerTestSupport";
import { libraryKey } from "@/lib/queries";
import Library from "@/pages/user/Library";
import Watchlist from "@/pages/user/Watchlist";
import { prepareLibrary, renderLibrary } from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const pages = [
  {
    Component: Watchlist,
    name: "Watchlist",
    path: "/watchlist",
    list: "Next Up",
    empty: "Your watchlist is empty",
    strip: "What do you want to see next?",
    ranked: { user_on_watchlist: true, user_next_up: true },
    pool: { user_on_watchlist: true },
    remove: (title: string) => `Move ${title} out of Next Up`,
    menuRemove: "Move out of Next Up",
    width: 1024,
  },
  {
    Component: Library,
    name: "Library",
    path: "/library",
    list: "Favorites",
    empty: "Your Library is empty",
    strip: "Your favorite films, in your own order",
    ranked: { user_watched: true, user_liked: true, user_favorite: true },
    pool: { user_watched: true },
    remove: (title: string) => `Remove ${title} from Favorites`,
    menuRemove: "Remove from Favorites",
    width: 390,
  },
] as const;
type Page = (typeof pages)[number];
const [watchlist, library] = pages;
const add = (page: Page) => ({ name: `Add a film to ${page.list}` });
const catalogue = () => film(3, "New Film");
const ranked = (page: Page) => [
  film(1, "First Film", page.ranked),
  film(2, "Second Film", page.ranked),
];

beforeEach(prepareLibrary);
afterEach(() => act(() => toaster.remove()));

function visit(
  {
    Component,
    path,
    width,
  }: Pick<Page, "Component" | "path"> & { width: number },
  rowGeometry?: { width: number; itemSize: number },
  touch?: boolean,
  extra?: ReactNode,
) {
  mockViewport(width, 800, touch);
  supplyListGeometry(
    { x: rowGeometry?.width ?? width - 16, y: 800 },
    rowGeometry && {
      stride: rowGeometry.itemSize + 16,
      itemSize: rowGeometry.itemSize,
    },
  );
  renderLibrary(
    <>
      <Component />
      <Toaster />
      {extra}
    </>,
    path,
  );
  return userEvent.setup();
}

function ReadClient({ capture }: { capture: (client: QueryClient) => void }) {
  const client = useQueryClient();
  useLayoutEffect(() => capture(client), [capture, client]);
  return null;
}

function parent(element: HTMLElement) {
  if (!element.parentElement)
    throw new Error("Missing the surrounding content");
  return element.parentElement;
}

async function header(page: Page) {
  return screen.findByRole("region", { name: page.list });
}

async function emptyActions(page: Page) {
  await screen.findByText(page.empty);
  const explore = screen.getByRole("link", { name: "Explore films" });
  expect(explore).toHaveAttribute("href", "/browse");
  const actions = parent(explore);
  if (page === library)
    expect(
      within(actions).getByRole("button", { name: "Log a film" }),
    ).toBeVisible();
  return actions;
}

async function choose(
  user: ReturnType<typeof visit>,
  input: HTMLElement,
  title: string,
  search = "",
) {
  await user.click(input);
  if (search) await user.keyboard(search);
  await user.click(
    await screen.findByRole("option", { name: new RegExp(title) }),
  );
}

for (const page of pages) {
  for (const location of [
    "populated header",
    "error header",
    "header over the empty strip",
    "empty page",
  ] as const) {
    it(`shows the ${page.list} ${location === "empty page" ? "field" : "add button"} in the ${location} without reading picker films`, async () => {
      const films =
        location === "populated header"
          ? ranked(page)
          : location === "header over the empty strip"
            ? [film(1, "Pool Film", page.pool)]
            : [];
      const { controls, libraryRequests, searchRequests } = pickerServer([
        ...films,
        catalogue(),
      ]);
      controls.failList = location === "error header";
      visit(page);
      if (location === "error header")
        await screen.findByText(`Couldn't load ${page.list}.`);
      const target =
        location === "empty page"
          ? await emptyActions(page)
          : await header(page);
      if (location === "empty page") {
        const input = within(target).getByRole("combobox", add(page));
        expect(input).toHaveAttribute("placeholder", "Search for a film");
        expect(input).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("button", add(page))).not.toBeInTheDocument();
      } else {
        expect(within(target).getByRole("button", add(page))).toBeVisible();
        expect(
          screen.queryByRole("combobox", add(page)),
        ).not.toBeInTheDocument();
      }
      if (location === "populated header")
        expect(
          within(target).getByRole("button", { name: "Arrange" }),
        ).toBeVisible();
      if (location === "header over the empty strip")
        expect(within(target).getByText(page.strip)).toBeVisible();
      await waitFor(() => expect(libraryRequests).toHaveLength(2));
      expect(
        libraryRequests.some((params) => params.includes("page_size=10")),
      ).toBe(false);
      expect(searchRequests).toEqual([]);
    });
  }

  it(`shows the ${page.list} add button's tooltip on hover and Tab without reading films`, async () => {
    const { libraryRequests, searchRequests } = pickerServer(ranked(page));
    const user = visit(page);
    const list = within(await header(page));
    const arrange = list.getByRole("button", { name: "Arrange" });
    const button = list.getByRole("button", add(page));
    expect(
      arrange.compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await user.hover(button);
    expect(await screen.findByRole("tooltip", add(page))).toBeVisible();
    await user.unhover(button);
    await waitFor(() =>
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument(),
    );
    arrange.focus();
    await user.tab();
    expect(button).toHaveFocus();
    expect(await screen.findByRole("tooltip", add(page))).toBeVisible();
    expect(list.queryByRole("combobox", add(page))).not.toBeInTheDocument();
    expect(libraryRequests).toHaveLength(2);
    expect(
      libraryRequests.some((params) => params.includes("page_size=10")),
    ).toBe(false);
    expect(searchRequests).toEqual([]);
  });

  it(`moves focus from the message's field to the ${page.list} header field after the first add`, async () => {
    const { patches } = pickerServer([catalogue()]);
    const user = visit(page);
    const original = within(await emptyActions(page)).getByRole(
      "combobox",
      add(page),
    );
    expect(screen.queryByRole("button", add(page))).not.toBeInTheDocument();
    const heading = screen.getByRole("heading", { name: page.name, level: 1 });
    let headingFocused = false;
    heading.addEventListener("focus", () => {
      headingFocused = true;
    });
    await choose(user, original, "New Film", "New Film");

    const replacement = within(await header(page)).getByRole(
      "combobox",
      add(page),
    );
    expect(original).not.toBeInTheDocument();
    expect(screen.queryByRole("button", add(page))).not.toBeInTheDocument();
    await waitFor(() => expect(replacement).toHaveFocus());
    expect(replacement).toHaveValue("");
    expect(replacement).toHaveAttribute("aria-expanded", "false");
    expect(headingFocused).toBe(false);
    expect(patches).toEqual([
      page === watchlist
        ? { id: 3, user_next_up: true }
        : { id: 3, user_favorite: true, press: true },
    ]);
  });

  it(`keeps the next search typed while the first ${page.list} add is saving`, async () => {
    const save = gate();
    onTestFinished(save.release);
    const { controls, patches } = pickerServer([
      catalogue(),
      film(4, "Another Film"),
    ]);
    controls.beforeSave = () => save.wait;
    const user = visit(page);
    const original = within(await emptyActions(page)).getByRole(
      "combobox",
      add(page),
    );
    await choose(user, original, "New Film", "New Film");
    await waitFor(() => expect(patches).toHaveLength(1));
    await user.keyboard("Another");
    expect(
      await screen.findByRole("option", { name: /Another Film/ }),
    ).toBeVisible();
    save.release();

    const list = within(await header(page));
    const replacement = list.getByRole("combobox", add(page));
    expect(replacement).toHaveFocus();
    expect(replacement).toHaveValue("Another");
    expect(replacement).toHaveAttribute("aria-expanded", "true");
    expect(
      await screen.findByRole("option", { name: /Another Film/ }),
    ).toBeVisible();
  });

  it(`moves focus from the message's field to the ${page.list} add button after the first touch add`, async () => {
    pickerServer([catalogue()]);
    const user = visit({ ...page, width: 390 }, undefined, true);
    const original = within(await emptyActions(page)).getByRole(
      "combobox",
      add(page),
    );
    await choose(user, original, "New Film", "New Film");

    const list = within(await header(page));
    const button = list.getByRole("button", add(page));
    expect(button).toHaveFocus();
    expect(button).not.toHaveAccessibleDescription();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(list.queryByRole("combobox", add(page))).not.toBeInTheDocument();
  });

  it.each([
    "the first choice before its save answers",
    "another film after a failed save",
    "the failed choice added elsewhere",
  ] as const)(
    `hands off the ${page.list} touch picker when a read shows %s`,
    async (fill) => {
      const readFirst = fill === "the first choice before its save answers";
      const originalFilm = catalogue();
      const otherFilm = film(4, "Another Film");
      const films = [originalFilm, otherFilm];
      pickerServer(films);
      const reply = gate();
      onTestFinished(reply.release);
      const patches: unknown[] = [];
      const record = createMockUserMovieData({ ...page.ranked, tmdb_id: 3 });
      server.use(
        http.patch(`${apiBaseUrl}/user-movie-data/3`, async ({ request }) => {
          patches.push(await request.json());
          if (!readFirst)
            return HttpResponse.json(
              { detail: "Unavailable" },
              { status: 503 },
            );
          films[0] = { ...originalFilm, user_movie_data: record };
          await reply.wait;
          return HttpResponse.json(mockMovieSave(record, null));
        }),
      );
      let client: QueryClient | undefined;
      const user = visit(
        { ...page, width: 390 },
        undefined,
        true,
        <ReadClient
          capture={(current) => {
            client = current;
          }}
        />,
      );
      const original = within(await emptyActions(page)).getByRole(
        "combobox",
        add(page),
      );
      await choose(user, original, "New Film", "New Film");
      await waitFor(() =>
        expect(patches).toEqual([
          page === watchlist
            ? { user_next_up: true, time_zone: expect.any(String) }
            : {
                user_favorite: true,
                press: true,
                time_zone: expect.any(String),
              },
        ]),
      );
      if (!client) throw new Error("Missing query client");
      const queryClient = client;
      const arrived =
        fill === "another film after a failed save" ? otherFilm : originalFilm;
      if (readFirst) {
        expect(queryClient.isMutating()).toBe(1);
      } else {
        await screen.findByRole("status", {
          name: "Couldn't save your changes.",
        });
        await waitFor(() => expect(queryClient.isMutating()).toBe(0));
        await user.keyboard("Film");
        expect(
          await screen.findByRole("option", { name: /Another Film/ }),
        ).toBeVisible();
        films[films.indexOf(arrived)] = film(
          arrived.tmdb_id,
          arrived.title,
          page.ranked,
        );
      }
      expect(original).toHaveFocus();
      await act(() => queryClient.invalidateQueries({ queryKey: libraryKey }));
      const list = within(await header(page));
      expect(
        await list.findByRole("article", { name: arrived.title }),
      ).toBeVisible();
      if (readFirst) {
        expect(queryClient.isMutating()).toBe(1);
        const button = list.queryByRole("button", add(page));
        expect(button).toHaveFocus();
        reply.release();
        await waitFor(() => expect(queryClient.isMutating()).toBe(0));
        expect(button).toHaveFocus();
      } else {
        const replacement = list.getByRole("combobox", add(page));
        expect(replacement).toHaveFocus();
        expect(replacement).toHaveValue("Film");
        expect(replacement).toHaveAttribute("aria-expanded", "true");
      }
    },
  );

  if (page === library) {
    it("focuses the Favorites add button when the first touch choice fills Watched before Favorites", async () => {
      const { controls } = pickerServer([catalogue()]);
      const listRead = gate();
      onTestFinished(listRead.release);
      const user = visit({ ...page, width: 390 }, undefined, true);
      const original = within(await emptyActions(page)).getByRole(
        "combobox",
        add(page),
      );
      controls.beforeList = () => listRead.wait;
      await choose(user, original, "New Film", "New Film");

      const list = within(await header(page));
      const button = list.getByRole("button", add(page));
      expect(button).toHaveFocus();
      expect(list.queryByRole("combobox", add(page))).not.toBeInTheDocument();
      listRead.release();
      expect(
        await list.findByRole("article", { name: "New Film" }),
      ).toBeVisible();
    });
  }

  it.each(["button", "field"] as const)(
    `returns focus to the %s when the last card leaves ${page.list}`,
    async (control) => {
      pickerServer(ranked(page).slice(0, 1));
      const user = visit(page);
      const list = within(await header(page));
      const card = await list.findByRole("article", { name: "First Film" });
      if (control === "field") {
        await user.click(list.getByRole("button", add(page)));
        await user.keyboard("Bl{Escape}");
      }
      const actions = within(card).getByRole("button", {
        name: "Actions for First Film",
      });
      if (control === "button") {
        actions.focus();
        await user.keyboard("{ArrowDown}");
      } else await user.click(actions);
      const remove = await screen.findByRole("menuitem", {
        name: page.menuRemove,
      });
      if (control === "button") {
        const menu = screen.getByRole("menu");
        await waitFor(() => expect(menu).toHaveFocus());
        await user.keyboard("{End}");
        await waitFor(() =>
          expect(menu).toHaveAttribute("aria-activedescendant", remove.id),
        );
        await user.keyboard("{Enter}");
      } else await user.click(remove);
      const target = list.getByRole(
        control === "button" ? "button" : "combobox",
        add(page),
      );
      await waitFor(() => expect(target).toHaveFocus());
      if (control === "field") expect(target).toHaveValue("Bl");
      else {
        expect(target).not.toHaveAccessibleDescription();
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
        expect(list.queryByRole("combobox", add(page))).not.toBeInTheDocument();
      }
    },
  );

  it.each([
    { last: false, control: "button" },
    { last: true, control: "button" },
    { last: false, control: "field" },
    { last: true, control: "field" },
  ])(
    `returns from Arrange ${page.list} to the $control when Arrange is gone (all removed: $last)`,
    async ({ last, control }) => {
      pickerServer(ranked(page));
      const user = visit({
        ...page,
        width: control === "field" ? 1024 : page.width,
      });
      if (control === "field") {
        await user.click(await screen.findByRole("button", add(page)));
        await user.keyboard("Bl{Escape}");
      }
      await user.click(await screen.findByRole("button", { name: "Arrange" }));
      const dialog = await screen.findByRole("dialog", {
        name: `Arrange ${page.list}`,
      });
      await user.click(
        await within(dialog).findByRole("button", {
          name: page.remove("First Film"),
        }),
      );
      const place = await within(dialog).findByRole("textbox", {
        name: `Place of Second Film in ${page.list}`,
      });
      await waitFor(() => expect(place).toHaveValue("1"));
      within(dialog)
        .getByRole("button", {
          name: last ? page.remove("Second Film") : "Done",
        })
        .focus();
      await user.keyboard("{Enter}");
      await waitFor(() => expect(dialog).not.toBeVisible());
      const list = within(await header(page));
      const target = list.getByRole(
        control === "button" ? "button" : "combobox",
        add(page),
      );
      await waitFor(() => expect(target).toHaveFocus());
      if (control === "field") expect(target).toHaveValue("Bl");
      else {
        expect(target).not.toHaveAccessibleDescription();
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
        expect(list.queryByRole("combobox", add(page))).not.toBeInTheDocument();
      }
    },
  );
}

it("hides Arrange while the field is open below md and restores it on close", async () => {
  pickerServer(ranked(library));
  const user = visit(library);
  const list = within(await header(library));
  const arrange = { name: "Arrange" };
  expect(list.getByRole("button", arrange)).toBeVisible();
  await user.click(list.getByRole("button", add(library)));
  expect(list.getByRole("heading", { name: "Favorites" })).toBeVisible();
  expect(list.queryByRole("button", arrange)).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(list.getByRole("combobox", add(library))).toHaveAttribute(
      "aria-expanded",
      "false",
    ),
  );
  await user.keyboard("{Escape}");
  expect(list.getByRole("button", arrange)).toBeVisible();
  expect(list.getByRole("button", add(library))).toHaveFocus();
});

for (const pool of [true, false]) {
  it(`focuses the ${pool ? "header button" : "page heading"} when the last Next Up card is removed from the watchlist`, async () => {
    pickerServer([
      ...ranked(watchlist).slice(0, 1),
      ...(pool ? [film(2, "Pool Film", watchlist.pool)] : []),
    ]);
    const user = visit(watchlist);
    const card = await screen.findByRole("article", { name: "First Film" });
    const button = within(await header(watchlist)).getByRole(
      "button",
      add(watchlist),
    );
    await user.click(
      within(card).getByRole("button", { name: "Actions for First Film" }),
    );
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Watchlist" }),
    );
    const target = pool
      ? button
      : await screen.findByRole("heading", { name: "Watchlist", level: 1 });
    if (!pool) await screen.findByText(watchlist.empty);
    if (!pool) await waitFor(() => expect(button).not.toBeInTheDocument());
    await waitFor(() => expect(target).toHaveFocus());
  });
}

async function visitWithScrollableRow(page: Page) {
  const rowWidth = 316;
  const itemSize = page === watchlist ? 150 : 240;
  const items = [
    ...ranked(page),
    film(3, "Third Film", page.ranked),
    film(4, "Fourth Film", page.pool),
    film(5, "Fifth Film", page.pool),
    film(6, "New Film"),
  ];
  const api = pickerServer(items);
  const user = visit(page, { width: rowWidth, itemSize });
  const region = await screen.findByRole("region", { name: page.list });
  await user.click(within(region).getByRole("button", add(page)));
  const input = within(region).getByRole("combobox", add(page));
  const row = within(region).getByRole("list");
  vi.spyOn(row, "clientWidth", "get").mockReturnValue(rowWidth);
  vi.spyOn(row, "scrollTo").mockImplementation(
    (options: ScrollToOptions | number) => {
      if (typeof options !== "object") return;
      const cardWidth = Number.parseFloat(
        row.style.getPropertyValue("--poster-card-width"),
      );
      const end =
        within(row).getAllByRole("listitem").length * (cardWidth + 16) -
        16 -
        rowWidth;
      row.scrollLeft = Math.max(0, Math.min(options.left ?? 0, end));
      fireEvent.scroll(row);
    },
  );
  return { ...api, input, user, row };
}

for (const page of pages) {
  it(`reveals each confirmed add to ${page.list} and finishes at the last selection`, async () => {
    const { user, input, row, controls } = await visitWithScrollableRow(page);
    const read = gate();
    onTestFinished(read.release);
    controls.beforeList = () => read.wait;
    await choose(user, input, "Fourth Film");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(row.scrollLeft).toBe(0);
    read.release();
    await waitFor(() =>
      expect(row.scrollLeft).toBe(page === watchlist ? 332 : 692),
    );

    await choose(user, input, "Fifth Film");
    await waitFor(() =>
      expect(row.scrollLeft).toBe(page === watchlist ? 498 : 948),
    );
    expect(input).toHaveFocus();
    const last = within(row).getByRole("article", { name: "Fifth Film" });
    expect(last).toBeVisible();
  });
}

it("ends at the last successful selection even when an earlier save finishes later", async () => {
  const { user, input, row, controls, patches } =
    await visitWithScrollableRow(watchlist);
  const first = gate();
  onTestFinished(first.release);
  controls.beforeSave = () => first.wait;
  await choose(user, input, "Fourth Film");
  await waitFor(() => expect(patches).toEqual([{ id: 4, user_next_up: true }]));
  controls.beforeSave = async () => {};
  await choose(user, input, "Fifth Film");
  await waitFor(() => expect(row.scrollLeft).toBe(332));
  first.release();
  expect(
    await within(row).findByRole("article", { name: "Fourth Film" }),
  ).toBeVisible();
  await paint();
  expect(row.scrollLeft).toBe(332);
});

async function paint() {
  await act(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
}

it.each([
  {
    film: "Fourth Film",
    from: "already on the watchlist",
    title: "Next Up is full.",
    description: "Move a film out to make room.",
  },
  {
    film: "New Film",
    from: "not on the watchlist yet",
    title: "Added to watchlist.",
    description: "Next Up is full.",
  },
])(
  "keeps a film $from in the pool when Next Up is full, with the row and focus where they were",
  async ({ film, title, description }) => {
    const { user, input, row, controls } =
      await visitWithScrollableRow(watchlist);
    controls.full = true;
    await choose(user, input, film, "Film");
    const notice = await screen.findByRole("status", { name: title });
    expect(notice).toHaveAccessibleDescription(description);
    expect(
      await within(screen.getByRole("grid", { name: "Films" })).findByRole(
        "article",
        { name: film },
      ),
    ).toBeVisible();
    await paint();
    expect(
      within(row).queryByRole("article", { name: film }),
    ).not.toBeInTheDocument();
    expect(row.scrollLeft).toBe(0);
    expect(input).toHaveFocus();
  },
);

it("does not scroll when the saved film has left before the current read", async () => {
  const { user, input, row, controls } =
    await visitWithScrollableRow(watchlist);
  controls.omitId = 4;
  await choose(user, input, "Fourth Film");
  await waitFor(() =>
    expect(screen.getByText("Added to Next Up.")).toBeVisible(),
  );
  await paint();
  expect(row.scrollLeft).toBe(0);
  expect(
    within(row).queryByRole("article", { name: "Fourth Film" }),
  ).not.toBeInTheDocument();
});

it.each(["badge has focus", "field is open"])(
  "returns focus to the next place badge when a refresh removes the film whose place %s",
  async (place) => {
    const films = ranked(watchlist);
    pickerServer(films);
    let client: QueryClient | undefined;
    const user = visit(
      watchlist,
      undefined,
      undefined,
      <ReadClient
        capture={(current) => {
          client = current;
        }}
      />,
    );
    const list = within(await header(watchlist));
    const badge = await list.findByRole("button", {
      name: "Place of First Film in Next Up: 1",
    });
    if (place === "field is open") {
      await user.click(badge);
      expect(
        list.getByRole("textbox", { name: "Place of First Film in Next Up" }),
      ).toHaveFocus();
    } else {
      badge.focus();
      expect(badge).toHaveFocus();
    }
    pickerServer(films.slice(1));
    if (!client) throw new Error("Missing query client");
    const queryClient = client;
    await act(() => queryClient.invalidateQueries({ queryKey: libraryKey }));
    expect(
      await list.findByRole("button", {
        name: "Place of Second Film in Next Up: 1",
      }),
    ).toHaveFocus();
  },
);
