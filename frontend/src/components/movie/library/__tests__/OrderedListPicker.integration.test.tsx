import { onlineManager } from "@tanstack/react-query";
import { orderedListPickerSearchQuery } from "@/lib/queries";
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
const addButton = (name = "Next Up") =>
  screen.getByRole("button", { name: `Add a film to ${name}` });
const option = (name: RegExp) => screen.findByRole("option", { name });

it("waits for Down to open the focused field and read the visitor's watchlist", async () => {
  const { libraryRequests, searchRequests } = pickerServer();
  const { user } = renderPicker(undefined, true);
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

it.each([
  { method: "click", key: "", ownFilm: /Blue Pool/ },
  { method: "Enter", key: "{Enter}", ownFilm: /Blue Pool/ },
  { method: "Space", key: " ", ownFilm: /Blue Pool/ },
])(
  "opens Next Up on $method and focuses the field during activation",
  async ({ key, ownFilm }) => {
    pickerServer();
    const { user } = renderPicker();
    const button = addButton();
    let activeDuringClick: Element | null = null;
    const captureFocus = () => {
      // eslint-disable-next-line testing-library/no-node-access -- Observe focus before the click event ends.
      activeDuringClick = document.activeElement;
    };
    document.addEventListener("click", captureFocus, { once: true });
    onTestFinished(() => document.removeEventListener("click", captureFocus));
    if (key) {
      await user.tab();
      expect(button).toHaveFocus();
      await user.keyboard(key);
    } else {
      await user.click(button);
    }
    expect(activeDuringClick).toBe(field());
    expect(field()).toHaveFocus();
    expect(await option(ownFilm)).toBeVisible();
  },
);

it("closes to the button when Tab leaves an empty field", async () => {
  pickerServer();
  const { user } = renderPicker();
  await user.click(addButton());
  await option(/Blue Pool/);
  await user.tab();
  expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
  expect(addButton()).toBeVisible();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

it("keeps the text and closes the choices when Tab leaves the field", async () => {
  pickerServer();
  const { user } = renderPicker();
  await user.click(addButton());
  await user.keyboard("Bl");
  await option(/Blue Pool/);
  await user.tab();
  expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
  expect(field()).toHaveValue("Bl");
  await waitFor(() =>
    expect(field()).toHaveAttribute("aria-expanded", "false"),
  );
});

it("opens on click and searches from two characters with marks and one choice per film", async () => {
  const { searchRequests, patches } = pickerServer();
  const { user } = renderPicker();
  await user.click(addButton());
  const input = field();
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
  await user.click(addButton("Favorites"));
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
  await user.click(addButton("Favorites"));
  await user.keyboard("Bl");
  expect(await option(/Blue Seen.*Watched/)).toBeVisible();
  expect(screen.queryByText(watchedNotice)).not.toBeInTheDocument();
});

it("opens on typing and shows search progress and the no-match message", async () => {
  const { controls, searchRequests } = pickerServer([]);
  const search = gate();
  onTestFinished(search.release);
  controls.beforeSearch = () => search.wait;
  const { user } = renderPicker(undefined, true);
  await user.tab();
  expect(field()).toHaveAttribute("aria-expanded", "false");
  await user.keyboard("Ze");
  await waitFor(() => expect(searchRequests).toEqual(["Ze"]));
  expect(screen.getByText("Searching…")).toBeVisible();
  search.release();
  expect(await screen.findByText('No films match "Ze".')).toBeVisible();
});

it("keeps searching without offering the previous choices while offline", async () => {
  const { searchRequests } = pickerServer([
    film(1, "Alpha Film"),
    film(2, "Zebra Film"),
  ]);
  const { user, client } = renderPicker();
  await user.click(addButton());
  const input = field();
  await user.type(input, "Alpha");
  expect(await option(/Alpha Film/)).toBeVisible();
  onTestFinished(() => act(() => onlineManager.setOnline(true)));
  act(() => onlineManager.setOnline(false));
  await user.clear(input);
  await user.type(input, "Zebra");
  await waitFor(() =>
    expect(
      client.getQueryState(orderedListPickerSearchQuery("Zebra").queryKey)
        ?.fetchStatus,
    ).toBe("paused"),
  );
  expect(searchRequests).toEqual(["Alpha"]);
  expect(
    screen.queryByRole("option", { name: /Alpha Film/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("Searching…")).toBeVisible();
  act(() => onlineManager.setOnline(true));
  expect(await option(/Zebra Film/)).toBeVisible();
});

it("closes choices, clears text and returns focus to the button without its tooltip on successive Escapes", async () => {
  pickerServer();
  const { user } = renderPicker();
  await user.click(addButton());
  const input = field();
  await user.keyboard("Bl");
  expect(await option(/Blue Pool/)).toBeVisible();
  await user.keyboard("{Escape}");
  expect(input).toHaveAttribute("aria-expanded", "false");
  expect(input).toHaveValue("Bl");
  expect(input).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(input).toHaveValue("");
  expect(input).toHaveAttribute("aria-expanded", "false");
  await user.keyboard("{Escape}");
  expect(addButton()).toHaveFocus();
  expect(addButton()).not.toHaveAccessibleDescription();
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  await user.tab();
  await user.tab({ shift: true });
  expect(addButton()).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toBeVisible();
});

it("retries a failed film read by keyboard from the field", async () => {
  const { controls } = pickerServer();
  controls.failCandidates = true;
  const { user } = renderPicker();
  await user.click(addButton());
  const input = field();
  expect(await screen.findByText("Couldn't load these films.")).toBeVisible();
  expect(await option(/Retry/)).toBeVisible();
  controls.failCandidates = false;
  await user.keyboard("{ArrowDown}{Enter}");
  expect(await option(/Blue Pool/)).toBeVisible();
  expect(input).toHaveFocus();
});
