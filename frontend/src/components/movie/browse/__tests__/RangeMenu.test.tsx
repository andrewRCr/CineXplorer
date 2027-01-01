import { useState } from "react";
import { Dialog } from "@chakra-ui/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import RangeMenu from "@/components/movie/browse/RangeMenu";

function YearRange({ initialTo = "2010" }) {
  const [from, setFrom] = useState("2000");
  const [to, setTo] = useState(initialTo);
  const [changes, setChanges] = useState(0);

  return (
    <>
      <RangeMenu
        filter="year"
        end="from"
        value={from}
        other={to}
        onChange={(next) => {
          setFrom(next);
          setChanges((count) => count + 1);
        }}
      />
      <RangeMenu
        filter="year"
        end="to"
        value={to}
        other={from}
        onChange={setTo}
      />
      <output aria-label="Changes applied">{changes}</output>
    </>
  );
}

const fromYear = () => screen.getByRole("combobox", { name: "From year" });
const changes = () => screen.getByRole("status", { name: "Changes applied" });

describe("RangeMenu", () => {
  const thisYear = new Date().getFullYear();

  it.each([
    {
      end: "from" as const,
      name: "From year",
      first: thisYear,
      last: 1900,
      other: "",
    },
    {
      end: "from" as const,
      name: "From year",
      first: 2000,
      last: 1900,
      other: "2000",
    },
    {
      end: "to" as const,
      name: "To year",
      first: thisYear,
      last: 2000,
      other: "2000",
    },
  ])(
    "lists $name from $first down to $last after Any",
    async ({ end, name, first, last, other }) => {
      const user = userEvent.setup();
      render(
        <RangeMenu
          filter="year"
          end={end}
          value=""
          other={other}
          onChange={() => {}}
        />,
      );
      await user.click(screen.getByRole("combobox", { name }));
      const list = await screen.findByRole("listbox", { name });
      expect(
        within(list)
          .getAllByRole("option")
          .map((option) => option.textContent),
      ).toEqual([
        "Any",
        ...Array.from({ length: first - last + 1 }, (_, index) =>
          String(first - index),
        ),
      ]);
    },
  );

  it.each([
    {
      end: "from" as const,
      name: "From rating",
      first: 10,
      last: 0,
      other: "",
    },
    {
      end: "from" as const,
      name: "From rating",
      first: 7,
      last: 0,
      other: "7.3",
    },
    {
      end: "to" as const,
      name: "To rating",
      first: 10,
      last: 7.5,
      other: "7.3",
    },
  ])(
    "lists $name by halves from $first down to $last after Any",
    async ({ end, name, first, last, other }) => {
      const user = userEvent.setup();
      render(
        <RangeMenu
          filter="rating"
          end={end}
          value=""
          other={other}
          onChange={() => {}}
        />,
      );
      await user.click(screen.getByRole("combobox", { name }));
      const list = await screen.findByRole("listbox", { name });
      expect(
        within(list)
          .getAllByRole("option")
          .map((option) => option.textContent),
      ).toEqual([
        "Any",
        ...Array.from({ length: (first - last) * 2 + 1 }, (_, index) =>
          String(first - index / 2),
        ),
      ]);
    },
  );

  it.each([
    {
      filter: "year" as const,
      end: "to" as const,
      name: "To year",
      value: "2029",
      other: "2020",
      next: String(Math.min(thisYear, 2028)),
    },
    {
      filter: "rating" as const,
      end: "from" as const,
      name: "From rating",
      value: "7.3",
      other: "9",
      next: "7",
    },
  ])(
    "shows the current $value in descending order",
    async ({ filter, end, name, value, other, next }) => {
      const user = userEvent.setup();
      render(
        <RangeMenu
          filter={filter}
          end={end}
          value={value}
          other={other}
          onChange={() => {}}
        />,
      );
      const trigger = screen.getByRole("combobox", { name });
      await user.click(trigger);
      const list = await screen.findByRole("listbox", { name });
      const current = within(list).getByRole("option", {
        name: value,
        selected: true,
      });
      const options = within(list).getAllByRole("option");
      expect(options[options.indexOf(current) + 1]).toHaveAccessibleName(next);
      expect(trigger).toHaveTextContent(value);
    },
  );

  it("draws a list's choices only while that list is open", async () => {
    const user = userEvent.setup();
    const drawn = () => screen.queryAllByRole("option", { hidden: true });
    render(<YearRange />);
    expect(drawn()).toHaveLength(0);

    await user.click(fromYear());
    const list = await screen.findByRole("listbox", { name: "From year" });
    expect(drawn()).toEqual(within(list).getAllByRole("option"));

    await user.keyboard("{Escape}");
    await waitFor(() => expect(drawn()).toHaveLength(0));
  });

  it("clears only its own end with Any", async () => {
    const user = userEvent.setup();
    render(<YearRange />);
    await user.click(fromYear());
    await user.click(await screen.findByRole("option", { name: "Any" }));
    expect(fromYear()).toHaveTextContent("Any");
    expect(screen.getByRole("combobox", { name: "To year" })).toHaveTextContent(
      "2010",
    );
    expect(changes()).toHaveTextContent(/^1$/);
  });

  it.each(["{Enter}", " ", "{ArrowUp}", "{ArrowDown}"])(
    "opens with %j and keeps the applied year",
    async (key) => {
      const user = userEvent.setup();
      render(<YearRange />);
      await user.tab();
      expect(fromYear()).toHaveFocus();
      await user.keyboard(key);
      expect(
        await screen.findByRole("listbox", { name: "From year" }),
      ).toBeVisible();
      expect(fromYear()).toHaveTextContent("2000");
      expect(changes()).toHaveTextContent(/^0$/);
    },
  );

  it.each(["{Home}", "{End}", "{ArrowLeft}", "{ArrowRight}"])(
    "ignores %s while closed",
    async (key) => {
      const user = userEvent.setup();
      render(<YearRange />);
      await user.tab();
      expect(fromYear()).toHaveFocus();
      await user.keyboard(key);
      expect(
        screen.queryByRole("listbox", { name: "From year" }),
      ).not.toBeInTheDocument();
      expect(fromYear()).toHaveTextContent("2000");
      expect(changes()).toHaveTextContent(/^0$/);
    },
  );

  it.each([
    ["finds a year whose digits come most of a second apart", 900, "1987"],
    // each digit then starts again, and neither 9, 8 nor 7 starts a year, so 1 keeps its first match
    ["starts again after a longer pause", 1100, "1999"],
  ])("%s", async (_, pause, marked) => {
    render(<YearRange />);
    const press = (element: HTMLElement, index: number) => {
      const event = createEvent.keyDown(element, { key: "1987"[index] });
      Object.defineProperty(event, "timeStamp", {
        value: 5000 + index * pause,
      });
      fireEvent(element, event);
    };
    press(fromYear(), 0);
    const list = await screen.findByRole("listbox", { name: "From year" });
    await waitFor(() => expect(list).toHaveFocus());
    await act(async () => {
      for (const index of [1, 2, 3]) press(list, index);
      await Promise.resolve();
    });
    expect(within(list).getByRole("option", { name: marked })).toHaveAttribute(
      "data-highlighted",
    );
    expect(changes()).toHaveTextContent(/^0$/);
  });

  it("carries the opening digit into typeahead and applies only the chosen match", async () => {
    const user = userEvent.setup();
    render(<YearRange />);
    await user.tab();
    await user.keyboard("2005");
    const list = await screen.findByRole("listbox", { name: "From year" });
    expect(list).toHaveFocus();
    const match = within(list).getByRole("option", {
      name: "2005",
      selected: false,
    });
    expect(list).toHaveAttribute("aria-activedescendant", match.id);
    expect(fromYear()).toHaveTextContent("2000");
    expect(changes()).toHaveTextContent(/^0$/);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(list).not.toBeVisible());
    expect(fromYear()).toHaveTextContent("2005");
    expect(changes()).toHaveTextContent(/^1$/);
  });

  it("starts afresh with what is typed after its list was closed", async () => {
    const user = userEvent.setup();
    // with no end, 2020 is offered too, which "20" and then "20" would find
    render(<YearRange initialTo="" />);
    await user.tab();
    await user.keyboard("20");
    const first = await screen.findByRole("listbox", { name: "From year" });
    await waitFor(() => expect(first).toHaveFocus());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(fromYear()).toHaveFocus());
    await user.keyboard("2005");
    const list = await screen.findByRole("listbox", { name: "From year" });
    expect(within(list).getByRole("option", { name: "2005" })).toHaveAttribute(
      "data-highlighted",
    );
    await user.keyboard("{Enter}");
    await waitFor(() => expect(fromYear()).toHaveTextContent("2005"));
    expect(changes()).toHaveTextContent(/^1$/);
  });

  it.each(["Escape", "a choice"])(
    "closes just the list with %s inside a dialog",
    async (action) => {
      const user = userEvent.setup();
      render(
        <Dialog.Root defaultOpen>
          <Dialog.Positioner>
            <Dialog.Content>
              <Dialog.Title>Filters</Dialog.Title>
              <Dialog.Body>
                <YearRange />
              </Dialog.Body>
            </Dialog.Content>
          </Dialog.Positioner>
        </Dialog.Root>,
      );
      const dialog = await screen.findByRole("dialog", { name: "Filters" });
      await user.click(
        within(dialog).getByRole("combobox", { name: "From year" }),
      );
      const list = await within(dialog).findByRole("listbox", {
        name: "From year",
      });
      await waitFor(() => expect(list).toHaveFocus());
      if (action === "Escape") await user.keyboard("{Escape}");
      else await user.click(within(list).getByRole("option", { name: "2005" }));
      await waitFor(() => expect(list).not.toBeVisible());
      expect(dialog).toBeVisible();
      await waitFor(() => expect(fromYear()).toHaveFocus());
      expect(fromYear()).toHaveTextContent(
        action === "Escape" ? "2000" : "2005",
      );
    },
  );
});
