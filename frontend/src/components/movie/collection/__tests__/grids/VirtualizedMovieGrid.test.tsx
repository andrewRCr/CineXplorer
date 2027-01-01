import { act, screen, waitFor, within } from "@testing-library/react";
import { onlineManager } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { hashKey, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, Outlet, useOutletContext } from "react-router";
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
import VirtualizedMovieGrid from "@/components/movie/collection/VirtualizedMovieGrid";
import type { ShownFilms } from "@/components/movie/collection/shownFilms";
import { virtualizedMoviesKey } from "@/lib/queries";
import type { BrowseParams } from "@/types/browseTypes";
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

function ReportedGrid() {
  const client = useQueryClient();
  const context = useOutletContext<{
    source: string;
    query?: string;
    browseParams: BrowseParams;
  }>();
  const key = virtualizedMoviesKey(
    context.source,
    context.query,
    context.browseParams,
  );
  const [shown, reportShown] = useState<ShownFilms>();
  const [visible, setVisible] = useState(true);
  const outletContext = useMemo(() => ({ ...context, reportShown }), [context]);
  return (
    <>
      <output aria-label="Films shown">
        {shown &&
          [shown.state, shown.total, shown.retries]
            .filter((part) => part !== undefined)
            .join(" / ")}
      </output>
      <output aria-label="Reported list">
        {shown &&
          (shown.list === hashKey(key) ? "Current list" : "Another list")}
      </output>
      <button onClick={() => void client.invalidateQueries({ queryKey: key })}>
        Reload results
      </button>
      <Link to="?genres=12">Adventure results</Link>
      <button onClick={() => setVisible(false)}>Hide films</button>
      {visible && <Outlet context={outletContext} />}
    </>
  );
}

const renderReportedGrid = () =>
  renderBrowseGrid(
    "/browse",
    <VirtualizedMovieGrid />,
    "/browse",
    <ReportedGrid />,
  );
const report = () => screen.getByRole("status", { name: "Films shown" });
const reportedList = () =>
  screen.getByRole("status", { name: "Reported list" });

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

  it("reports the first read as loading, then reports the total for the films drawn", async () => {
    const pending = holdBrowsePage(browsePage(1, 3, 1970));
    serveBrowse(() => pending.response);
    renderReportedGrid();

    try {
      expect(screen.getByText("Loading results...")).toBeVisible();
      expect.soft(report()).toHaveTextContent(/^loading \/ 0$/);
      expect.soft(reportedList()).toHaveTextContent("Current list");
    } finally {
      pending.release();
    }

    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    expect(report()).toHaveTextContent(/^films \/ 1970 \/ 0$/);
  });

  it.each([
    ["loads", browsePage(4, 1, 260)],
    ["fails", undefined],
  ] as const)(
    "keeps reporting the films while a later page %s",
    async (_, laterPage) => {
      const pending = holdBrowsePage(laterPage);
      serveBrowse((cursor) =>
        cursor === null ? browsePage(1, 3, 260, 7) : pending.response,
      );
      const user = userEvent.setup();
      renderReportedGrid();

      try {
        expect(await screen.findByText("Loading more...")).toBeVisible();
        expect(screen.getByRole("article", movie(1))).toBeVisible();
        expect.soft(report()).toHaveTextContent(/^films \/ 260 \/ 0$/);
      } finally {
        pending.release();
      }

      if (laterPage) {
        expect(await screen.findByRole("article", movie(4))).toBeVisible();
      } else {
        const retry = await screen.findByRole("button", { name: "Try again" });
        expect.soft(report()).toHaveTextContent(/^films \/ 260 \/ 0$/);
        serveBrowse(() => browsePage(4, 1, 260));
        await user.click(retry);
        expect(await screen.findByRole("article", movie(4))).toBeVisible();
      }
      expect(report()).toHaveTextContent(/^films \/ 260 \/ 0$/);
    },
  );

  it("reports the films drawn during a refresh and updates the total when it ends", async () => {
    const pending = holdBrowsePage(browsePage(2, 1));
    serveBrowse(() => browsePage(1, 1, 19));
    const user = userEvent.setup();
    renderReportedGrid();
    await screen.findByRole("article", movie(1));
    serveBrowse(() => pending.response);

    try {
      await user.click(screen.getByRole("button", { name: "Reload results" }));
      expect(screen.getByRole("article", movie(1))).toBeVisible();
      expect.soft(report()).toHaveTextContent(/^films \/ 19 \/ 0$/);
    } finally {
      pending.release();
    }

    expect(await screen.findByRole("article", movie(2))).toBeVisible();
    expect(report()).toHaveTextContent(/^films \/ 1 \/ 0$/);
  });

  it("counts a retry of a failed first read only once it ends", async () => {
    const pending = holdBrowsePage(browsePage(1, 1));
    serveBrowse(() => undefined);
    const user = userEvent.setup();
    renderReportedGrid();

    const retry = await screen.findByRole("button", { name: "Try again" });
    expect.soft(report()).toHaveTextContent(/^failed \/ 0$/);
    serveBrowse(() => pending.response);
    try {
      await user.click(retry);
      expect(await screen.findByText("Loading results...")).toBeVisible();
      expect.soft(report()).toHaveTextContent(/^loading \/ 0$/);
    } finally {
      pending.release();
    }

    expect(await screen.findByRole("article", movie(1))).toBeVisible();
    await waitFor(() =>
      expect(report()).toHaveTextContent(/^films \/ 1 \/ 1$/),
    );
  });

  it("reports empty results and counts completed retries while a failed refresh stays drawn", async () => {
    const pending = holdBrowsePage(undefined);
    serveBrowse(() => browsePage(1, 0));
    const user = userEvent.setup();
    renderReportedGrid();

    expect(
      await screen.findByText("No films match your filters."),
    ).toBeVisible();
    expect.soft(report()).toHaveTextContent(/^empty \/ 0$/);
    serveBrowse(() => undefined);
    await user.click(screen.getByRole("button", { name: "Reload results" }));
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect.soft(report()).toHaveTextContent(/^failed \/ 0$/);

    serveBrowse(() => pending.response);
    try {
      await user.click(retry);
      expect(retry).toBeVisible();
      expect.soft(report()).toHaveTextContent(/^failed \/ 0$/);
    } finally {
      pending.release();
    }
    await waitFor(() => expect(report()).toHaveTextContent(/^failed \/ 1$/));

    serveBrowse(() => browsePage(1, 0));
    await user.click(retry);
    expect(
      await screen.findByText("No films match your filters."),
    ).toBeVisible();
    await waitFor(() => expect(report()).toHaveTextContent(/^empty \/ 2$/));
  });

  it("reports the new list after leaving a retry and clears the report when the grid goes away", async () => {
    const pending = holdBrowsePage(browsePage(1, 1));
    let retryOriginal = false;
    serveBrowse((_, params) => {
      if (params.get("genres") === "12") return browsePage(2, 1);
      return retryOriginal ? pending.response : undefined;
    });
    const user = userEvent.setup();
    renderReportedGrid();

    const retry = await screen.findByRole("button", { name: "Try again" });
    retryOriginal = true;
    try {
      await user.click(retry);
      await screen.findByText("Loading results...");
      await user.click(screen.getByRole("link", { name: "Adventure results" }));
      expect(await screen.findByRole("article", movie(2))).toBeVisible();
      expect.soft(reportedList()).toHaveTextContent("Current list");
    } finally {
      pending.release();
    }
    expect(report()).toHaveTextContent(/^films \/ 1 \/ 0$/);
    await user.click(screen.getByRole("button", { name: "Hide films" }));
    expect(report()).toBeEmptyDOMElement();
    expect(reportedList()).toBeEmptyDOMElement();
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
