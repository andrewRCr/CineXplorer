import { useRef, useState } from "react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import type { BrowseParamsChange } from "@/types/browseTypes";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import FilterChoices from "@/components/movie/browse/FilterChoices";
import FilterPopover from "@/components/movie/browse/FilterPopover";

function FilterBar() {
  const [open, setOpen] = useState<"year" | "rating" | null>(null);
  const [params, setParams] = useState(DEFAULT_BROWSE_PARAMS);
  const [openedFilm, setOpenedFilm] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const change = (change: BrowseParamsChange) =>
    setParams((latest) => ({
      ...latest,
      ...(typeof change === "function" ? change(latest) : change),
    }));

  return (
    <>
      <div ref={controls}>
        {(["year", "rating"] as const).map((filter) => {
          const name = filter === "year" ? "Year" : "Rating";
          return (
            <FilterPopover
              key={filter}
              name={name}
              width={filter === "year" ? 32.5 : 22.5}
              active={false}
              open={open === filter}
              onOpenChange={(next) =>
                setOpen((current) =>
                  next ? filter : current === filter ? null : current,
                )
              }
              controls={controls}
              words={name}
            >
              <FilterChoices
                filter={filter}
                browseParams={params}
                onChange={change}
                layout="grid"
              />
            </FilterPopover>
          );
        })}
      </div>
      <button onClick={() => setOpenedFilm(true)}>Open film</button>
      <p>Film catalogue</p>
      {openedFilm && <h1>Film details</h1>}
    </>
  );
}

const yearButton = () => screen.getByRole("button", { name: "Year" });
const ratingButton = () => screen.getByRole("button", { name: "Rating" });
const filmButton = () => screen.getByRole("button", { name: "Open film" });

async function openYear() {
  const user = userEvent.setup();
  render(<FilterBar />);
  await user.click(yearButton());
  const dialog = await screen.findByRole("dialog");
  return { user, dialog };
}

const tap = (user: ReturnType<typeof userEvent.setup>, target: Element) =>
  user.pointer({ keys: "[TouchA]", target });

it("names the pop-up for its filter", async () => {
  const { dialog } = await openYear();
  expect(dialog).toHaveAccessibleName("Year");
});

it("focuses the first choice when opened from the keyboard", async () => {
  const user = userEvent.setup();
  render(<FilterBar />);
  await user.tab();
  expect(yearButton()).toHaveFocus();
  await user.keyboard("{Enter}");
  const firstChoice = within(await screen.findByRole("dialog")).getByRole(
    "button",
    { name: String(new Date().getFullYear()) },
  );
  await waitFor(() => expect(firstChoice).toHaveFocus());
});

it("closes with Escape and returns focus to its control", async () => {
  const { user, dialog } = await openYear();
  await user.click(within(dialog).getByRole("button", { name: "1990s" }));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(yearButton()).toHaveFocus());
});

it("tabs through the last choice to the next control and leaves focus there", async () => {
  const { user, dialog } = await openYear();
  const lastChoice = within(dialog).getByRole("combobox", { name: "To year" });
  await user.click(
    within(dialog).getByRole("button", {
      name: String(new Date().getFullYear()),
    }),
  );
  for (const choice of within(dialog).getAllByRole("button").slice(1)) {
    await user.tab();
    expect(choice).toHaveFocus();
  }
  await user.tab();
  expect(
    within(dialog).getByRole("combobox", { name: "From year" }),
  ).toHaveFocus();
  await user.tab();
  expect(lastChoice).toHaveFocus();
  await user.tab();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(ratingButton()).toHaveFocus();
});

it("lets an outside mouse click open a film and keep focus", async () => {
  const { user, dialog } = await openYear();
  await user.click(within(dialog).getByRole("button", { name: "1990s" }));
  await user.click(filmButton());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("heading", { name: "Film details" })).toBeVisible();
  expect(filmButton()).toHaveFocus();
});

it("returns focus to the filter after a click with nowhere to take focus", async () => {
  const { user, dialog } = await openYear();
  await user.click(within(dialog).getByRole("button", { name: "1990s" }));
  await user.click(screen.getByText("Film catalogue"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(yearButton()).toHaveFocus());
});

it("consumes a tap outside the bar so it closes the pop-up without opening a film", async () => {
  const { user, dialog } = await openYear();
  await user.click(within(dialog).getByRole("button", { name: "1990s" }));
  await tap(user, filmButton());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.queryByRole("heading", { name: "Film details" })).toBeNull();
  await waitFor(() => expect(yearButton()).toHaveFocus());
  await tap(user, filmButton());
  expect(screen.getByRole("heading", { name: "Film details" })).toBeVisible();
});

it("keeps the pop-up open while a finger scrolls outside it", async () => {
  const { user, dialog } = await openYear();
  const target = filmButton();
  // a browser that takes the finger for a scroll cancels its pointer, and sends no click
  await user.pointer({ keys: "[TouchA>]", target });
  fireEvent.pointerCancel(target, { pointerType: "touch" });
  expect(dialog).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Film details" })).toBeNull();
});

it.each(["click", "tap"] as const)(
  "opens the second filter with a %s and moves focus into it",
  async (press) => {
    const { user, dialog } = await openYear();
    if (press === "tap") await tap(user, ratingButton());
    else await user.click(ratingButton());
    await waitFor(() => expect(dialog).not.toBeVisible());
    const rating = await screen.findByRole("dialog");
    expect(screen.getAllByRole("dialog")).toEqual([rating]);
    await waitFor(() =>
      expect(within(rating).getByRole("button", { name: "5+" })).toHaveFocus(),
    );
  },
);

it("closes the pop-up with a tap on its own control", async () => {
  const { user, dialog } = await openYear();
  await user.click(within(dialog).getByRole("button", { name: "1990s" }));
  await tap(user, yearButton());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(yearButton()).toHaveFocus();
});

it.each(["From", "To"])(
  "keeps the pop-up open for a choice, Escape and a press inside the %s list",
  async (end) => {
    const { user, dialog } = await openYear();
    const name = `${end} year`;
    const trigger = within(dialog).getByRole("combobox", { name });
    const openList = async () => {
      await user.click(trigger);
      const list = await within(dialog).findByRole("listbox", { name });
      await waitFor(() => expect(list).toHaveFocus());
      return list;
    };

    const list = await openList();
    await tap(user, list);
    expect(list).toBeVisible();
    expect(dialog).toBeVisible();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(list).not.toBeVisible());
    expect(dialog).toBeVisible();
    await waitFor(() => expect(trigger).toHaveFocus());

    const reopened = await openList();
    await user.click(within(reopened).getByRole("option", { name: "2005" }));
    await waitFor(() => expect(reopened).not.toBeVisible());
    expect(dialog).toBeVisible();
    expect(trigger).toHaveTextContent("2005");
  },
);
