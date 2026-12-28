import { useRef, useState } from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { preventBodyScroll } from "@zag-js/remove-scroll";
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { movePageToTop } from "@/hooks/pageHold";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import {
  CardGrid,
  type CardGridHandle,
} from "@/components/movie/collection/shared/CardGrid";

const movies = Array.from({ length: 200 }, (_, index) =>
  createMockMovieListItem({ tmdb_id: index + 1, title: `Film ${index + 1}` }),
);
const gridTop = 600;
// 374px holds two 179px cards, with a 16px gap between them
const cardHeight = 179 * 1.5 + 28;
const rowGap = 20;
const stride = cardHeight + rowGap;
const rowCount = movies.length / 2;
const movie = (id: number) => ({ name: `Film ${id}` });
const scrollTo = (top: number) => act(async () => window.scrollTo(0, top));

let geometry: ReturnType<typeof measuredCollectionGeometry>;

beforeEach(async () => {
  geometry = measuredCollectionGeometry();
  geometry.resizePageAboveGrid(gridTop);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);
  vi.stubGlobal("innerHeight", 400);
  await scrollTo(0);
});

afterEach(async () => {
  await scrollTo(0);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function layoutParent(element: HTMLElement) {
  // eslint-disable-next-line testing-library/no-node-access -- the parent supplies the layout
  const parent = element.parentElement;
  assert.isNotNull(parent);
  return parent;
}

const underCard = {
  height: 20,
  render: (film: (typeof movies)[number]) => (
    <span>Credit for {film.title}</span>
  ),
};

function ToggleLines() {
  const [showLines, setShowLines] = useState(true);
  return (
    <>
      <button onClick={() => setShowLines((visible) => !visible)}>
        Toggle credits
      </button>
      <CardGrid movies={movies} underCard={showLines ? underCard : undefined} />
    </>
  );
}

it("draws only nearby films at the top of the grid and further down", async () => {
  renderWithRoute("/", <CardGrid movies={movies} />);
  await scrollTo(gridTop);

  expect(screen.getByRole("article", movie(1))).toBeVisible();
  expect(screen.getAllByRole("article")).toHaveLength(6);
  expect(screen.queryByRole("article", movie(7))).not.toBeInTheDocument();

  await scrollTo(gridTop + 30 * stride + 1);

  expect(screen.getByRole("article", movie(61))).toBeVisible();
  expect(screen.getByRole("article", movie(64))).toBeVisible();
  expect(screen.getAllByRole("article")).toHaveLength(8);
  expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();
});

it("updates row positions and grid height when credit lines leave and return", async () => {
  const user = userEvent.setup();
  renderWithRoute("/", <ToggleLines />);
  await scrollTo(gridTop);

  const expectLayout = (lineHeight: number) => {
    const first = screen.getByRole("article", movie(1));
    const third = screen.getByRole("article", movie(3));
    const firstRow = layoutParent(lineHeight ? layoutParent(first) : first);
    const secondRow = layoutParent(lineHeight ? layoutParent(third) : third);
    expect(firstRow).toHaveStyle({ transform: "translateY(0px)" });
    expect(secondRow).toHaveStyle({
      transform: `translateY(${stride + lineHeight}px)`,
    });
    expect(layoutParent(firstRow)).toHaveStyle({
      height: `${rowCount * (cardHeight + lineHeight) + (rowCount - 1) * rowGap}px`,
    });
  };

  expectLayout(20);
  expect(screen.getByText("Credit for Film 1")).toBeVisible();
  expect(screen.getByText("Credit for Film 2")).toBeVisible();
  const toggle = screen.getByRole("button", { name: "Toggle credits" });
  await user.click(toggle);
  expectLayout(0);
  expect(screen.queryByText("Credit for Film 1")).not.toBeInTheDocument();
  await user.click(toggle);
  expectLayout(20);
  expect(screen.getByText("Credit for Film 1")).toBeVisible();
});

it("draws the rows in view after the page above a scrolled grid grows", async () => {
  renderWithRoute("/", <CardGrid movies={movies} />);
  const scrollPosition = gridTop + 30 * stride + 1;
  await scrollTo(scrollPosition);
  expect(screen.getByRole("article", movie(61))).toBeVisible();
  expect(screen.queryByRole("article", movie(51))).not.toBeInTheDocument();

  await act(async () => geometry.resizePageAboveGrid(gridTop + 5 * stride));

  expect(window.scrollY).toBe(scrollPosition);
  expect(screen.getByRole("article", movie(51))).toBeVisible();
  expect(screen.getByRole("article", movie(54))).toBeVisible();
  expect(screen.queryByRole("article", movie(61))).not.toBeInTheDocument();
});

describe("a pinned page", () => {
  const scrollPosition = gridTop + 30 * stride + 1;
  let pageTop: number;
  let release: (() => void) | undefined;

  beforeEach(() => {
    pageTop = gridTop;
    vi.spyOn(navigator, "platform", "get").mockReturnValue("iPhone");
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => {
        const { position, top } = document.body.style;
        const offset =
          position === "fixed" ? Number.parseFloat(top) : -window.scrollY;
        return new DOMRect(0, pageTop + offset, 374, 0);
      },
    );
  });

  afterEach(async () => {
    await act(async () => release?.());
    release = undefined;
  });

  function renderGrid() {
    renderWithRoute(
      "/",
      <>
        <button
          onClick={() => {
            release = preventBodyScroll(document);
            // jsdom doesn't change the window offset when the body becomes fixed
            window.scrollTo(0, 0);
          }}
        >
          Pin page
        </button>
        <button onClick={movePageToTop}>Move films to top</button>
        <CardGrid movies={movies} />
      </>,
    );
  }

  it("keeps the films in view when the window offset drops to zero", async () => {
    const user = userEvent.setup();
    renderGrid();
    await scrollTo(scrollPosition);
    expect(screen.getByRole("article", movie(61))).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Pin page" }));

    expect(screen.getByRole("article", movie(61))).toBeVisible();
    expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();
  });

  it("draws the films in view when the page above the pinned grid grows", async () => {
    const user = userEvent.setup();
    renderGrid();
    await scrollTo(scrollPosition);
    await user.click(screen.getByRole("button", { name: "Pin page" }));

    await act(async () => {
      pageTop = gridTop + 5 * stride;
      geometry.resizePageAboveGrid(pageTop);
    });

    expect(screen.getByRole("article", movie(51))).toBeVisible();
    expect(screen.getByRole("article", movie(54))).toBeVisible();
    expect(screen.queryByRole("article", movie(61))).not.toBeInTheDocument();
  });

  it("draws the first films when the pinned page moves to its top", async () => {
    const user = userEvent.setup();
    renderGrid();
    await scrollTo(scrollPosition);
    await user.click(screen.getByRole("button", { name: "Pin page" }));
    expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Move films to top" }));

    expect(screen.getByRole("article", movie(1))).toBeVisible();
    expect(screen.queryByRole("article", movie(61))).not.toBeInTheDocument();
  });
});

function GridWithReturn() {
  const grid = useRef<CardGridHandle>(null);
  return (
    <>
      <button onClick={() => grid.current?.scrollToFilm(199, 110)}>
        Return to Film 199
      </button>
      <CardGrid ref={grid} movies={movies} underCard={underCard} />
    </>
  );
}

it("places an undrawn film's row at the requested height using the current grid measurements", async () => {
  const user = userEvent.setup();
  renderWithRoute("/", <GridWithReturn />);
  await act(async () => geometry.resizePageAboveGrid(gridTop + 120));
  expect(screen.queryByRole("link", movie(199))).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Return to Film 199" }));

  expect(await screen.findByRole("link", movie(199))).toBeVisible();
  expect(window.scrollY).toBe(
    gridTop + 120 + 99 * (stride + underCard.height) - 110,
  );
  expect(screen.queryByRole("link", movie(1))).not.toBeInTheDocument();
});
