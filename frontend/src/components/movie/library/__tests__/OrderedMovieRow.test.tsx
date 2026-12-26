import { expect, it, onTestFinished, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import {
  expectResolvedColor,
  resolveTokenStyle,
  styleSystem,
} from "@tests/helpers/theme-styles";
import {
  describeMovieListControl,
  matchingMovieListControl,
} from "@/components/movie/library/movieListFocus";
import { mockViewport } from "@tests/helpers/viewport";
import {
  supplyListGeometry,
  watchForControlMount,
} from "@tests/helpers/list-geometry";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { OrderedMovieRow } from "@/components/movie/library/OrderedMovieRow";

const films = (ids: number[]) =>
  ids.map((id) =>
    createMockMovieListItem({
      tmdb_id: id,
      title: `Film ${id}`,
      poster_path: `/poster-${id}.jpg`,
    }),
  );

function supplyRowGeometry(viewport: number, width: number, fullWidth: number) {
  const screenSize = mockViewport(viewport, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(
    fullWidth,
  );
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    options: ScrollToOptions | number = {},
  ) {
    if (typeof options === "object") this.scrollLeft = options.left ?? 0;
    fireEvent.scroll(this);
  });
  return screenSize;
}

it("shows a named desktop arrow only on an edge with more films", async () => {
  supplyRowGeometry(768, 720, 9 * 184 - 16);
  render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1, 2, 3, 4, 5, 6, 7, 8, 9])}
      source="watchlist"
    />,
  );
  const list = screen.getByRole("list");
  const previous = { name: "Previous films" };
  const next = { name: "Next films" };
  const user = userEvent.setup();
  const nextArrow = await screen.findByRole("button", next);
  expect(screen.queryByRole("button", previous)).not.toBeInTheDocument();

  await user.click(nextArrow);
  expect(list.scrollLeft).toBeCloseTo(736);
  expect(screen.getByRole("button", previous)).toBeVisible();
  expect(screen.getByRole("button", next)).toBeVisible();

  await user.click(screen.getByRole("button", next));
  expect(list.scrollLeft).toBe(920);
  expect(screen.queryByRole("button", next)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", previous));
  expect(list.scrollLeft).toBe(184);
});

function renderFocusRow() {
  supplyListGeometry({ x: 720 }, { stride: 184, itemSize: 168 });
  const viewport = supplyRowGeometry(768, 720, 9 * 184 - 16);
  render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1, 2, 3, 4, 5, 6, 7, 8, 9])}
      source="watchlist"
    />,
  );
  return { viewport, list: screen.getByRole("list"), user: userEvent.setup() };
}

it.each(["Next", "Previous"])(
  "focuses the first whole film when the %s films arrow pages to its edge",
  async (direction) => {
    const { list, user } = renderFocusRow();
    const name = `${direction} films`;
    if (direction === "Previous") list.scrollTo({ left: 920 });
    const arrow = await screen.findByRole("button", { name });
    arrow.focus();
    await user.keyboard("{Enter}{Enter}");
    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    const title = direction === "Next" ? "Film 6" : "Film 1";
    await waitFor(() =>
      expect(within(list).getByRole("link", { name: title })).toHaveFocus(),
    );
    expect(list.scrollLeft).toBe(direction === "Next" ? 920 : 0);
  },
);

it("focuses the first film when a focused arrow disappears below md", async () => {
  const { viewport, list } = renderFocusRow();
  (await screen.findByRole("button", { name: "Next films" })).focus();

  viewport.resize(767, 800);
  expect(
    screen.queryByRole("button", { name: "Next films" }),
  ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(within(list).getByRole("link", { name: "Film 1" })).toHaveFocus(),
  );
});

it("leaves focus on the page after a blank click before an arrow reaches its edge", async () => {
  const { list, user } = renderFocusRow();
  (await screen.findByRole("button", { name: "Next films" })).focus();
  await user.click(document.body);

  list.scrollTo({ left: 920 });
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Next films" }),
    ).not.toBeInTheDocument(),
  );
  expect(document.body).toHaveFocus();
});

it.each(["next_up", "favorites"] as const)(
  "leaves focus alone when an emptied %s row fills again",
  async (list) => {
    supplyRowGeometry(768, 720, 9 * 184 - 16);
    function row(ids: number[]) {
      return (
        <>
          <OrderedMovieRow
            list={list}
            title={list === "next_up" ? "Next Up" : "Favorites"}
            films={films(ids)}
            source="library"
          />
          <button type="button">Continue</button>
        </>
      );
    }
    const { rerender } = render(row([1, 2, 3, 4, 5, 6, 7, 8, 9]));
    const user = userEvent.setup();
    await user.tab();
    expect(
      await screen.findByRole("button", { name: "Next films" }),
    ).toHaveFocus();
    rerender(row([]));
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole("button", { name: "Continue" })).toHaveFocus();
    await user.click(document.body);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(720);
    rerender(row([10]));
    expect(screen.getByRole("list")).toBeVisible();
    expect(document.body).toHaveFocus();
  },
);

it.each([
  { space: 138, description: "fits one card alone" },
  { space: 120, description: "keeps the card at 138px" },
])("$description in $space px from md", async ({ space }) => {
  supplyRowGeometry(768, space, 446);
  supplyListGeometry({ x: space }, { stride: 154, itemSize: 138 });
  render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1, 2, 3])}
      source="watchlist"
    />,
  );
  const list = screen.getByRole("list");
  const [first, second] = within(list).getAllByRole("listitem");
  if (!first || !second) throw new Error("Missing row cards");
  const port = list.getBoundingClientRect();
  expect(list.style.getPropertyValue("--poster-card-width")).toBe("138px");
  expect(first.getBoundingClientRect().right - port.right).toBe(138 - space);
  expect(second.getBoundingClientRect().left).toBeGreaterThan(port.right);

  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Next films" }));
  expect(list.scrollLeft).toBe(154);
  expect(second.getBoundingClientRect().left).toBe(port.left);
  await user.click(screen.getByRole("button", { name: "Previous films" }));
  expect(list.scrollLeft).toBe(0);
});

it("stops a scroll under way when the film to show is already in view", async () => {
  supplyRowGeometry(768, 720, 9 * 184 - 16);
  let underWay = false;
  vi.mocked(HTMLElement.prototype.scrollTo).mockImplementation(function (
    this: HTMLElement,
    options: ScrollToOptions | number = {},
  ) {
    if (typeof options !== "object") return;
    underWay = options.behavior === "smooth";
    // a smooth scroll has gone 8px by the next reveal
    this.scrollLeft = underWay ? 8 : (options.left ?? 0);
  });
  const row = {
    list: "next_up",
    title: "Next Up",
    films: films([1, 2, 3, 4, 5, 6, 7, 8, 9]),
    source: "watchlist",
  } as const;
  const { rerender } = render(
    <OrderedMovieRow {...row} revealFilm={{ id: 9 }} />,
  );
  await waitFor(() => expect(underWay).toBe(true));
  rerender(<OrderedMovieRow {...row} revealFilm={{ id: 2 }} />);
  await waitFor(() => expect(underWay).toBe(false));
  expect(screen.getByRole("list").scrollLeft).toBe(8);
});

it("leaves both arrows out below md even when there are films on both sides", async () => {
  supplyRowGeometry(767, 751, 1600);
  render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1, 2, 3, 4, 5, 6, 7, 8])}
      source="watchlist"
    />,
  );
  const list = await screen.findByRole("list");
  list.scrollLeft = 500;
  fireEvent.scroll(list);
  expect(within(list).getByRole("article", { name: "Film 8" })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Previous films" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Next films" }),
  ).not.toBeInTheDocument();
});

it("keeps every film in the list's order beyond the first twenty", () => {
  const ids = [42, 5, ...Array.from({ length: 19 }, (_, i) => i + 100)];
  render(
    <OrderedMovieRow
      list="favorites"
      title="Favorites"
      films={films(ids)}
      source="library"
    />,
  );
  const list = screen.getByRole("list");
  expect(
    within(list)
      .getAllByRole("article")
      .map((card) => card.getAttribute("aria-label")),
  ).toEqual(ids.map((id) => `Film ${id}`));
});

it("loads a poster past the edge lazily", () => {
  supplyRowGeometry(768, 720, 5 * 184 - 16);
  render(
    <OrderedMovieRow
      list="favorites"
      title="Favorites"
      films={films([3, 2, 1, 4, 5])}
      source="library"
    />,
  );
  expect(
    screen.getByRole("list").style.getPropertyValue("--poster-card-width"),
  ).toBe("168px");
  const film = screen.getByRole("article", { name: "Film 5" });
  expect(within(film).getByRole("img", { name: "Film 5" })).toHaveAttribute(
    "loading",
    "lazy",
  );
});

it("disables native dragging on the poster image and link", () => {
  supplyListGeometry({ x: 100 });
  render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1])}
      source="watchlist"
    />,
  );
  expect(screen.getByRole("img", { name: "Film 1" })).toHaveAttribute(
    "draggable",
    "false",
  );
  const card = screen.getByRole("article", { name: "Film 1" });
  expect(within(card).getByRole("link", { name: "Film 1" })).toHaveAttribute(
    "draggable",
    "false",
  );
});

it("draws even a partly visible card whole before intersections arrive and swaps controls on scroll", () => {
  const geometry = supplyListGeometry({ x: 120 });
  const startedWhole = watchForControlMount("Place of Film 3 in Next Up: 3");
  render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1, 2, 3, 4])}
      source="watchlist"
    />,
  );
  const list = screen.getByRole("list");
  const second = within(list).getByRole("article", { name: "Film 2" });
  const third = within(list).getByRole("article", { name: "Film 3" });
  const secondPlace = { name: "Place of Film 2 in Next Up: 2" };
  const thirdPlace = { name: "Place of Film 3 in Next Up: 3" };
  expect(within(second).getByRole("button", secondPlace)).toHaveTextContent(
    "2",
  );
  expect(
    within(third).queryByRole("button", thirdPlace),
  ).not.toBeInTheDocument();
  expect(startedWhole()).toBe(false);
  const poster = within(third).getByRole("link", { name: "Film 3" });
  expect(poster).toHaveAttribute("href", "/movie/3?from=watchlist");
  expect(poster).toHaveAttribute("draggable", "false");
  expect(within(poster).getByRole("img", { name: "Film 3" })).toHaveAttribute(
    "draggable",
    "false",
  );

  geometry.scrollTo(list, 200);

  expect(within(third).getByRole("button", thirdPlace)).toHaveTextContent("3");
  expect(within(third).getByRole("link", { name: "Film 3" })).toBe(poster);
  expect(
    within(second).queryByRole("button", secondPlace),
  ).not.toBeInTheDocument();
  expect(within(second).getAllByRole("link")).toEqual([
    within(second).getByRole("link", { name: "Film 2" }),
  ]);
});

it("tabs from the last visible card to the next poster and keeps its controls while focused", async () => {
  supplyListGeometry({ x: 120 });
  render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1, 2, 3])}
      source="watchlist"
    />,
  );
  const user = userEvent.setup();
  const first = screen.getByRole("article", { name: "Film 1" });
  const second = screen.getByRole("article", { name: "Film 2" });
  const third = screen.getByRole("article", { name: "Film 3" });
  const thirdPlace = { name: "Place of Film 3 in Next Up: 3" };
  const thirdPoster = within(third).getByRole("link", {
    name: "Film 3",
  });

  for (const [card, title, position] of [
    [first, "Film 1", 1],
    [second, "Film 2", 2],
  ] as const) {
    await user.tab();
    expect(within(card).getByRole("link", { name: title })).toHaveFocus();
    await user.tab();
    expect(
      within(card).getByRole("button", {
        name: `Place of ${title} in Next Up: ${position}`,
      }),
    ).toHaveFocus();
  }
  expect(
    within(third).queryByRole("button", thirdPlace),
  ).not.toBeInTheDocument();

  await user.tab();

  expect(thirdPoster).toHaveFocus();
  const badge = within(third).getByRole("button", thirdPlace);
  await user.tab();
  expect(badge).toHaveFocus();
  await user.tab();
  expect(
    within(third).queryByRole("button", thirdPlace),
  ).not.toBeInTheDocument();
});

function renderPlaces() {
  supplyListGeometry({ x: 200 });
  return render(
    <OrderedMovieRow
      list="next_up"
      title="Next Up"
      films={films([1, 2])}
      source="watchlist"
    />,
    { system: styleSystem },
  );
}

const firstBadge = { name: "Place of Film 1 in Next Up: 1" };
const firstField = { name: "Place of Film 1 in Next Up" };

it("draws a compact ranked badge in the poster corner", () => {
  renderPlaces();
  const badge = screen.getByRole("button", firstBadge);
  const number = within(badge).getByText("1");
  const style = getComputedStyle(number);
  expect(style.height).toBe(resolveTokenStyle(number, "height", "1.5rem"));
  expect(style.minWidth).toBe(resolveTokenStyle(number, "min-width", "1.5rem"));
  expect(style.fontSize).toBe("13px");
  expect(style.fontWeight).toBe("600");
  expect(style.fontVariantNumeric).toBe("tabular-nums");
  expectResolvedColor(
    number,
    "background-color",
    "var(--chakra-colors-primary)",
  );
  expectResolvedColor(number, "color", "var(--chakra-colors-on-primary)");
  expect(screen.queryByRole("textbox", firstField)).not.toBeInTheDocument();
});

it.each(["pointer", "touch", "Enter", "Space"])(
  "focuses and selects the place within the %s press",
  async (press) => {
    renderPlaces();
    const badge = screen.getByRole("button", firstBadge);
    // a mouse opens the field as its button goes down; a tap and a key, on the click they end in
    const opens = press === "pointer" ? "mousedown" : "click";
    let atPressEnd:
      { focused: boolean; selection: (number | null)[] } | undefined;
    function readFocus(event: MouseEvent) {
      if (event.target !== badge) return;
      const field = screen.queryByRole("textbox", firstField);
      atPressEnd = {
        focused: field?.matches(":focus") ?? false,
        selection:
          field instanceof HTMLInputElement
            ? [field.selectionStart, field.selectionEnd]
            : [],
      };
    }
    document.addEventListener(opens, readFocus);
    onTestFinished(() => document.removeEventListener(opens, readFocus));
    const user = userEvent.setup();
    if (press === "pointer") await user.click(badge);
    else if (press === "touch")
      await user.pointer([{ keys: "[TouchA>]", target: badge }, "[/TouchA]"]);
    else {
      await user.tab();
      await user.tab();
      expect(badge).toHaveFocus();
      await user.keyboard(press === "Enter" ? "{Enter}" : " ");
    }
    const field = screen.getByRole("textbox", firstField);
    expect(atPressEnd).toEqual({ focused: true, selection: [0, 1] });
    expect(field).toHaveValue("1");
    expect(field).toHaveFocus();
    expect(badge).not.toBeInTheDocument();
  },
);

it("sets a 48px touch target on both the badge and the open field", async () => {
  renderPlaces();
  function touchMinimums(element: HTMLElement) {
    const rules = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter((rule) => rule instanceof CSSMediaRule)
      .filter((rule) => rule.conditionText === "(hover: none)")
      .flatMap((rule) => Array.from(rule.cssRules))
      .filter((rule) => rule instanceof CSSStyleRule)
      .filter((rule) => element.matches(rule.selectorText))
      .reverse();
    return ["min-width", "min-height"].map((property) => {
      const value = rules
        .find((rule) => rule.style.getPropertyValue(property))
        ?.style.getPropertyValue(property);
      return value && resolveTokenStyle(element, property, value);
    });
  }

  const badge = screen.getByRole("button", firstBadge);
  expect(touchMinimums(badge)).toEqual(["48px", "48px"]);
  await userEvent.setup().click(badge);
  expect(touchMinimums(screen.getByRole("textbox", firstField))).toEqual([
    "48px",
    "48px",
  ]);
});

it("matches the badge by kind when its index among the controls differs", () => {
  renderPlaces();
  const [first, second] = screen.getAllByRole("listitem");
  if (!first || !second) throw new Error("Missing row cards");
  const badge = within(first).getByRole("button", firstBadge);
  const nextBadge = within(second).getByRole("button", {
    name: "Place of Film 2 in Next Up: 2",
  });
  // an extra preceding control makes the old index point to the poster
  const extra = document.createElement("button");
  second.prepend(extra);
  expect(
    matchingMovieListControl(second, describeMovieListControl(first, badge)),
  ).toBe(nextBadge);
});
