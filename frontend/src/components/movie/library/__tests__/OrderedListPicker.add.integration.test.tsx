import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { expect, it, onTestFinished } from "vitest";
import { apiBaseUrl } from "@/config/baseUrls";
import { gate } from "@tests/helpers/web-locks";
import { createMockMoviePage } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import {
  action,
  film,
  pickerServer,
  pickerSetup,
  renderPicker,
  row,
} from "./orderedListPickerTestSupport";

pickerSetup();

const nextUp = "Add to Next Up";
const watchlist = "Add to watchlist";
const favorites = "Add to Favorites";

async function showSearch(list?: Parameters<typeof renderPicker>[0]) {
  const view = renderPicker(list);
  const { input, dialog } = await view.open();
  await view.user.type(input, "Blue");
  await within(dialog).findByRole("heading", { name: "Films" });
  return { ...view, input, dialog };
}

it("keeps the added row in the own-film results as the next eligible film arrives and clears it on text change", async () => {
  const films = Array.from({ length: 11 }, (_, index) =>
    film(index + 1, `Film ${index + 1}`, { user_on_watchlist: true }),
  );
  const { controls, libraryRequests, patches, moves } = pickerServer(films);
  const save = gate();
  const read = gate();
  onTestFinished(save.release);
  onTestFinished(read.release);
  controls.beforeSave = () => save.wait;
  const { user, open } = renderPicker();
  const { input, dialog } = await open();
  await within(dialog).findByText("Film 10");
  const original = within(dialog).getAllByRole("listitem");
  controls.beforeList = () => read.wait;

  await user.click(action(nextUp, "Film 4"));
  await waitFor(() => expect(patches).toEqual([{ id: 4, user_next_up: true }]));
  const added = row("Film 4").getByText("Added to Next Up");
  expect(added).toHaveFocus();
  save.release();
  expect(await within(dialog).findByText("Film 11")).toBeVisible();
  expect(
    libraryRequests.filter((params) => params.includes("sort=place")),
  ).toHaveLength(2);
  expect(within(dialog).getAllByRole("listitem").slice(0, 10)).toEqual(
    original,
  );
  expect(added).toBeVisible();
  read.release();
  const place = await within(dialog).findByRole("textbox", {
    name: "Place of Film 4 in Next Up",
  });
  expect(place).toHaveValue("1");
  await user.tab();
  expect(place).toHaveFocus();
  expect(await within(dialog).findByText("In Next Up at")).toBeVisible();
  expect(moves).toEqual([]);

  await user.type(input, "x");
  expect(within(dialog).queryByText("Film 4")).not.toBeInTheDocument();
  expect(within(dialog).getByText("Film 11")).toBeVisible();
});

it("moves a newly added film by number on Enter and blur and discards an Escape draft", async () => {
  const { moves } = pickerServer();
  const { user, dialog, input } = await showSearch();
  await user.click(action(nextUp, "Blue New"));
  const place = await within(dialog).findByRole("textbox", {
    name: "Place of Blue New in Next Up",
  });
  expect(place).toHaveValue("2");
  await user.clear(place);
  await user.type(place, "1{Enter}");
  await waitFor(() =>
    expect(moves).toEqual([{ list: "next_up", position: 1 }]),
  );
  await user.clear(place);
  await user.type(place, "2");
  await user.click(input);
  await waitFor(() =>
    expect(moves).toEqual([
      { list: "next_up", position: 1 },
      { list: "next_up", position: 2 },
    ]),
  );
  await user.clear(place);
  await user.type(place, "1{Escape}");
  expect(place).toHaveValue("2");
  expect(dialog).toBeVisible();
});

it("offers the add again when the refreshed list lacks the film", async () => {
  const { controls } = pickerServer();
  const listRead = gate();
  onTestFinished(listRead.release);
  const { user, input, dialog, open } = await showSearch();
  controls.omitId = 3;
  controls.beforeList = () => listRead.wait;
  await user.click(action(nextUp, "Blue New"));
  expect(row("Blue New").getByText("Added to Next Up")).toBeVisible();
  listRead.release();
  expect(
    await screen.findByRole("button", { name: "Add to Next Up, Blue New" }),
  ).toBeVisible();
  await user.click(input);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  const reopened = await open();
  await user.type(reopened.input, "Blue");
  expect(
    await within(reopened.dialog).findByRole("button", {
      name: "Add to Next Up, Blue New",
    }),
  ).toBeVisible();
});

it("reads the list after saving even when the first ordered response is still pending", async () => {
  const { controls, libraryRequests } = pickerServer();
  const initialRead = gate();
  onTestFinished(initialRead.release);
  controls.beforeList = () => initialRead.wait;

  const { user } = await showSearch();
  expect(row("Blue Ranked").getByText("In Next Up")).toBeVisible();
  controls.beforeList = async () => {};
  await user.click(action(nextUp, "Blue New"));
  expect(
    await row("Blue New").findByRole("textbox", {
      name: "Place of Blue New in Next Up",
    }),
  ).toHaveValue("2");
  expect(
    libraryRequests.filter((params) => params.includes("sort=place")),
  ).toHaveLength(2);
  initialRead.release();
});

const pickerLists = [
  {
    list: "next_up",
    name: "Next Up",
    known: "Blue Ranked",
    patch: { user_next_up: true },
    filter: "next_up=true",
  },
  {
    list: "favorites",
    name: "Favorites",
    known: "Blue Favorite",
    patch: { user_favorite: true, press: true },
    filter: "favorite=true",
  },
] as const;

it.each(pickerLists)(
  "keeps a newly added film in $name with Retry when its refresh fails",
  async ({ list, name, known, patch, filter }) => {
    const { controls, libraryRequests, patches } = pickerServer();
    const { user } = await showSearch(list);
    expect(await row(known).findByText(`In ${name} at #1`)).toBeVisible();
    controls.failList = true;
    await user.click(action(`Add to ${name}`, "Blue New"));
    expect(
      await row("Blue New").findByText(`Couldn't load ${name}.`),
    ).toBeVisible();
    expect(row("Blue New").getByText(`In ${name}`)).toBeVisible();
    expect(row("Blue New").queryByRole("textbox")).not.toBeInTheDocument();
    controls.failList = false;
    await user.click(row("Blue New").getByRole("button", { name: "Retry" }));
    if (list === "next_up") {
      expect(
        await row("Blue New").findByRole("textbox", {
          name: "Place of Blue New in Next Up",
        }),
      ).toHaveValue("2");
    } else {
      expect(
        await row("Blue New").findByText("In Favorites at #2"),
      ).toBeVisible();
    }
    expect(patches).toEqual([{ id: 3, ...patch }]);
    expect(
      libraryRequests.filter(
        (params) => params.includes("sort=place") && params.includes(filter),
      ),
    ).toHaveLength(3);
  },
);

it("keeps a listed film in Next Up with Retry after a later read fails", async () => {
  const { controls, libraryRequests, patches } = pickerServer([
    film(2, "Blue Ranked", { user_on_watchlist: true, user_next_up: true }),
    film(3, "Blue New"),
  ]);
  server.use(
    http.get(`${apiBaseUrl}/movies/search`, () =>
      HttpResponse.json(
        createMockMoviePage([
          film(2, "Blue Ranked", {
            user_on_watchlist: true,
            user_next_up: false,
          }),
          film(3, "Blue New"),
        ]),
      ),
    ),
  );
  const { user } = await showSearch();
  expect(await row("Blue Ranked").findByText("In Next Up at #1")).toBeVisible();

  controls.failList = true;
  await user.click(action(nextUp, "Blue New"));
  await row("Blue New").findByText("Couldn't load Next Up.");
  expect(
    row("Blue Ranked").queryByRole("button", {
      name: "Add to Next Up, Blue Ranked",
    }),
  ).not.toBeInTheDocument();
  expect(row("Blue Ranked").getByText("In Next Up")).toBeVisible();
  expect(row("Blue Ranked").getByText("Couldn't load Next Up.")).toBeVisible();

  controls.failList = false;
  await user.click(row("Blue Ranked").getByRole("button", { name: "Retry" }));
  expect(await row("Blue Ranked").findByText("In Next Up at #1")).toBeVisible();
  expect(
    libraryRequests.filter((params) => params.includes("sort=place")),
  ).toHaveLength(3);
  expect(patches).toEqual([{ id: 3, user_next_up: true }]);
});

it("presses Favorites, focuses the row's line and shows its number after the read", async () => {
  const { controls, patches } = pickerServer();
  const read = gate();
  onTestFinished(read.release);
  const { user, open } = renderPicker("favorites");
  const { input, dialog } = await open();
  await user.type(input, "Blue");
  await within(dialog).findByRole("heading", { name: "Films" });
  controls.beforeList = () => read.wait;
  await user.click(action(favorites, "Blue Pool"));
  expect(row("Blue Pool").getByText("Added to Favorites")).toHaveFocus();
  await waitFor(() =>
    expect(patches).toEqual([{ id: 1, user_favorite: true, press: true }]),
  );
  read.release();
  expect(await row("Blue Pool").findByText("In Favorites at #2")).toHaveFocus();
  expect(row("Blue Pool").queryByRole("button")).not.toBeInTheDocument();
});

it("shows the pool after a watchlist save, moves focus to its remaining add, and remembers the save over cached search", async () => {
  const { patches, searchRequests } = pickerServer();
  const { user, input, open } = await showSearch();
  await user.click(action(watchlist, "Blue New"));
  expect(action(nextUp, "Blue New")).toHaveFocus();
  expect(await row("Blue New").findByText("On your watchlist")).toBeVisible();
  const confirmation = await screen.findByRole("button", { name: "Undo" });
  await waitFor(() => expect(confirmation).toBeVisible());
  expect(patches).toEqual([{ id: 3, user_on_watchlist: true }]);
  await user.click(input);
  await user.keyboard("{Escape}");
  const reopened = await open();
  await user.type(reopened.input, "Blue");
  await within(reopened.dialog).findByRole("heading", { name: "Films" });
  expect(action(nextUp, "Blue New")).toBeVisible();
  expect(
    row("Blue New").queryByRole("button", {
      name: "Add to watchlist, Blue New",
    }),
  ).not.toBeInTheDocument();
  expect(searchRequests).toEqual(["Blue"]);
});

it.each([
  {
    width: 768,
    name: nextUp,
    joined: "Added to Next Up",
    saved: { user_next_up: true },
    reversed: { user_next_up: false, user_on_watchlist: false },
  },
  {
    width: 767,
    name: watchlist,
    joined: "Added to watchlist",
    saved: { user_on_watchlist: true },
    reversed: { user_on_watchlist: false },
  },
])(
  "keeps the picker open for the save's only toast and its Undo at $width px",
  async ({ width, name, joined, saved, reversed }) => {
    const { patches } = pickerServer();
    const { user, open } = renderPicker("next_up", width);
    const { input, dialog } = await open();
    await user.type(input, "Blue");
    await within(dialog).findByRole("heading", { name: "Films" });
    await user.click(action(name, "Blue New"));
    const undo = await screen.findByRole("button", { name: "Undo" });
    await waitFor(() => expect(undo).toBeVisible());
    if (name === nextUp)
      expect(await row("Blue New").findByRole("textbox")).toHaveValue("2");
    else expect(row("Blue New").getByText("On your watchlist")).toBeVisible();
    const notifications = within(
      screen.getByRole("region", { name: /Notifications, bottom-end/ }),
    );
    expect(notifications.getAllByRole("status")).toHaveLength(1);
    expect(notifications.getByText(joined)).toBeVisible();

    await user.click(undo);
    await waitFor(() =>
      expect(patches).toEqual([
        { id: 3, ...saved },
        { id: 3, ...reversed, undo: true },
      ]),
    );
    expect(dialog).toBeVisible();
    expect(
      await within(dialog).findByRole("button", { name: `${name}, Blue New` }),
    ).toBeVisible();
  },
);

it("shows the full-list refusal and offers the add again without losing row focus", async () => {
  const { controls } = pickerServer();
  controls.full = true;
  const { user, dialog } = await showSearch();
  await user.click(action(nextUp, "Blue New"));
  const message = await screen.findByText("Next Up holds up to 100 films.");
  await waitFor(() => expect(message).toBeVisible());
  expect(action(nextUp, "Blue New")).toBeVisible();
  expect(dialog).toBeVisible();
  expect(action(nextUp, "Blue New")).toHaveFocus();
});
