import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw/http";
import { beforeEach, expect, it } from "vitest";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { expectResolvedColor } from "@tests/helpers/theme-styles";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import {
  alien,
  aliens,
  deliverSuggestions,
  expectClosed,
  expectHighlight,
  expectOpen,
  holdSuggestions,
  keyDown,
  renderField,
  searchButton,
  searchField,
} from "./SearchField.helpers";

beforeEach(clearBrowserAuth);

it.each(["Enter", "button"])(
  "submits a trimmed, encoded query with %s",
  async (method) => {
    const user = userEvent.setup();
    renderField();
    const input = screen.getByRole("combobox", { name: "Search films" });
    expect(input).toHaveAttribute("placeholder", "Search films");
    await user.type(input, "  horror & comedy  ");
    if (method === "Enter") await user.keyboard("{Enter}");
    else await user.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByLabelText("Location")).toHaveTextContent(
      "/search?query=horror%20%26%20comedy",
    );
    expect(screen.getByLabelText("Submissions")).toHaveTextContent("1");
  },
);

it("ignores a blank query on Enter and on the button", async () => {
  const user = userEvent.setup();
  renderField();
  await user.type(
    screen.getByRole("combobox", { name: "Search films" }),
    "   {Enter}",
  );
  await user.click(screen.getByRole("button", { name: "Search" }));
  expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/$/);
  expect(screen.getByLabelText("Submissions")).toHaveTextContent("0");
});

it("focuses on mount when requested", () => {
  renderField(true);
  expect(screen.getByRole("combobox", { name: "Search films" })).toHaveFocus();
});

it("marks the wrapper only while its input has keyboard focus", async () => {
  const user = userEvent.setup();
  renderField();
  const wrapper = screen.getByRole("search");
  expect(getComputedStyle(wrapper).borderWidth).toBe("1px");
  expectResolvedColor(
    wrapper,
    "border-color",
    "var(--chakra-colors-border-strong-01)",
  );
  await user.tab();
  const input = screen.getByRole("combobox", { name: "Search films" });
  expect(input).toHaveFocus();
  expectResolvedColor(wrapper, "border-color", "var(--chakra-colors-tertiary)");
  expect(getComputedStyle(input).borderStyle).toBe("none");
  expect(getComputedStyle(input).outlineStyle).toBe("none");
  await user.type(input, "film");
  await user.tab();
  const button = screen.getByRole("button", { name: "Search" });
  expect(button).toHaveFocus();
  expectResolvedColor(
    wrapper,
    "border-color",
    "var(--chakra-colors-border-strong-01)",
  );
  expectResolvedColor(button, "outline-color", "var(--chakra-colors-ring)");
});

it("shows films in answer order followed by the trimmed search text", async () => {
  const held = holdSuggestions("al", HttpResponse.json([aliens, alien]));
  const user = userEvent.setup();
  renderField();
  try {
    await user.type(searchField(), "  al  ");
    await held.requested;
    held.release();
    const list = await expectOpen("Aliens 1986");
    expectHighlight(list);
    expect(
      within(list)
        .getAllByRole("option")
        .map((row) => row.textContent),
    ).toEqual(["Aliens 1986", "Alien 1979", 'Search for "al"']);
    expect(within(list).getAllByRole("presentation")[1]).toHaveAttribute(
      "src",
      "https://image.tmdb.org/t/p/w92/alien.jpg",
    );
  } finally {
    held.release();
  }
});

it("preserves field focus and a mid-text caret on open, close and new films", async () => {
  const first = holdSuggestions("al");
  const next = holdSuggestions("ali", HttpResponse.json([aliens]));
  const user = userEvent.setup();
  const client = renderField();
  const input = searchField();
  const expectCaret = (position: number) => {
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(position);
    expect(input.selectionEnd).toBe(position);
  };
  try {
    await user.type(input, "al");
    await first.requested;
    expectClosed();
    input.setSelectionRange(1, 1);
    await deliverSuggestions(client, "al", first);
    await expectOpen();
    expectCaret(1);
    await user.keyboard("{Escape}");
    expectClosed();
    expectCaret(1);
    await user.keyboard("{ArrowDown}");
    await expectOpen();
    expectCaret(1);
    expect(keyDown(input, "Home").defaultPrevented).toBe(false);
    await user.keyboard("{Home}");
    expectCaret(0);
    expect(keyDown(input, "End").defaultPrevented).toBe(false);
    await user.keyboard("{End}");
    expectCaret(2);

    await user.keyboard("i");
    await next.requested;
    await expectOpen();
    input.setSelectionRange(1, 1);
    await deliverSuggestions(client, "ali", next);
    await expectOpen("Aliens 1986");
    expectCaret(1);
  } finally {
    first.release();
    next.release();
  }
});

it.each(["focus", "click"])(
  "does not reopen with films on %s",
  async (action) => {
    const held = holdSuggestions("al");
    const user = userEvent.setup();
    renderField();
    const input = searchField();
    try {
      await user.type(input, "al");
      await held.requested;
      held.release();
      await expectOpen();
      await user.keyboard("{Escape}");
      expectClosed();
      await user.tab();
      expect(searchButton()).toHaveFocus();
      if (action === "focus") await user.tab({ shift: true });
      else await user.click(input);
      expect(input).toHaveFocus();
      expectClosed();
    } finally {
      held.release();
    }
  },
);

it.each(["ArrowDown", "ArrowUp"])(
  "%s without films leaves the list closed when they arrive",
  async (key) => {
    const held = holdSuggestions("al");
    const user = userEvent.setup();
    const client = renderField();
    const input = searchField();
    try {
      await user.type(input, "al");
      await held.requested;
      await user.keyboard("{Escape}");
      expect(keyDown(input, key).defaultPrevented).toBe(false);
      expectClosed();
      await deliverSuggestions(client, "al", held);
      expectClosed();
    } finally {
      held.release();
    }
  },
);

it("closes below two characters even when the text matches a kept answer", async () => {
  const held = holdSuggestions("al");
  const user = userEvent.setup();
  renderField();
  try {
    await user.type(searchField(), "al");
    await held.requested;
    held.release();
    await expectOpen();
    await user.keyboard("{Backspace}");
    expect(searchField()).toHaveValue("a");
    expectClosed();
  } finally {
    held.release();
  }
});

it.each([200, 503, 429])(
  "keeps films during a related read and closes when its %s answer has no films",
  async (status) => {
    const first = holdSuggestions("al");
    const empty = holdSuggestions(
      "alz",
      status === 200
        ? HttpResponse.json([])
        : HttpResponse.json({ detail: "Unavailable" }, { status }),
    );
    const user = userEvent.setup();
    const client = renderField();
    try {
      await user.type(searchField(), "al");
      await first.requested;
      first.release();
      await expectOpen();
      await user.keyboard("z");
      await empty.requested;
      await expectOpen();
      await deliverSuggestions(
        client,
        "alz",
        empty,
        status === 200 ? "success" : "error",
      );
      expectClosed();
    } finally {
      first.release();
      empty.release();
    }
  },
);

it("closes when the last film is lost and reopens after the new text answers", async () => {
  const first = holdSuggestions("al");
  const next = holdSuggestions(
    "br",
    HttpResponse.json([
      createMockMovieSuggestion({
        title: "Brazil",
        year: 1985,
      }),
    ]),
  );
  const user = userEvent.setup();
  renderField();
  const input = searchField();
  try {
    await user.type(input, "al");
    await first.requested;
    first.release();
    await expectOpen();
    input.setSelectionRange(0, input.value.length);
    await user.paste("br");
    expect(input).toHaveValue("br");
    expectClosed();
    await next.requested;
    expectClosed();
    next.release();
    await expectOpen("Brazil 1985");
  } finally {
    first.release();
    next.release();
  }
});
