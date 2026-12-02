import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import {
  film,
  pickerServer,
} from "@/components/movie/library/__tests__/orderedListPickerTestSupport";
import Library from "@/pages/user/Library";
import Watchlist from "@/pages/user/Watchlist";
import { prepareLibrary, renderLibrary } from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";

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
const add = { name: "Add a film" };
const catalogue = () => film(3, "New Film");
const ranked = (page: Page) => [
  film(1, "First Film", page.ranked),
  film(2, "Second Film", page.ranked),
];

beforeEach(prepareLibrary);
afterEach(() => act(() => toaster.remove()));

function visit({ Component, path, width }: Page, rowWidth?: number) {
  mockViewport(width, 800);
  supplyListGeometry(
    { x: rowWidth ?? width - 16, y: 800 },
    rowWidth === undefined ? undefined : { stride: 200, itemSize: 184 },
  );
  renderLibrary(
    <>
      <Component />
      <Toaster />
    </>,
    path,
  );
  return userEvent.setup();
}

function parent(element: HTMLElement) {
  if (!element.parentElement)
    throw new Error("Missing the surrounding content");
  return element.parentElement;
}

async function header(page: Page) {
  return parent(await screen.findByText(page.list, { selector: "h2" }));
}

async function strip(page: Page) {
  return parent(parent(await screen.findByText(page.strip)));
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

async function openPicker(user: ReturnType<typeof visit>, button: HTMLElement) {
  await user.click(button);
  const dialog = await screen.findByRole("dialog", add);
  const input = within(dialog).getByRole("textbox", { name: "Film" });
  await waitFor(() => expect(input).toHaveFocus());
  return { dialog, input };
}

async function search(user: ReturnType<typeof visit>, button: HTMLElement) {
  const picker = await openPicker(user, button);
  await user.type(picker.input, "New Film");
  return picker;
}

for (const page of pages) {
  for (const location of [
    "populated header",
    "error header",
    "empty strip",
    "empty page",
  ] as const) {
    it(`opens the ${page.list} picker from the ${location}`, async () => {
      const films =
        location === "populated header"
          ? ranked(page)
          : location === "empty strip"
            ? [film(1, "Pool Film", page.pool)]
            : [];
      const { controls } = pickerServer([...films, catalogue()]);
      controls.failList = location === "error header";
      const user = visit(page);
      if (location === "error header")
        await screen.findByText(`Couldn't load ${page.list}.`);
      const container =
        location === "empty page"
          ? await emptyActions(page)
          : location === "empty strip"
            ? await strip(page)
            : await header(page);
      if (location === "populated header")
        expect(
          within(container).getByRole("button", { name: "Arrange" }),
        ).toBeVisible();

      const button = within(container).getByRole("button", add);
      expect(screen.getAllByRole("button", add)).toEqual([button]);
      const { dialog } = await search(user, button);
      expect(
        await within(dialog).findByRole("button", {
          name: `Add to ${page.list}, New Film`,
        }),
      ).toBeVisible();
    });
  }

  it(`keeps focus in the picker as the first film joins ${page.list} and closes to the header`, async () => {
    pickerServer([catalogue()]);
    const user = visit(page);
    const original = within(await emptyActions(page)).getByRole("button", add);
    const heading = screen.getByRole("heading", { name: page.name, level: 1 });
    let headingFocused = false;
    heading.addEventListener("focus", () => {
      headingFocused = true;
    });
    const { dialog } = await search(user, original);
    await user.click(
      await within(dialog).findByRole("button", {
        name: `Add to ${page.list}, New Film`,
      }),
    );

    const replacement = within(await header(page)).getByText(add.name, {
      selector: "button",
    });
    expect(headingFocused).toBe(false);
    expect(
      within(dialog).getByText(new RegExp(`^(Added to|In) ${page.list}\\b`)),
    ).toHaveFocus();
    expect(dialog).toBeVisible();
    expect(original).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(replacement).toHaveFocus();
  });

  it(`focuses the strip when the last card leaves ${page.list}`, async () => {
    pickerServer(ranked(page).slice(0, 1));
    const user = visit(page);
    const list = await screen.findByRole("region", { name: page.list });
    const card = await within(list).findByRole("article", {
      name: "First Film",
    });
    await user.click(
      within(card).getByRole("button", { name: "Actions for First Film" }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: page.menuRemove }),
    );
    const button = within(await strip(page)).getByRole("button", add);
    await waitFor(() => expect(button).toHaveFocus());
  });

  for (const last of [false, true]) {
    it(`returns from Arrange ${page.list} to Add a film with ${last ? "no films" : "one film"} left`, async () => {
      pickerServer(ranked(page));
      const user = visit(page);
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
      await user.click(
        within(dialog).getByRole("button", {
          name: last ? page.remove("Second Film") : "Done",
        }),
      );
      await waitFor(() => expect(dialog).not.toBeVisible());
      const button = within(
        await (last ? strip(page) : header(page)),
      ).getByRole("button", add);
      await waitFor(() => expect(button).toHaveFocus());
    });
  }
}

it("keeps picker focus when an add goes to Later and closes to the strip", async () => {
  pickerServer([catalogue()]);
  const user = visit(watchlist);
  const original = within(await emptyActions(watchlist)).getByRole(
    "button",
    add,
  );
  const { dialog } = await search(user, original);
  const heading = screen.getByRole("heading", { name: "Watchlist", level: 1 });
  let headingFocused = false;
  heading.addEventListener("focus", () => {
    headingFocused = true;
  });
  await user.click(
    await within(dialog).findByRole("button", {
      name: "Add to watchlist, New Film",
    }),
  );
  const replacement = within(await strip(watchlist)).getByRole("button", add);
  const later = screen.getByRole("region", { name: "Rest of your watchlist" });
  expect(
    await within(later).findByRole("article", { name: "New Film" }),
  ).toBeVisible();
  expect(headingFocused).toBe(false);
  expect(
    within(dialog).getByRole("button", { name: "Add to Next Up, New Film" }),
  ).toHaveFocus();
  expect(original).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(replacement).toHaveFocus();
});

it("closes the same picker to the empty message when Undo removes the last film", async () => {
  const { controls } = pickerServer([catalogue()]);
  const user = visit(watchlist);
  const { dialog, input } = await search(
    user,
    within(await emptyActions(watchlist)).getByRole("button", add),
  );
  await user.click(
    await within(dialog).findByRole("button", {
      name: "Add to Next Up, New Film",
    }),
  );
  const rankedButton = within(await header(watchlist)).getByRole("button", add);
  const read = gate();
  onTestFinished(read.release);
  controls.beforeList = () => read.wait;
  await user.click(await screen.findByRole("button", { name: "Undo" }));
  await user.click(input);
  expect(input).toHaveFocus();
  read.release();

  const replacement = within(await emptyActions(watchlist)).getByRole(
    "button",
    add,
  );
  expect(rankedButton).not.toBeInTheDocument();
  expect(dialog).toBeVisible();
  expect(input).toHaveFocus();
  expect(input).toHaveValue("New Film");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(replacement).toHaveFocus();
});

for (const pool of [true, false]) {
  it(`focuses the ${pool ? "strip" : "page heading"} when the last Next Up card is removed from the watchlist`, async () => {
    pickerServer([
      ...ranked(watchlist).slice(0, 1),
      ...(pool ? [film(2, "Pool Film", watchlist.pool)] : []),
    ]);
    const user = visit(watchlist);
    const card = await screen.findByRole("article", { name: "First Film" });
    const headerButton = within(await header(watchlist)).getByRole(
      "button",
      add,
    );
    await user.click(
      within(card).getByRole("button", { name: "Actions for First Film" }),
    );
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Watchlist" }),
    );
    const target = pool
      ? within(await strip(watchlist)).getByRole("button", add)
      : await screen.findByRole("heading", { name: "Watchlist", level: 1 });
    if (!pool) await screen.findByText(watchlist.empty);
    await waitFor(() => expect(headerButton).not.toBeInTheDocument());
    await waitFor(() => expect(target).toHaveFocus());
  });
}

async function openWithScrollableRow(page: Page) {
  // Each scrollport gives the row one 184px card and a 200px stride.
  const rowWidth = page === watchlist ? 184 : 246;
  const items = [
    ...ranked(page),
    film(3, "Third Film", page.ranked),
    film(4, "Fourth Film", page.pool),
    film(5, "Fifth Film", page.pool),
    film(6, "New Film"),
  ];
  const api = pickerServer(items);
  const user = visit(page, rowWidth);
  const region = await screen.findByRole("region", { name: page.list });
  const addButton = within(region).getByRole("button", add);
  const row = within(region).getByRole("list");
  vi.spyOn(row, "clientWidth", "get").mockReturnValue(rowWidth);
  vi.spyOn(row, "scrollTo").mockImplementation(
    (options: ScrollToOptions | number) => {
      if (typeof options !== "object") return;
      const end =
        within(row).getAllByRole("listitem").length * 200 - 16 - rowWidth;
      row.scrollLeft = Math.max(0, Math.min(options.left ?? 0, end));
      fireEvent.scroll(row);
    },
  );
  const picker = await openPicker(user, addButton);
  return { ...api, ...picker, addButton, user, row };
}

for (const close of ["Escape", "outside click", "trigger", "Done"] as const) {
  it(`reveals the last film added when the picker closes by ${close}`, async () => {
    const page = close === "Done" ? library : watchlist;
    const { user, dialog, input, addButton, patches, moves, row } =
      await openWithScrollableRow(page);
    for (const [title, position] of [
      ["Fourth Film", 4],
      ["Fifth Film", 5],
    ] as const) {
      await user.click(
        await within(dialog).findByRole("button", {
          name: `Add to ${page.list}, ${title}`,
        }),
      );
      if (page === watchlist) {
        const place = await within(dialog).findByRole("textbox", {
          name: `Place of ${title} in Next Up`,
        });
        await waitFor(() => expect(place).toHaveValue(String(position)));
      } else {
        expect(
          await within(dialog).findByText(`In Favorites at #${position}`),
        ).toBeVisible();
      }
    }
    if (page === watchlist) {
      const place = within(dialog).getByRole("textbox", {
        name: "Place of Fifth Film in Next Up",
      });
      await user.clear(place);
      await user.type(place, "3{Enter}");
      await waitFor(() =>
        expect(moves).toEqual([{ list: "next_up", position: 3 }]),
      );
    }
    const mark =
      page === watchlist
        ? { user_next_up: true }
        : { user_favorite: true, press: true };
    expect(patches).toEqual([
      { id: 4, ...mark },
      { id: 5, ...mark },
    ]);
    await user.type(input, "New Film");
    expect(await within(dialog).findByText("New Film")).toBeVisible();
    expect(row.scrollLeft).toBe(0);
    if (close === "Escape") await user.keyboard("{Escape}");
    if (close === "outside click")
      await user.click(
        screen.getByRole("heading", { name: page.name, level: 1 }),
      );
    if (close === "trigger") await user.click(addButton);
    if (close === "Done")
      await user.click(within(dialog).getByRole("button", { name: "Done" }));

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(addButton).toHaveFocus();
    await waitFor(() =>
      expect(row.scrollLeft).toBe(page === watchlist ? 400 : 738),
    );
    const lastAdded = within(row)
      .getAllByRole("listitem")
      .find((item) =>
        within(item).queryByRole("article", { name: "Fifth Film" }),
      );
    if (!lastAdded) throw new Error("Missing the last added film");
    const bounds = lastAdded.getBoundingClientRect();
    expect(bounds.left).toBeGreaterThanOrEqual(
      row.getBoundingClientRect().left,
    );
    expect(bounds.right).toBeLessThanOrEqual(row.getBoundingClientRect().right);
  });
}

for (const action of [
  "no add",
  "watchlist only",
  "undo",
  "removed from the list",
] as const) {
  it(`leaves the row where it is after closing the picker with ${action}`, async () => {
    const { user, dialog, input, addButton, patches, controls, row } =
      await openWithScrollableRow(watchlist);
    if (action === "watchlist only") {
      await user.type(input, "New Film");
      await user.click(
        await within(dialog).findByRole("button", {
          name: "Add to watchlist, New Film",
        }),
      );
      await waitFor(() =>
        expect(patches).toEqual([{ id: 6, user_on_watchlist: true }]),
      );
      expect(
        await within(dialog).findByText("On your watchlist"),
      ).toBeVisible();
    }
    if (action === "undo" || action === "removed from the list") {
      await user.click(
        await within(dialog).findByRole("button", {
          name: "Add to Next Up, Fourth Film",
        }),
      );
      expect(
        await within(dialog).findByRole("textbox", {
          name: "Place of Fourth Film in Next Up",
        }),
      ).toHaveValue("4");
      if (action === "undo") {
        await user.click(await screen.findByRole("button", { name: "Undo" }));
        await waitFor(() =>
          expect(patches).toEqual([
            { id: 4, user_next_up: true },
            { id: 4, user_next_up: false, undo: true },
          ]),
        );
      } else {
        controls.omitId = 4;
        // A place write refreshes the row with the list's current membership.
        const place = within(dialog).getByRole("textbox", {
          name: "Place of Fourth Film in Next Up",
        });
        await user.clear(place);
        await user.type(place, "3{Enter}");
      }
      expect(
        await within(dialog).findByRole("button", {
          name: "Add to Next Up, Fourth Film",
        }),
      ).toBeVisible();
    }

    await user.click(input);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(addButton).toHaveFocus();
    await act(async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    });
    expect(row.scrollLeft).toBe(0);
  });
}

it("reveals a film whose add finishes after the picker closes", async () => {
  const { user, dialog, addButton, patches, controls, row } =
    await openWithScrollableRow(watchlist);
  const save = gate();
  onTestFinished(save.release);
  controls.beforeSave = () => save.wait;
  await user.click(
    await within(dialog).findByRole("button", {
      name: "Add to Next Up, Fourth Film",
    }),
  );
  await waitFor(() => expect(patches).toEqual([{ id: 4, user_next_up: true }]));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(addButton).toHaveFocus();
  expect(row.scrollLeft).toBe(0);
  save.release();
  await waitFor(() => expect(row.scrollLeft).toBe(600));
});
