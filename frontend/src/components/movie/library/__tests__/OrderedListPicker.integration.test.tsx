import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { gate } from "@tests/helpers/web-locks";
import {
  action,
  film,
  pickerServer,
  pickerSetup,
  renderPicker,
  row,
} from "./orderedListPickerTestSupport";

pickerSetup();

it("mounts no panel and sends no requests until opened", async () => {
  const { libraryRequests, searchRequests } = pickerServer();
  const { open } = renderPicker();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 350));
  });
  expect(
    screen.queryByRole("dialog", { hidden: true }),
  ).not.toBeInTheDocument();
  expect(libraryRequests).toEqual([]);
  expect(searchRequests).toEqual([]);
  await open();
  expect(await screen.findByText("Blue Pool")).toBeVisible();
  expect(libraryRequests).toContainEqual(
    expect.arrayContaining([
      "watchlist=true",
      "next_up=false",
      "sort=added",
      "page_size=10",
    ]),
  );
});

it("offers both saves off the watchlist, one in the pool and none in Next Up", async () => {
  pickerServer();
  const { user, open } = renderPicker();
  const { dialog, input } = await open();
  expect(input).toHaveAttribute("placeholder", "Search any film");
  expect(
    await within(dialog).findByRole("heading", {
      name: "Recently added to your watchlist",
    }),
  ).toBeVisible();
  await user.type(input, "Blue");
  expect(
    await within(dialog).findByRole("heading", { name: "Films" }),
  ).toBeVisible();
  expect(within(dialog).getByRole("list")).toBeVisible();
  for (const role of ["combobox", "listbox", "option"])
    expect(within(dialog).queryByRole(role)).not.toBeInTheDocument();

  expect(row("Blue New").getAllByRole("button")).toEqual([
    action("Add to watchlist", "Blue New"),
    action("Add to Next Up", "Blue New"),
  ]);
  expect(row("Blue Pool").getByText("On your watchlist")).toBeVisible();
  expect(row("Blue Pool").getAllByRole("button")).toEqual([
    action("Add to Next Up", "Blue Pool"),
  ]);
  expect(row("Blue Ranked").getByText("In Next Up at #1")).toBeVisible();
  expect(row("Blue Ranked").queryByRole("button")).not.toBeInTheDocument();
  expect(row("Blue Seen").getByText("Watched")).toBeVisible();
  expect(row("Blue New").getByText("2024")).toBeVisible();
});

it("omits the watchlist status under its own heading", async () => {
  pickerServer();
  const { open } = renderPicker();
  const { dialog } = await open();
  expect(
    await within(dialog).findByRole("heading", {
      name: "Recently added to your watchlist",
    }),
  ).toBeVisible();
  expect(
    row("Blue Pool").queryByText("On your watchlist"),
  ).not.toBeInTheDocument();
  expect(action("Add to Next Up", "Blue Pool")).toBeVisible();
});

const watchedNotice =
  "Adding a film you haven't watched marks it watched and takes it off your watchlist.";

it("omits watched under the highest rated heading", async () => {
  pickerServer();
  const { open } = renderPicker("favorites");
  const { dialog } = await open();
  expect(
    await within(dialog).findByRole("heading", { name: "Your highest rated" }),
  ).toBeVisible();
  expect(row("Blue Seen").queryByText("Watched")).not.toBeInTheDocument();
  expect(within(dialog).queryByText(watchedNotice)).not.toBeInTheDocument();
});

it("shows the watched notice once above mixed search results", async () => {
  pickerServer();
  const { user, open } = renderPicker("favorites");
  const { dialog, input } = await open();
  await user.type(input, "Blue");
  expect(
    await within(dialog).findByRole("heading", { name: "Films" }),
  ).toBeVisible();
  expect(row("Blue Favorite").getByText("In Favorites at #1")).toBeVisible();
  expect(row("Blue Favorite").queryByRole("button")).not.toBeInTheDocument();
  expect(row("Blue Seen").getByText("Watched")).toBeVisible();
  const notice = within(dialog).getByText(watchedNotice);
  expect(notice).toBeVisible();
  const list = within(dialog).getByRole("list");
  expect(
    notice.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    within(list).queryByText(/Adding marks it watched/),
  ).not.toBeInTheDocument();
  expect(action("Add to Favorites", "Blue Pool")).toBeVisible();
});

it("omits the watched notice in search when every result is watched", async () => {
  pickerServer([film(4, "Blue Seen", { user_watched: true })]);
  const { user, open } = renderPicker("favorites");
  const { dialog, input } = await open();
  await user.type(input, "Blue");
  expect(
    await within(dialog).findByRole("heading", { name: "Films" }),
  ).toBeVisible();
  expect(row("Blue Seen").getByText("Watched")).toBeVisible();
  expect(within(dialog).queryByText(watchedNotice)).not.toBeInTheDocument();
});

it.each([
  { refresh: "succeeds", fails: false },
  { refresh: "fails", fails: true },
])(
  "removes the watched notice after the last unwatched result joins Favorites and the refresh $refresh",
  async ({ fails }) => {
    const { controls, patches } = pickerServer([film(3, "Blue New")]);
    const { user, open } = renderPicker("favorites");
    const { dialog, input } = await open();
    await user.type(input, "Blue");
    expect(await within(dialog).findByText(watchedNotice)).toBeVisible();
    controls.failList = fails;
    await user.click(action("Add to Favorites", "Blue New"));
    expect(
      await row("Blue New").findByText(
        fails ? "In Favorites" : "In Favorites at #1",
      ),
    ).toBeVisible();
    if (fails)
      expect(
        row("Blue New").getByRole("button", { name: "Retry" }),
      ).toBeVisible();
    expect(within(dialog).queryByText(watchedNotice)).not.toBeInTheDocument();
    expect(patches).toEqual([{ id: 3, user_favorite: true, press: true }]);
  },
);

it("shows search progress and the no-match message without an empty own-films heading", async () => {
  const { controls, searchRequests } = pickerServer([]);
  const search = gate();
  onTestFinished(search.release);
  controls.beforeSearch = () => search.wait;
  const { user, open } = renderPicker();
  const { dialog, input } = await open();
  expect(
    within(dialog).queryByRole("heading", {
      name: "Recently added to your watchlist",
    }),
  ).not.toBeInTheDocument();
  await user.type(input, "Ze");
  await waitFor(() => expect(searchRequests).toEqual(["Ze"]));
  expect(within(dialog).getByText("Searching…")).toBeVisible();
  search.release();
  expect(await within(dialog).findByText('No films match "Ze".')).toBeVisible();
});

it("retries a failed film read and shows the recovered films", async () => {
  const { controls } = pickerServer();
  controls.failCandidates = true;
  const { user, open } = renderPicker();
  const { dialog } = await open();
  expect(
    await within(dialog).findByText("Couldn't load these films."),
  ).toBeVisible();
  controls.failCandidates = false;
  await user.click(within(dialog).getByRole("button", { name: "Retry" }));
  expect(await within(dialog).findByText("Blue Pool")).toBeVisible();
});

it("dismisses the desktop dropdown on an outside press or Escape and clears the search", async () => {
  pickerServer();
  const { user, open } = renderPicker();
  const trigger = screen.getByRole("button", { name: "Add a film" });
  const { dialog, input } = await open();
  expect(dialog).toHaveAttribute("data-scope", "popover");
  expect(
    within(dialog).queryByRole("button", { name: "Done" }),
  ).not.toBeInTheDocument();
  await user.type(input, "Blue");
  await user.click(screen.getByRole("button", { name: "Outside" }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  expect((await open()).input).toHaveValue("");
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(trigger).toHaveFocus();
});

it("opens full screen below md and returns focus after Done or Escape", async () => {
  pickerServer();
  const { user, open } = renderPicker("next_up", 767);
  const trigger = screen.getByRole("button", { name: "Add a film" });
  const { dialog } = await open();
  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(within(dialog).getByText("Add a film")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  await open();
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(trigger).toHaveFocus();
});

it.each([768, 767])(
  "stays open and returns focus to a replacement button at %i px",
  async (width) => {
    pickerServer();
    const { user, open, replaceButton } = renderPicker("next_up", width);
    const original = screen.getByRole("button", { name: "Add a film" });
    const { dialog, input } = await open();
    await user.type(input, "B");
    // eslint-disable-next-line testing-library/no-node-access -- The popup's measured position lives on its positioner.
    const positioner = dialog.parentElement;
    if (width === 768)
      await waitFor(() =>
        expect(positioner?.style.getPropertyValue("--y")).toBe("80px"),
      );
    replaceButton();
    if (width === 768)
      await waitFor(() =>
        expect(positioner?.style.getPropertyValue("--y")).toBe("180px"),
      );
    expect(dialog).toBeVisible();
    expect(input).toHaveValue("B");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    const replacement = screen.getByRole("button", { name: "Add a film" });
    expect(replacement).not.toBe(original);
    expect(replacement).toHaveFocus();
  },
);
