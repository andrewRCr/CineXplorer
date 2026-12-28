import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  clearFilmOpening,
  readFilmOpening,
} from "@/components/navigation/filmOpeningNote";
import { clearBrowserAuth } from "@tests/helpers/auth";
import {
  alien,
  aliens,
  deliverSuggestions,
  expectClosed,
  expectHighlight,
  expectOpen,
  holdSuggestions,
  renderField,
  searchField,
  suggestionRow,
} from "./SearchField.helpers";

beforeEach(clearBrowserAuth);
afterEach(() => {
  clearFilmOpening(alien.tmdb_id);
  clearFilmOpening(aliens.tmdb_id);
});

const results = "/search?query=al%20%26%20co";
const movie = "/movie/2?from=search&query=al%20%26%20co";
const text = "  al & co  ";

it.each(["Enter", "click", "tap"])(
  "opens the chosen film with %s",
  async (method) => {
    const held = holdSuggestions("al & co", HttpResponse.json([alien, aliens]));
    const user = userEvent.setup();
    renderField();
    const input = searchField();
    try {
      await user.type(input, text);
      await held.requested;
      held.release();
      const list = await expectOpen();
      expectHighlight(list);
      const row = suggestionRow(list, "Aliens 1986");
      if (method === "Enter")
        await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
      else if (method === "click") await user.click(row);
      else await user.pointer({ keys: "[TouchA]", target: row });

      expect(screen.getByLabelText("Location").textContent).toBe(movie);
      expect(screen.getByLabelText("Submissions")).toHaveTextContent(/^1$/);
      expect(input).toHaveValue("");
      expect(input).toHaveFocus();
      expectClosed();
      expect(readFilmOpening(aliens.tmdb_id)).toStrictEqual({
        tmdb_id: aliens.tmdb_id,
        title: aliens.title,
        poster_path: aliens.poster_path,
      });
      const back = screen.getByRole("link", { name: "Back to Results" });
      expect(back).toHaveAttribute("href", results);
      await user.click(back);
      expect(screen.getByLabelText("Location").textContent).toBe(results);
    } finally {
      held.release();
    }
  },
);

it.each(["unhighlighted Enter", "highlighted Enter", "click", "tap"])(
  "opens the results with %s and keeps the field text and focus",
  async (method) => {
    const held = holdSuggestions("al & co");
    const user = userEvent.setup();
    renderField();
    const input = searchField();
    try {
      await user.type(input, text);
      await held.requested;
      held.release();
      const list = await expectOpen();
      expectHighlight(list);
      if (method === "unhighlighted Enter") {
        await user.keyboard("{Enter}");
      } else {
        const last = suggestionRow(list, "Search for “al & co”");
        if (method === "highlighted Enter") {
          await user.keyboard("{ArrowUp}");
          expectHighlight(list, "Search for “al & co”");
          await user.keyboard("{Enter}");
        } else if (method === "click") await user.click(last);
        else await user.pointer({ keys: "[TouchA]", target: last });
      }

      expect(screen.getByLabelText("Location").textContent).toBe(results);
      expect(screen.getByLabelText("Submissions")).toHaveTextContent(/^1$/);
      expect(input).toHaveValue(text);
      expect(input).toHaveFocus();
      expectClosed();
    } finally {
      held.release();
    }
  },
);

it.each([
  {
    press: "click",
    row: "Alien 1979",
    keys: "{ArrowDown}",
    highlighted: "Aliens 1986",
    location: `/movie/${alien.tmdb_id}?from=search&query=al`,
  },
  {
    press: "tap",
    row: "Alien 1979",
    keys: "{ArrowDown}{ArrowDown}",
    highlighted: "Aliens 1986",
    location: `/movie/${alien.tmdb_id}?from=search&query=al`,
  },
  {
    press: "click",
    row: "Alien 1979",
    keys: "{ArrowUp}",
    highlighted: "Search for “al”",
    location: `/movie/${alien.tmdb_id}?from=search&query=al`,
  },
  {
    press: "tap",
    row: "Alien 1979",
    keys: "{ArrowUp}",
    highlighted: "Search for “al”",
    location: `/movie/${alien.tmdb_id}?from=search&query=al`,
  },
  {
    press: "click",
    row: "Search for “al”",
    keys: "{ArrowUp}",
    highlighted: "Aliens 1986",
    location: "/search?query=al",
  },
  {
    press: "tap",
    row: "Search for “al”",
    keys: "{ArrowDown}{ArrowDown}",
    highlighted: "Aliens 1986",
    location: "/search?query=al",
  },
])(
  "a $press on $row opens it while the keyboard highlights $highlighted",
  async ({ press, row: name, keys, highlighted, location }) => {
    const held = holdSuggestions("al", HttpResponse.json([alien, aliens]));
    const user = userEvent.setup();
    renderField();
    try {
      await user.type(searchField(), "al");
      await held.requested;
      held.release();
      const list = await expectOpen();
      const row = suggestionRow(list, name);
      if (press === "click") {
        // the pointer rests on the row it will press while the keys move the highlight away
        await user.hover(row);
        expectHighlight(list, name);
      }
      await user.keyboard(keys);
      expectHighlight(list, highlighted);

      await user.pointer({
        keys: press === "click" ? "[MouseLeft]" : "[TouchA]",
        target: row,
      });

      expect(screen.getByLabelText("Location").textContent).toBe(location);
      expect(screen.getByLabelText("Submissions")).toHaveTextContent(/^1$/);
    } finally {
      held.release();
    }
  },
);

it.each(["Enter", "click", "tap"])(
  "stays closed after choosing a film with %s while fresh films are pending",
  async (method) => {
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
      const row = suggestionRow(list, "Alien 1979");
      if (method === "Enter") await user.keyboard("{ArrowDown}{Enter}");
      else if (method === "click") await user.click(row);
      else await user.pointer({ keys: "[TouchA]", target: row });
      expect(screen.getByLabelText("Location").textContent).toBe(
        `/movie/${alien.tmdb_id}?from=search&query=ali`,
      );
      expect(screen.getByLabelText("Submissions")).toHaveTextContent(/^1$/);
      expect(input).toHaveValue("");
      expect(input).toHaveFocus();
      expectClosed();
      await deliverSuggestions(client, "ali", next);
      expectClosed();
    } finally {
      first.release();
      next.release();
    }
  },
);
