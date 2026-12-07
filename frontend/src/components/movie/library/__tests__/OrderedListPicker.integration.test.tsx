import { act, screen, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { gate } from "@tests/helpers/web-locks";
import {
  film,
  pickerServer,
  pickerSetup,
  renderPicker,
} from "./orderedListPickerTestSupport";

pickerSetup();

const field = (name = "Next Up") =>
  screen.getByRole("combobox", { name: `Add a film to ${name}` });
const option = (name: RegExp) => screen.findByRole("option", { name });

it("waits for Down to open the focused field and read the visitor's watchlist", async () => {
  const { libraryRequests, searchRequests } = pickerServer();
  const { user } = renderPicker();
  const input = field();
  expect(input).toHaveAttribute("placeholder", "Search for a film");
  await user.tab();
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute("aria-expanded", "false");
  await waitFor(() =>
    expect(libraryRequests).toEqual([expect.arrayContaining(["sort=place"])]),
  );
  expect(searchRequests).toEqual([]);

  await user.keyboard("{ArrowDown}");
  expect(await option(/Blue Pool/)).toBeVisible();
  expect(screen.getByText("Recently added to your watchlist")).toBeVisible();
  expect(libraryRequests).toContainEqual(
    expect.arrayContaining([
      "watchlist=true",
      "next_up=false",
      "sort=added",
      "page_size=10",
    ]),
  );
});

it("opens on click and searches from two characters with marks and one choice per film", async () => {
  const { searchRequests, patches } = pickerServer();
  const { user } = renderPicker();
  const input = field();
  await user.click(input);
  expect(await option(/Blue Pool/)).toBeVisible();
  expect(screen.queryByText("On your watchlist")).not.toBeInTheDocument();
  await user.keyboard("B");
  expect(searchRequests).toEqual([]);
  await user.keyboard("l");
  expect(await option(/Blue New/)).toBeVisible();
  expect(searchRequests).toEqual(["Bl"]);
  expect(screen.getByText("Films", { exact: true })).toBeVisible();
  expect(await option(/Blue Pool.*On your watchlist/)).toBeVisible();
  expect(await option(/Blue Seen.*Watched/)).toBeVisible();
  const ranked = await option(/Blue Ranked.*In Next Up at #1/);
  expect(ranked).toHaveAttribute("aria-disabled", "true");
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(input).toHaveAttribute(
    "aria-activedescendant",
    (await option(/Blue New/)).id,
  );
  expect(input).toHaveAttribute("aria-expanded", "true");
  expect(patches).toEqual([]);
});

const watchedNotice =
  "Adding a film you haven't watched marks it watched and takes it off your watchlist.";

it("shows highest rated own films and one notice above unwatched search choices", async () => {
  pickerServer();
  const { user } = renderPicker("favorites");
  const input = field("Favorites");
  await user.click(input);
  expect(await option(/Blue Seen/)).toBeVisible();
  expect(screen.getByText("Your highest rated")).toBeVisible();
  expect(screen.queryByText("Watched")).not.toBeInTheDocument();
  expect(screen.queryByText(watchedNotice)).not.toBeInTheDocument();

  await user.keyboard("Bl");
  expect(await option(/Blue Favorite.*In Favorites at #1/)).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expect(await option(/Blue Seen.*Watched/)).toBeVisible();
  const notice = screen.getByText(watchedNotice);
  const first = await option(/Blue Pool/);
  expect(
    notice.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it("omits the watched notice in search when every result is watched", async () => {
  pickerServer([film(4, "Blue Seen", { user_watched: true })]);
  const { user } = renderPicker("favorites");
  await user.type(field("Favorites"), "Bl");
  expect(await option(/Blue Seen.*Watched/)).toBeVisible();
  expect(screen.queryByText(watchedNotice)).not.toBeInTheDocument();
});

it("opens on typing and shows search progress and the no-match message", async () => {
  const { controls, searchRequests } = pickerServer([]);
  const search = gate();
  onTestFinished(search.release);
  controls.beforeSearch = () => search.wait;
  const { user } = renderPicker();
  await user.tab();
  expect(field()).toHaveAttribute("aria-expanded", "false");
  await user.keyboard("Ze");
  await waitFor(() => expect(searchRequests).toEqual(["Ze"]));
  expect(screen.getByText("Searching…")).toBeVisible();
  search.release();
  expect(await screen.findByText('No films match "Ze".')).toBeVisible();
});

it("keeps the text on the first Escape, clears it on the second and closes on Tab", async () => {
  pickerServer();
  const { user } = renderPicker();
  const input = field();
  await user.type(input, "Bl");
  expect(await option(/Blue Pool/)).toBeVisible();
  await user.keyboard("{Escape}");
  expect(input).toHaveAttribute("aria-expanded", "false");
  expect(input).toHaveValue("Bl");
  expect(input).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(input).toHaveValue("");
  expect(input).toHaveAttribute("aria-expanded", "false");
  await user.keyboard("{ArrowDown}");
  expect(await option(/Blue Pool/)).toBeVisible();
  // The combobox registers its outside-focus listener after the popup mounts.
  await act(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await user.tab();
  await waitFor(() => expect(input).toHaveAttribute("aria-expanded", "false"));
  expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
});

it("retries a failed film read by keyboard from the field", async () => {
  const { controls } = pickerServer();
  controls.failCandidates = true;
  const { user } = renderPicker();
  const input = field();
  await user.click(input);
  expect(await screen.findByText("Couldn't load these films.")).toBeVisible();
  expect(await option(/Retry/)).toBeVisible();
  controls.failCandidates = false;
  await user.keyboard("{ArrowDown}{Enter}");
  expect(await option(/Blue Pool/)).toBeVisible();
  expect(input).toHaveFocus();
});
