import { expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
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
  mockViewport(viewport, 800);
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
  const startedWhole = watchForControlMount("Place of Film 3 in Next Up");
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
  const secondPlace = { name: "Place of Film 2 in Next Up" };
  const thirdPlace = { name: "Place of Film 3 in Next Up" };
  expect(within(second).getByRole("textbox", secondPlace)).toHaveValue("2");
  expect(
    within(third).queryByRole("textbox", thirdPlace),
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

  expect(within(third).getByRole("textbox", thirdPlace)).toHaveValue("3");
  expect(within(third).getByRole("link", { name: "Film 3" })).toBe(poster);
  expect(
    within(second).queryByRole("textbox", secondPlace),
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
  const thirdPlace = { name: "Place of Film 3 in Next Up" };
  const thirdPoster = within(third).getByRole("link", {
    name: "Film 3",
  });

  for (const [card, title] of [
    [first, "Film 1"],
    [second, "Film 2"],
  ] as const) {
    await user.tab();
    expect(within(card).getByRole("link", { name: title })).toHaveFocus();
    await user.tab();
    expect(
      within(card).getByRole("textbox", {
        name: `Place of ${title} in Next Up`,
      }),
    ).toHaveFocus();
  }
  expect(
    within(third).queryByRole("textbox", thirdPlace),
  ).not.toBeInTheDocument();

  await user.tab();

  expect(thirdPoster).toHaveFocus();
  const field = within(third).getByRole("textbox", thirdPlace);
  await user.tab();
  expect(field).toHaveFocus();
  await user.tab();
  expect(
    within(third).queryByRole("textbox", thirdPlace),
  ).not.toBeInTheDocument();
});
