import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, onTestFinished } from "vitest";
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

function visit({ Component, path, width }: Page) {
  mockViewport(width, 800);
  supplyListGeometry({ x: width - 16, y: 800 });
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
