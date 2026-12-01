import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw/http";
import { beforeEach, expect, it } from "vitest";
import { movieSuggestionsQuery } from "@/lib/queries";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { expectForcedColorsOutline } from "@tests/helpers/theme-styles";
import {
  alien,
  aliens,
  compositionSignals,
  deliverSuggestions,
  expectClosed,
  expectHighlight,
  expectOpen,
  holdSuggestions,
  keyDown,
  renderField,
  searchField,
  suggestionRow,
  suggestionRows,
} from "./SearchField.helpers";

beforeEach(clearBrowserAuth);

const films = () => HttpResponse.json([alien, aliens]);
const firstTitle = "Alien 1979";
const secondTitle = "Aliens 1986";
const searchTitle = 'Search for "al"';

it("draws an inset outline only around the keyboard-highlighted suggestion in forced colors", async () => {
  holdSuggestions("al", films()).release();
  const user = userEvent.setup();
  renderField();
  await user.type(searchField(), "al");
  const list = await expectOpen();
  await user.keyboard("{ArrowDown}");

  expectHighlight(list, firstTitle);
  expectForcedColorsOutline(
    suggestionRow(list, firstTitle),
    suggestionRow(list, secondTitle),
    suggestionRow(list, searchTitle),
  );
});

it.each([
  ["closed", "ArrowDown", [firstTitle, secondTitle, searchTitle, firstTitle]],
  ["closed", "ArrowUp", [searchTitle, secondTitle, firstTitle, searchTitle]],
  ["open", "ArrowDown", [firstTitle, secondTitle, searchTitle, firstTitle]],
  ["open", "ArrowUp", [searchTitle, secondTitle, firstTitle, searchTitle]],
] as const)(
  "%s list cycles every row with %s",
  async (initial, key, titles) => {
    const held = holdSuggestions("al", films());
    const user = userEvent.setup();
    renderField();
    const input = searchField();
    try {
      await user.type(input, "al");
      await held.requested;
      held.release();
      expectHighlight(await expectOpen());
      if (initial === "closed") {
        await user.keyboard("{Escape}");
        expectClosed();
      }
      for (const title of titles) {
        expect(keyDown(input, key).defaultPrevented).toBe(true);
        expectHighlight(await expectOpen(), title);
        expect(input).toHaveFocus();
      }
    } finally {
      held.release();
    }
  },
);

it.each([
  ["a film", firstTitle, secondTitle],
  ["the last row", searchTitle, 'Search for "ali"'],
] as const)(
  "leaves %s unselected under a resting mouse when the list opens or changes",
  async (_row, atOpen, atChange) => {
    const first = holdSuggestions("al", films());
    const next = holdSuggestions("ali", HttpResponse.json([aliens, alien]));
    const user = userEvent.setup();
    renderField();
    try {
      await user.type(searchField(), "al");
      await first.requested;
      expectClosed();
      first.release();
      const list = await expectOpen();
      function enterAtRest(title: string) {
        const input = searchField();
        const row = suggestionRow(list, title);
        const pointer = { pointerType: "mouse", relatedTarget: input };
        // A stationary mouse can receive boundary events when rows appear under it.
        fireEvent.pointerOut(input, {
          pointerType: "mouse",
          relatedTarget: row,
        });
        expectHighlight(list);
        fireEvent.pointerOver(row, pointer);
        expectHighlight(list);
        fireEvent.pointerEnter(row, pointer);
        expectHighlight(list);
        fireEvent.mouseOut(input, { relatedTarget: row });
        expectHighlight(list);
        fireEvent.mouseOver(row, { relatedTarget: input });
        expectHighlight(list);
        fireEvent.mouseEnter(row, { relatedTarget: input });
        expectHighlight(list);
        fireEvent.pointerMove(row, { pointerType: "mouse" });
        expectHighlight(list, title);
      }
      expectHighlight(list);
      enterAtRest(atOpen);
      await user.keyboard("i");
      await next.requested;
      expectHighlight(list);
      next.release();
      await expectOpen("Aliens (1986)");
      expectHighlight(list);
      enterAtRest(atChange);
    } finally {
      first.release();
      next.release();
    }
  },
);

it.each(["touch", "pen"])(
  "only mouse movement highlights each row, never %s movement",
  async (pointerType) => {
    const held = holdSuggestions("al", films());
    const user = userEvent.setup();
    renderField();
    try {
      await user.type(searchField(), "al");
      await held.requested;
      held.release();
      const list = await expectOpen();
      const titles = [firstTitle, secondTitle, searchTitle];
      for (const title of titles) {
        fireEvent.pointerMove(suggestionRow(list, title), { pointerType });
        expectHighlight(list);
      }
      for (const highlighted of titles) {
        fireEvent.pointerMove(suggestionRow(list, highlighted), {
          pointerType: "mouse",
        });
        expectHighlight(list, highlighted);
        for (const title of titles) {
          fireEvent.pointerMove(suggestionRow(list, title), { pointerType });
          expectHighlight(list, highlighted);
        }
      }
    } finally {
      held.release();
    }
  },
);

it.each(["keyboard", "mouse"])(
  "keeps the %s highlight on its film through reorder and clears it on removal",
  async (source) => {
    const first = holdSuggestions("al", films());
    const reordered = holdSuggestions(
      "ali",
      HttpResponse.json([aliens, alien]),
    );
    const user = userEvent.setup();
    const client = renderField();
    const input = searchField();
    const query = movieSuggestionsQuery("ali");
    let removed: ReturnType<typeof holdSuggestions> | undefined;
    let returned: ReturnType<typeof holdSuggestions> | undefined;
    try {
      await user.type(input, "al");
      await first.requested;
      first.release();
      await expectOpen();
      await user.keyboard("i");
      await reordered.requested;
      const list = await expectOpen();
      if (source === "keyboard") await user.keyboard("{ArrowDown}");
      else
        fireEvent.pointerMove(suggestionRow(list, firstTitle), {
          pointerType: "mouse",
        });
      expectHighlight(list, firstTitle);
      reordered.release();
      await expectOpen("Aliens (1986)");
      expect(suggestionRows(list)[1]).toBe(suggestionRow(list, firstTitle));
      expectHighlight(list, firstTitle);

      removed = holdSuggestions("ali", HttpResponse.json([aliens]));
      void client.invalidateQueries({ queryKey: query.queryKey });
      await removed.requested;
      expectHighlight(list, firstTitle);
      await deliverSuggestions(client, "ali", removed);
      expect(suggestionRows(list)).toHaveLength(2);
      expectHighlight(list);

      returned = holdSuggestions("ali", films());
      void client.invalidateQueries({ queryKey: query.queryKey });
      await returned.requested;
      returned.release();
      await expectOpen("Alien (1979)");
      expectHighlight(list);
    } finally {
      first.release();
      reordered.release();
      removed?.release();
      returned?.release();
    }
  },
);

it.each(["typing", "leaving the list"])(
  "clears the highlight on %s",
  async (action) => {
    const first = holdSuggestions("al", films());
    const next = holdSuggestions("ali", HttpResponse.json([aliens, alien]));
    const user = userEvent.setup();
    renderField();
    try {
      await user.type(searchField(), "al");
      await first.requested;
      first.release();
      const list = await expectOpen();
      const row = suggestionRow(list, firstTitle);
      const otherRow = suggestionRow(list, secondTitle);
      fireEvent.pointerMove(row, { pointerType: "mouse" });
      expectHighlight(list, firstTitle);
      if (action === "typing") {
        await user.keyboard("i");
        await next.requested;
        expectHighlight(list);
        next.release();
        await expectOpen("Aliens (1986)");
      } else {
        fireEvent.pointerOut(row, {
          pointerType: "mouse",
          relatedTarget: otherRow,
        });
        expectHighlight(list, firstTitle);
        fireEvent.pointerOut(otherRow, {
          pointerType: "mouse",
          relatedTarget: searchField(),
        });
      }
      expectHighlight(list);
      expect(searchField()).toHaveFocus();
    } finally {
      first.release();
      next.release();
    }
  },
);

it.each(["ArrowUp", "ArrowDown", "Enter"])(
  "leaves the highlight and open list alone on composing %s",
  async (key) => {
    const held = holdSuggestions("al", films());
    const user = userEvent.setup();
    renderField();
    const input = searchField();
    try {
      await user.type(input, "al");
      await held.requested;
      held.release();
      const list = await expectOpen();
      await user.keyboard("{ArrowDown}");
      for (const signal of compositionSignals) {
        const event = keyDown(input, key, signal);
        expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/$/);
        expect(screen.getByLabelText("Submissions")).toHaveTextContent("0");
        expectHighlight(list, firstTitle);
        expect(event.defaultPrevented).toBe(false);
        expect(input).toHaveFocus();
        expect(await expectOpen()).toBe(list);
      }
    } finally {
      held.release();
    }
  },
);
