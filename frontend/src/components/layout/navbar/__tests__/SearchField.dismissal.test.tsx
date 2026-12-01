import { act, createEvent, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw/http";
import { beforeEach, expect, it } from "vitest";
import { movieSuggestionsQuery } from "@/lib/queries";
import { clearBrowserAuth } from "@tests/helpers/auth";
import {
  aliens,
  compositionSignals,
  deliverSuggestions,
  elsewhere,
  expectClosed,
  expectHighlight,
  expectOpen,
  holdSuggestions,
  keyDown,
  renderField,
  searchButton,
  searchField,
  suggestionRow,
} from "./SearchField.helpers";

beforeEach(clearBrowserAuth);

it.each([
  "Escape",
  "Enter",
  "Search button",
  "Tab",
  "outside press",
  "blur without a target",
])("stays closed when films arrive after %s while waiting", async (action) => {
  const held = holdSuggestions("al");
  const user = userEvent.setup();
  const client = renderField();
  const input = searchField();
  try {
    await user.type(input, "al");
    await held.requested;
    expectClosed();
    if (action === "Escape") {
      expect(keyDown(input, "Escape").defaultPrevented).toBe(false);
      expect(input).toHaveFocus();
    } else if (action === "Enter" || action === "Search button") {
      if (action === "Enter") await user.keyboard("{Enter}");
      // A button can be activated without moving focus to it.
      else fireEvent.click(searchButton());
      expect(screen.getByLabelText("Location")).toHaveTextContent(
        /^\/search\?query=al$/,
      );
      expect(screen.getByLabelText("Submissions")).toHaveTextContent("1");
      expect(input).toHaveFocus();
    } else if (action === "Tab") {
      await user.tab();
      expect(searchButton()).toHaveFocus();
    } else if (action === "outside press") {
      fireEvent.pointerDown(elsewhere());
      expect(input).toHaveFocus();
    } else {
      act(() => input.blur());
      expect(document.body).toHaveFocus();
    }
    await deliverSuggestions(client, "al", held);
    expectClosed();
  } finally {
    held.release();
  }
});

const searches = [
  "Enter",
  "Search button activation",
  "last row click",
  "last row tap",
  "Enter on the highlighted last row",
];

it.each([
  "Escape",
  ...searches,
  "Tab to Search",
  "outside focus",
  "outside press",
  "focus after a blur without a target",
])(
  "closes an open list on %s and stays closed through the next answer",
  async (action) => {
    const first = holdSuggestions("al");
    const next = holdSuggestions("ali", HttpResponse.json([aliens]));
    const user = userEvent.setup();
    const client = renderField();
    const input = searchField();
    try {
      await user.type(input, "al");
      await first.requested;
      first.release();
      await expectOpen();
      await user.keyboard("i");
      await next.requested;
      const list = await expectOpen();
      if (action === "Escape") {
        expect(keyDown(input, "Escape").defaultPrevented).toBe(true);
        expect(input).toHaveFocus();
      } else if (searches.includes(action)) {
        const last = suggestionRow(list, 'Search for "ali"');
        if (action === "Enter") await user.keyboard("{Enter}");
        else if (action === "Search button activation")
          fireEvent.click(searchButton());
        else if (action === "last row click") await user.click(last);
        else if (action === "last row tap")
          await user.pointer({ keys: "[TouchA]", target: last });
        else {
          await user.keyboard("{ArrowUp}");
          expectHighlight(list, 'Search for "ali"');
          await user.keyboard("{Enter}");
        }
        expect(screen.getByLabelText("Location")).toHaveTextContent(
          /^\/search\?query=ali$/,
        );
        expect(screen.getByLabelText("Submissions")).toHaveTextContent("1");
        expect(input).toHaveFocus();
      } else if (action === "Tab to Search") {
        await user.tab();
        expect(searchButton()).toHaveFocus();
      } else if (action === "outside press") {
        fireEvent.pointerDown(elsewhere());
        expect(input).toHaveFocus();
      } else {
        if (action === "focus after a blur without a target") {
          act(() => input.blur());
          expect(document.body).toHaveFocus();
          await expectOpen();
        }
        act(() => elsewhere().focus());
        expect(elsewhere()).toHaveFocus();
      }
      expectClosed();
      await deliverSuggestions(client, "ali", next);
      expectClosed();
    } finally {
      first.release();
      next.release();
    }
  },
);

it.each([
  ["Elsewhere", false],
  ["Search films", true],
] as const)(
  "reopens only if focus returns to the field after the last film disappears (focus: %s)",
  async (focus, reopens) => {
    const first = holdSuggestions("al");
    const empty = holdSuggestions("ali", HttpResponse.json([]));
    const user = userEvent.setup();
    const client = renderField();
    const input = searchField();
    let replacement: ReturnType<typeof holdSuggestions> | undefined;
    try {
      await user.type(input, "al");
      await first.requested;
      first.release();
      await expectOpen();
      await user.keyboard("i");
      await empty.requested;
      act(() => input.blur());
      expect(document.body).toHaveFocus();
      await expectOpen();
      await deliverSuggestions(client, "ali", empty);
      expectClosed();

      const destination = focus === "Elsewhere" ? elsewhere() : input;
      act(() => destination.focus());
      expect(destination).toHaveFocus();
      replacement = holdSuggestions("ali", HttpResponse.json([aliens]));
      void client.invalidateQueries(movieSuggestionsQuery("ali"));
      await replacement.requested;
      await deliverSuggestions(client, "ali", replacement);

      if (reopens) await expectOpen("Aliens (1986)");
      else expectClosed();
      expect(destination).toHaveFocus();
    } finally {
      first.release();
      empty.release();
      replacement?.release();
    }
  },
);

it("keeps the open list and field focus on a press in the list", async () => {
  const held = holdSuggestions("al");
  const user = userEvent.setup();
  renderField();
  const input = searchField();
  try {
    await user.type(input, "al");
    await held.requested;
    held.release();
    const list = await expectOpen();
    const row = suggestionRow(list, "Alien 1979");
    // A cancelled pointerdown stops WebKit sending the click a tap makes.
    const pointer = createEvent.pointerDown(row);
    fireEvent(row, pointer);
    expect(pointer.defaultPrevented).toBe(false);
    const mouse = createEvent.mouseDown(row);
    fireEvent(row, mouse);
    expect(mouse.defaultPrevented).toBe(true);
    expect(input).toHaveFocus();
    await expectOpen();
  } finally {
    held.release();
  }
});

it("handles Escape only while closing an open list", async () => {
  const held = holdSuggestions("al");
  const user = userEvent.setup();
  renderField();
  const input = searchField();
  try {
    await user.type(input, "al");
    await held.requested;
    held.release();
    await expectOpen();
    expect(keyDown(input, "Escape").defaultPrevented).toBe(true);
    expect(input).toHaveFocus();
    expectClosed();
    expect(keyDown(input, "Escape").defaultPrevented).toBe(false);
    expectClosed();
  } finally {
    held.release();
  }
});

it.each([
  { key: "Enter", open: true },
  { key: "Escape", open: true },
  { key: "ArrowDown", open: true },
  { key: "ArrowUp", open: true },
  { key: "ArrowDown", open: false },
  { key: "ArrowUp", open: false },
])(
  "leaves composing $key alone with films (open: $open)",
  async ({ key, open }) => {
    const held = holdSuggestions("al");
    const user = userEvent.setup();
    renderField();
    const input = searchField();
    try {
      await user.type(input, "al");
      await held.requested;
      held.release();
      await expectOpen();
      if (!open) {
        await user.keyboard("{Escape}");
        expectClosed();
      }
      for (const signal of compositionSignals) {
        expect(keyDown(input, key, signal).defaultPrevented).toBe(false);
        if (open) expectHighlight(await expectOpen());
        else expectClosed();
        expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/$/);
        expect(screen.getByLabelText("Submissions")).toHaveTextContent("0");
        expect(input).toHaveFocus();
      }
    } finally {
      held.release();
    }
  },
);

it.each(["Enter", "Escape"])(
  "leaves composing %s alone while films are pending",
  async (key) => {
    const held = holdSuggestions("al");
    const user = userEvent.setup();
    const client = renderField();
    const input = searchField();
    try {
      await user.type(input, "al");
      await held.requested;
      expectClosed();
      for (const signal of compositionSignals) {
        expect(keyDown(input, key, signal).defaultPrevented).toBe(false);
        expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/$/);
        expect(screen.getByLabelText("Submissions")).toHaveTextContent("0");
      }
      await deliverSuggestions(client, "al", held);
      await expectOpen();
      expect(input).toHaveFocus();
    } finally {
      held.release();
    }
  },
);
