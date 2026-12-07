import { act, fireEvent, screen, within } from "@testing-library/react";
import { Box } from "@chakra-ui/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SearchField from "@/components/layout/navbar/SearchField";
import { movieSuggestionsQuery } from "@/lib/queries";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { render } from "@tests/helpers/test-renderer";
import {
  expectResolvedColor,
  resolveTokenColor,
  resolveTokenStyle,
  styleSystem,
} from "@tests/helpers/theme-styles";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import {
  advance,
  alien,
  aliens,
  elsewhere,
  expectClosed,
  expectHighlight,
  expectOpen,
  holdSuggestions,
  receiveWithFakeTimers,
  renderField,
  renderWithAnnouncements,
  searchButton,
  searchField,
} from "./SearchField.helpers";

beforeEach(clearBrowserAuth);
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps the search label and ID and disables browser autocomplete", () => {
  renderField();
  const input = searchField();
  expect(input.id).not.toBe("");
  expect(
    screen.getByText("Search films", { selector: "label" }),
  ).toHaveAttribute("for", input.id);
  expect(input).toHaveAttribute("aria-autocomplete", "list");
  expect(input).toHaveAttribute("autocomplete", "off");
});

it("shows films in answer order followed by the trimmed search text", async () => {
  const held = holdSuggestions("al", HttpResponse.json([aliens, alien]));
  const user = userEvent.setup();
  renderField();
  try {
    await user.type(searchField(), "  al  ");
    await held.requested;
    held.release();
    const list = await expectOpen("Aliens (1986)");
    expect(list).toHaveAccessibleName("Suggestions");
    expectHighlight(list);
    expect(
      within(list)
        .getAllByRole("option")
        .map((row) => row.textContent),
    ).toEqual(["Aliens (1986)", "Alien (1979)", 'Search for "al"']);
    expect(within(list).getAllByRole("presentation")[1]).toHaveAttribute(
      "src",
      "https://image.tmdb.org/t/p/w92/alien.jpg",
    );
  } finally {
    held.release();
  }
});

it("names film options with directors when present and links only the highlighted option", async () => {
  const held = holdSuggestions(
    "al",
    HttpResponse.json([aliens, { ...alien, directors: ["Ridley Scott"] }]),
  );
  const user = userEvent.setup();
  renderField();
  const input = searchField();
  await user.type(input, "al");
  held.release();
  const list = await expectOpen("Aliens (1986)");
  const first = within(list).getByRole("option", { name: /^Aliens 1986$/ });
  const second = within(list).getByRole("option", {
    name: /^Alien \(1979\), Ridley Scott$/,
  });
  const last = within(list).getByRole("option", { name: /^Search for "al"$/ });
  for (const row of [first, second, last])
    expect(row).toHaveAttribute("aria-selected", "false");
  expectHighlight(list);
  for (const [key, title] of [
    ["ArrowDown", "Aliens 1986"],
    ["ArrowDown", "Alien (1979), Ridley Scott"],
    ["ArrowUp", "Aliens 1986"],
    ["ArrowUp", 'Search for "al"'],
  ] as const) {
    await user.keyboard(`{${key}}`);
    expectHighlight(list, title);
  }
  await user.keyboard("{Escape}");
  expectClosed();
  expect(input).not.toHaveAttribute("aria-activedescendant");
  await user.keyboard("{ArrowDown}i");
  expectHighlight(await expectOpen("Aliens (1986)"));
});

it("keeps the list inside the search form so it hides with the field", async () => {
  const held = holdSuggestions("al");
  const user = userEvent.setup();
  renderField();
  await user.type(searchField(), "al");
  held.release();
  const list = await screen.findByRole("listbox");
  const form = screen.getByRole("search");
  expect(form).toContainElement(list);
  form.hidden = true;
  expect(list).not.toBeVisible();
});

it("uses the popover surface and gives only the highlighted row tertiary fill and on-tertiary text", async () => {
  const held = holdSuggestions("al");
  const user = userEvent.setup();
  // production palettes share colors across roles. distinguish these three in this search field.
  render(
    <Box
      css={{
        "--chakra-colors-popover": "#123456",
        "--chakra-colors-tertiary": "#89abcd",
        "--chakra-colors-on-tertiary": "#071523",
      }}
    >
      <SearchField />
    </Box>,
    { system: styleSystem },
  );
  await user.type(searchField(), "al");
  held.release();
  const list = await expectOpen();
  const film = within(list).getByRole("option", { name: "Alien 1979" });
  const search = within(list).getByRole("option", { name: 'Search for "al"' });
  const tokens = styleSystem.tokens.categoryMap.get("colors");
  if (!tokens) throw new Error("The style system must define color tokens");
  const resolvedColors = new Map<string, string>();
  for (const [name, token] of tokens) {
    if (token.extensions.cssVar) {
      resolvedColors.set(
        name,
        resolveTokenStyle(
          list,
          "background-color",
          token.extensions.cssVar.ref,
        ),
      );
    }
  }
  for (const name of ["popover", "tertiary", "on-tertiary"]) {
    const color = resolveTokenColor(
      list,
      "background-color",
      `var(--chakra-colors-${name})`,
    );
    expect(
      [...resolvedColors]
        .filter(([, value]) => value === color)
        .map(([key]) => key),
      `${name} resolves to a unique color`,
    ).toEqual([name]);
  }
  expectResolvedColor(list, "background-color", "var(--chakra-colors-popover)");
  await user.keyboard("{ArrowDown}");
  for (const [selected, other, title] of [
    [film, search, "Alien 1979"],
    [search, film, 'Search for "al"'],
  ] as const) {
    expectHighlight(list, title);
    expectResolvedColor(
      selected,
      "background-color",
      "var(--chakra-colors-tertiary)",
    );
    expectResolvedColor(selected, "color", "var(--chakra-colors-on-tertiary)");
    expect(getComputedStyle(other).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    await user.keyboard("{ArrowDown}");
  }
});

const eightFilms = (baseId: number, firstTitle: string) =>
  Array.from({ length: 8 }, (_, index) =>
    createMockMovieSuggestion({
      tmdb_id: baseId + index,
      title: index === 0 ? firstTitle : `${firstTitle} ${index}`,
      year: 1979,
    }),
  );

it.each([
  { films: [alien], message: "1 film" },
  { films: eightFilms(10, "Alien"), message: "8 films" },
])("announces $message when the list opens", async ({ films, message }) => {
  const held = holdSuggestions("al", HttpResponse.json(films));
  const { user, region } = renderWithAnnouncements();
  try {
    await user.type(searchField(), "al");
    await advance(300);
    await held.requested;
    await receiveWithFakeTimers(held, () => !!screen.queryByRole("listbox"));
    await advance(200);
    expect(region.textContent).toBe(message);
  } finally {
    held.release();
  }
});

it.each([
  ["Escape and ArrowDown", "{ArrowDown}"],
  ["an outside press and ArrowDown", "{ArrowDown}"],
  ["Escape and a trailing space", " "],
])("announces the same films again after %s", async (action, reopen) => {
  const held = holdSuggestions("al");
  const { user, region } = renderWithAnnouncements();
  const input = searchField();
  try {
    await user.type(input, "al");
    await advance(300);
    await held.requested;
    await receiveWithFakeTimers(held, () => !!screen.queryByRole("listbox"));
    await advance(200);
    expect(region.textContent).toBe("1 film");

    if (action === "an outside press and ArrowDown") {
      fireEvent.pointerDown(elsewhere());
    } else {
      await user.keyboard("{Escape}");
    }
    expectClosed();
    expect(input).toHaveFocus();
    await advance(8000);
    expect(region).toBeEmptyDOMElement();

    await user.keyboard(reopen);
    await expectOpen();
    await advance(200);
    expect(region.textContent).toBe("1 film");
  } finally {
    held.release();
  }
});

it("announces replacement films even at the same count and stays quiet for kept films", async () => {
  const first = holdSuggestions(
    "al",
    HttpResponse.json(eightFilms(10, "Alien")),
  );
  const next = holdSuggestions(
    "ali",
    HttpResponse.json(eightFilms(20, "Aliens")),
  );
  const { user, region } = renderWithAnnouncements();
  try {
    await user.type(searchField(), "al");
    await advance(300);
    await first.requested;
    await receiveWithFakeTimers(first, () => !!screen.queryByRole("listbox"));
    await advance(200);
    expect(region.textContent).toBe("8 films");
    await user.keyboard("i");
    expect(region.textContent).toBe("8 films");
    await advance(300);
    await next.requested;
    await expectOpen();
    expect(region.textContent).toBe("8 films");
    await receiveWithFakeTimers(
      next,
      () => !!screen.queryByRole("option", { name: "Aliens 1979" }),
    );
    expect(region).toBeEmptyDOMElement();
    await advance(100);
    expect(region.textContent).toBe("8 films");
  } finally {
    first.release();
    next.release();
  }
});

it.each([
  { display: "visible", message: "2 films" },
  { display: "display: none", message: "" },
  { display: "hidden attribute", message: "" },
])(
  "announces replacement films after a blur according to the list's display ($display)",
  async ({ display, message }) => {
    const first = holdSuggestions("al");
    const next = holdSuggestions("ali", HttpResponse.json([aliens, alien]));
    const { user, region } = renderWithAnnouncements();
    const input = searchField();
    try {
      await user.type(input, "al");
      await advance(300);
      await first.requested;
      await receiveWithFakeTimers(first, () => !!screen.queryByRole("listbox"));
      const list = await expectOpen();
      await advance(8000);
      expect(region).toBeEmptyDOMElement();

      await user.keyboard("i");
      await advance(300);
      await next.requested;
      const form = screen.getByRole("search");
      if (display === "display: none") form.style.display = "none";
      if (display === "hidden attribute") form.hidden = true;
      act(() => input.blur());
      expect(document.body).toHaveFocus();
      if (display === "visible") expect(list).toBeVisible();
      else expect(list).not.toBeVisible();

      await receiveWithFakeTimers(next, () => list.children.length === 3);
      await advance(200);
      expect(region.textContent).toBe(message);
    } finally {
      first.release();
      next.release();
    }
  },
);

it("does not announce films that arrive after the field loses focus", async () => {
  const held = holdSuggestions("al");
  const { client, user, region } = renderWithAnnouncements();
  try {
    await user.type(searchField(), "al");
    await advance(300);
    await held.requested;
    await user.tab();
    expect(searchButton()).toHaveFocus();
    await receiveWithFakeTimers(
      held,
      () =>
        client.getQueryState(movieSuggestionsQuery("al").queryKey)?.status ===
        "success",
    );
    await advance(200);
    expectClosed();
    expect(region).toBeEmptyDOMElement();
  } finally {
    held.release();
  }
});
