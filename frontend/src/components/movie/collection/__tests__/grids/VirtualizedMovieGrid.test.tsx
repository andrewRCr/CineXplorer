import { act, screen, waitFor, within } from "@testing-library/react";
import { onlineManager } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { Link } from "react-router";
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { server } from "@tests/mocks/server";
import { cardLayout } from "@/components/movie/cardLayout";
import {
  CARD_TEXT_HEIGHT,
  GAP,
  ROW_GAP,
} from "@/components/movie/collection/shared/gridConstants";
import VirtualizedMovieGrid from "../../VirtualizedMovieGrid";
import {
  browsePage,
  browseUrl,
  holdBrowsePage,
  renderBrowseGrid,
  serveBrowse,
} from "./grid-test-utils";

const firstPage = browsePage(1, 20);
const gridWidth = 824;
const renderGrid = () => renderBrowseGrid("/browse", <VirtualizedMovieGrid />);
const scrollTo = (position: number) =>
  act(async () => {
    window.scrollTo(0, position);
  });
const movie = (id: number) => ({ name: `Movie ${id}` });

function layoutParent(card: HTMLElement) {
  // eslint-disable-next-line testing-library/no-node-access -- the card's container supplies its layout
  const parent = card.parentElement;
  assert.isNotNull(parent);
  return parent;
}

// allow the 150 ms debounce and the request to reach MSW
const waitForFetchDebounce = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));

describe("VirtualizedMovieGrid", () => {
  let width: number;
  let geometry: ReturnType<typeof measuredCollectionGeometry>;

  beforeEach(async () => {
    sessionStorage.clear();
    geometry = measuredCollectionGeometry();
    width = gridWidth;
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(
      () => width,
    );
    vi.stubGlobal("innerHeight", 400);
    await scrollTo(0);
  });

  afterEach(async () => {
    onlineManager.setOnline(true);
    await scrollTo(0);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it("shows skeletons until the initial browse response arrives", async () => {
    const pending = holdBrowsePage(firstPage);
    serveBrowse(() => pending.response);
    renderGrid();

    try {
      expect(
        screen.getByRole("heading", { name: "Popular films" }),
      ).toBeVisible();
      expect(screen.getByText("Loading results...")).toBeVisible();
      expect(screen.getAllByTestId(/^skeleton-loader-/)).toHaveLength(20);
      const skeleton = screen.getByTestId("skeleton-loader-0");
      const { count, cardWidth } = cardLayout(gridWidth, "grid");
      expect(layoutParent(skeleton)).toHaveStyle({
        gridTemplateColumns: `repeat(${count}, ${cardWidth}px)`,
        columnGap: `${GAP}px`,
        rowGap: `${ROW_GAP}px`,
      });
      expect(screen.queryByRole("article")).not.toBeInTheDocument();
    } finally {
      pending.release();
    }

    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    expect(screen.queryAllByTestId(/^skeleton-loader-/)).toHaveLength(0);
    expect(screen.getByText("20 results")).toBeVisible();
  });

  it("waits for the first browse read offline and reads once when online", async () => {
    const reads = serveBrowse(() => firstPage);
    onlineManager.setOnline(false);
    renderGrid();

    expect(
      screen.getByRole("heading", { name: "Popular films" }),
    ).toBeVisible();
    expect(screen.getByText("Loading results...")).toBeVisible();
    expect(screen.getAllByTestId(/^skeleton-loader-/)).toHaveLength(20);
    expect(
      screen.queryByText(/No films match|^0 results$/),
    ).not.toBeInTheDocument();
    expect(reads).toHaveLength(0);

    onlineManager.setOnline(true);
    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    expect(screen.queryByText("Loading results...")).not.toBeInTheDocument();
    expect(reads).toEqual([null]);
  });

  it("renders only the window of results around the current scroll position", async () => {
    serveBrowse(() => firstPage);
    renderGrid();

    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    const { count } = cardLayout(gridWidth, "grid");
    expect(screen.getByRole("article", movie(3 * count))).toBeVisible();
    expect(screen.getAllByRole("article")).toHaveLength(3 * count);
    expect(
      screen.queryByRole("article", movie(3 * count + 1)),
    ).not.toBeInTheDocument();

    await scrollTo(1200);
    expect(screen.getByRole("article", movie(20))).toBeVisible();
    expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();
  });

  it("draws every row in view after the page above the grid grows", async () => {
    serveBrowse(() => firstPage);
    renderGrid();
    expect(await screen.findByRole("article", movie(1))).toBeVisible();

    await act(async () => geometry.resizePageAboveGrid(600));
    await scrollTo(600);
    expect(screen.getByRole("article", movie(1))).toBeVisible();
  });

  it("renders one column when the container fits one card", async () => {
    vi.stubGlobal("innerHeight", 600);
    width = 194;
    serveBrowse(() => firstPage);
    renderGrid();

    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    expect(screen.getByRole("article", movie(3))).toBeVisible();
    expect(screen.getAllByRole("article")).toHaveLength(3);

    await scrollTo(1200);
    expect(screen.getByRole("article", movie(5))).toBeVisible();
    expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();
  });

  it("uses the shared columns and the poster, text and gap for row distance", async () => {
    vi.stubGlobal("innerHeight", 1);
    serveBrowse(() => firstPage);
    renderGrid();
    const first = await screen.findByRole("article", movie(1));
    const row = layoutParent(first);
    const { count, cardWidth } = cardLayout(gridWidth, "grid");
    expect(within(row).getAllByRole("article")).toHaveLength(count);
    expect(row).toHaveStyle({
      gridTemplateColumns: `repeat(${count}, ${cardWidth}px)`,
      columnGap: `${GAP}px`,
    });

    const rowDistance = cardWidth * 1.5 + CARD_TEXT_HEIGHT + ROW_GAP;
    // the first row leaves the overscan when the third row starts
    await scrollTo(2 * rowDistance - 1);
    expect(screen.getByRole("article", movie(1))).toBeVisible();

    await scrollTo(2 * rowDistance + 1);
    expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();
    expect(screen.getByRole("article", movie(2 * count + 1))).toBeVisible();
  });

  it("starts a partial last row in the first column at full card width", async () => {
    serveBrowse(() => browsePage(1, 7));
    renderGrid();
    const last = await screen.findByRole("article", movie(7));
    const row = layoutParent(last);

    const { count, cardWidth } = cardLayout(gridWidth, "grid");
    expect(within(row).getAllByRole("article")).toHaveLength(7 % count);
    expect(row).toHaveStyle({
      gridTemplateColumns: `repeat(${count}, ${cardWidth}px)`,
      justifyContent: "start",
    });
  });

  it("moves the rows and updates the grid height on a resize with the same count", async () => {
    const notifyResize: (() => void)[] = [];
    class GridResizeObserver extends ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        notifyResize.push(() => callback([], this));
      }
    }
    vi.stubGlobal("ResizeObserver", GridResizeObserver);
    serveBrowse(() => firstPage);
    renderGrid();

    const first = await screen.findByRole("article", movie(1));
    const grid = layoutParent(layoutParent(first));
    const secondRow = () => {
      const row = grid.children[1];
      assert.isDefined(row);
      return row;
    };
    const rowStart = () => {
      const transform = getComputedStyle(secondRow()).transform;
      return Number.parseFloat(transform.replace("translateY(", ""));
    };
    const gridHeight = () => Number.parseFloat(getComputedStyle(grid).height);
    const startBefore = rowStart();
    const heightBefore = gridHeight();
    const before = cardLayout(gridWidth, "grid");
    const wider = 864;
    const after = cardLayout(wider, "grid");
    expect(after.count).toBe(before.count);
    const rows = Math.ceil(20 / after.count);

    width = wider;
    await act(async () => notifyResize.forEach((notify) => notify()));

    const heightChange = (after.cardWidth - before.cardWidth) * 1.5;
    expect(rowStart() - startBefore).toBe(heightChange);
    expect(gridHeight() - heightBefore).toBe(rows * heightChange);
    const rowHeight = after.cardWidth * 1.5 + CARD_TEXT_HEIGHT;
    expect(secondRow()).toHaveStyle({
      transform: `translateY(${rowHeight + ROW_GAP}px)`,
    });
    expect(gridHeight()).toBe(rows * rowHeight + (rows - 1) * ROW_GAP);
  });

  it("loads the next cursor near the bottom and keeps one request in flight", async () => {
    vi.stubGlobal("innerHeight", 1);
    const pending = holdBrowsePage(browsePage(21, 4, 200));
    const cursors = serveBrowse((cursor) => {
      if (cursor === null) return browsePage(1, 20, 200, 6);
      if (cursor === "6") return pending.response;
      return undefined;
    });
    renderGrid();

    try {
      await screen.findByRole("article", movie(1));
      await waitForFetchDebounce();
      expect(cursors).toEqual([null]);

      await scrollTo(1200);
      expect(await screen.findByText("Loading more...")).toBeVisible();
      expect(screen.getByRole("article", movie(20))).toBeVisible();
      await scrollTo(1450);
      await waitFor(() => expect(cursors).toEqual([null, "6"]));
      // allow another near-bottom debounce while the first response is held
      await waitForFetchDebounce();
      expect(cursors).toEqual([null, "6"]);
    } finally {
      pending.release();
    }

    expect(await screen.findByRole("article", movie(24))).toBeVisible();
    expect(screen.queryByText("Loading more...")).not.toBeInTheDocument();
    expect(screen.getByText("No more results")).toBeVisible();
  });

  it("loads the next page automatically when the first page fits in the viewport", async () => {
    const cursors = serveBrowse((cursor) => {
      // each short response consumes six of the twelve upstream pages
      if (cursor === null) return browsePage(1, 3, 240, 7);
      if (cursor === "7") return browsePage(4, 1, 240);
      return undefined;
    });
    renderGrid();

    expect(await screen.findByRole("article", movie(4))).toBeVisible();
    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(cursors).toEqual([null, "7"]);
    expect(screen.getByText("No more results")).toBeVisible();
  });

  it.each([1, 3])(
    "renders all %i movies when the last page fits",
    async (count) => {
      const cursors = serveBrowse((cursor) =>
        cursor === null ? browsePage(1, count) : undefined,
      );
      renderGrid();

      expect(await screen.findByRole("article", movie(count))).toBeVisible();
      expect(screen.getAllByRole("article")).toHaveLength(count);
      expect(screen.getByText("No more results")).toBeVisible();
      expect(
        screen.queryByText("No films match your filters."),
      ).not.toBeInTheDocument();
      await waitForFetchDebounce();
      expect(cursors).toEqual([null]);
    },
  );

  it("shows empty results guidance", async () => {
    serveBrowse(() => browsePage(1, 0));
    renderGrid();

    expect(
      await screen.findByText("No films match your filters."),
    ).toBeVisible();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("says the films couldn't load after a network error and displays them after a retry", async () => {
    serveBrowse(() => firstPage);
    server.use(http.get(browseUrl, () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderGrid();

    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByText("Couldn't load these films.")).toBeVisible();
    expect(screen.queryByText(/network error/i)).not.toBeInTheDocument();
    await user.click(retry);
    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    expect(retry).not.toBeInTheDocument();
  });

  it("saves scroll position and restores it on an explicit return to results", async () => {
    serveBrowse(() => firstPage);
    const visit = renderGrid();
    await screen.findByRole("article", movie(1));

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      await scrollTo(900);
      await act(() => vi.advanceTimersByTimeAsync(100));
      await scrollTo(1200);
      await act(() => vi.advanceTimersByTimeAsync(199));
      expect(sessionStorage.length).toBe(0);

      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(Object.values(sessionStorage)).toContainEqual(
        expect.stringContaining('"position":1200'),
      );
    } finally {
      vi.useRealTimers();
    }
    visit.unmount();
    await scrollTo(0);

    renderBrowseGrid("/browse", <VirtualizedMovieGrid />, {
      pathname: "/browse",
      state: { restoreScroll: true },
    });

    expect(await screen.findByRole("article", movie(20))).toBeVisible();
    expect(window.scrollY).toBe(1200);
    expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();
  });

  it("waits at the top and returns past the loading grid's end once results arrive", async () => {
    serveBrowse(() => firstPage);
    const visit = renderGrid();
    await screen.findByRole("article", movie(1));
    await scrollTo(1200);
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 250)));
    expect(Object.values(sessionStorage)).toContainEqual(
      expect.stringContaining('"position":1200'),
    );
    visit.unmount();
    // the browser has clamped the previous page's scroll to the loading grid's end
    await scrollTo(600);

    // the loading grid is shorter than the saved position, so the browser stops a scroll at its end
    const placeScroll = vi.mocked(window.scrollTo).getMockImplementation();
    assert.isDefined(placeScroll);
    vi.mocked(window.scrollTo).mockImplementation(
      (value: number | ScrollToOptions, y?: number) => {
        const top = typeof value === "number" ? (y ?? 0) : (value.top ?? 0);
        const loading = screen.queryAllByTestId(/^skeleton-loader-/).length > 0;
        placeScroll(0, loading ? Math.min(top, 600) : top);
      },
    );
    const pending = holdBrowsePage(firstPage);
    serveBrowse(() => pending.response);
    renderBrowseGrid("/browse", <VirtualizedMovieGrid />, {
      pathname: "/browse",
      state: { restoreScroll: true },
    });
    expect(window.scrollY).toBe(0);

    // results held back for longer than the save delay
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
    expect(Object.values(sessionStorage)).toContainEqual(
      expect.stringContaining('"position":1200'),
    );
    pending.release();
    expect(await screen.findByRole("article", movie(20))).toBeVisible();
    expect(window.scrollY).toBe(1200);
  });

  it("starts at the top when returning with no saved position", async () => {
    serveBrowse(() => firstPage);
    renderBrowseGrid("/browse", <VirtualizedMovieGrid />, {
      pathname: "/browse",
      state: { restoreScroll: true },
    });

    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    expect(window.scrollY).toBe(0);
    expect(screen.queryByRole("article", movie(20))).not.toBeInTheDocument();
  });

  it("starts a newly filtered result set at the top", async () => {
    const actionGenre = 28;
    assert.isDefined(firstPage.results);
    const catalog = firstPage.results.map((entry, index) => ({
      ...entry,
      genre_ids: [index === 0 ? 35 : actionGenre],
    }));
    const actionMovies = catalog.filter((entry) =>
      entry.genre_ids.includes(actionGenre),
    );
    const allMovies = { ...firstPage, results: catalog };
    const filteredMovies = {
      ...firstPage,
      results: actionMovies,
      total_results: actionMovies.length,
    };
    serveBrowse((_, params) =>
      params.get("genres") === String(actionGenre) ? filteredMovies : allMovies,
    );
    const user = userEvent.setup();
    renderBrowseGrid(
      "/browse",
      <>
        <Link to={`?genres=${actionGenre}`} state={{ restoreScroll: true }}>
          Action only
        </Link>
        <VirtualizedMovieGrid />
      </>,
    );
    await screen.findByRole("article", movie(1));
    await scrollTo(1200);
    expect(screen.getByRole("article", movie(20))).toBeVisible();

    await user.click(screen.getByRole("link", { name: "Action only" }));
    expect(await screen.findByText("19 results")).toBeVisible();
    expect(screen.getByRole("article", movie(2))).toBeVisible();
    expect(window.scrollY).toBe(0);
    expect(screen.queryByRole("article", movie(1))).not.toBeInTheDocument();
    expect(screen.queryByRole("article", movie(20))).not.toBeInTheDocument();
  });
});
