import { onlineManager } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw/http";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  filmPage,
  prepareLibrary,
  renderLibrary,
} from "@tests/helpers/library";
import userEvent from "@testing-library/user-event";
import { gate } from "@tests/helpers/web-locks";
import {
  expectLoadingCards,
  scrollLibrary,
  storedFilm,
} from "@tests/helpers/library";
import LibraryGrid, {
  type LibraryGridProps,
} from "@/components/movie/library/LibraryGrid";
import { useLibraryGridRead } from "@/hooks/movie/useLibraryGridRead";

const url = `${apiBaseUrl}/user-movie-data/movies`;
const estimatedPageHeight = 50 * (296.5 + 20);
beforeEach(prepareLibrary);
afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function GridWithRead(props: Omit<LibraryGridProps, "read">) {
  const read = useLibraryGridRead(props.params);
  return <LibraryGrid {...props} read={read} />;
}

function grid() {
  return renderLibrary(
    <GridWithRead
      params={{ watchlist: true }}
      source="watchlist"
      errorMessage="Couldn't load your watchlist."
      empty={<p>Empty collection</p>}
    />,
  );
}
it("reads a hundred cards and lays out measured fluid rows", async () => {
  server.use(
    http.get(url, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(Object.fromEntries(params)).toMatchObject({
        watchlist: "true",
        page: "1",
        page_size: "100",
      });
      return HttpResponse.json(filmPage([1, 2, 3, 4, 5, 6]));
    }),
  );
  grid();
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
  const rows = screen.getAllByRole("row");
  expect(rows).toHaveLength(3);
  const firstRow = rows[0];
  if (!firstRow) throw new Error("Missing first row");
  expect(within(firstRow).getByRole("link", { name: "Film 2" })).toBeVisible();
  expect(rows[2]).toHaveStyle({ transform: "translateY(640px)" });
});

it.each([
  { width: 304, sort: "title", rowHeight: 244 },
  { width: 374, sort: "title", rowHeight: 296.5 },
  { width: 374, sort: "watched", rowHeight: 324.5 },
])(
  "estimates rows in a $width px grid sorted by $sort",
  async ({ width, sort, rowHeight }) => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(
      width,
    );
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
      function (this: HTMLElement) {
        return this.hasAttribute("data-index") ? rowHeight : 0;
      },
    );
    server.use(
      http.get(url, () =>
        HttpResponse.json(
          filmPage(Array.from({ length: 100 }, (_, index) => index + 1)),
        ),
      ),
    );
    renderLibrary(
      <GridWithRead
        params={{ watched: true }}
        source="library"
        errorMessage="Couldn't load your library."
        cellFooter={sort === "watched" ? () => "Nov 14, 2026" : undefined}
      />,
    );
    const grid = await screen.findByRole("grid", { name: "Films" });
    const rows = within(grid).getAllByRole("row");
    const [firstRow] = rows;
    if (!firstRow) throw new Error("Missing first row");
    expect(rows.length).toBeLessThan(50);
    expect(within(firstRow).getAllByRole("gridcell")).toHaveLength(2);
    expect(grid).toHaveStyle({ height: `${50 * rowHeight + 49 * 20}px` });
  },
);

function GridBelowSection() {
  const aboveRef = useRef<HTMLElement>(null);
  return (
    <>
      <section ref={aboveRef} aria-label="Above the films" />
      <GridWithRead
        params={{ watchlist: true }}
        source="watchlist"
        errorMessage="Couldn't load your watchlist."
        empty={<p>Empty collection</p>}
        aboveRef={aboveRef}
      />
    </>
  );
}

it.each([
  ["arrives", 0, 320, 35, 33],
  ["grows", 320, 640, 33, 31],
  ["goes away", 640, 0, 31, 35],
] as const)(
  "updates the visible grid rows when the section above %s",
  async (_change, initialHeight, nextHeight, initialFilm, nextFilm) => {
    measuredCollectionGeometry();
    let height: number = initialHeight;
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(
      () => new DOMRect(0, height - window.scrollY, 374, 0),
    );
    const above = "Above the films";
    const deliveries = new Map<Element, (size: number) => void>();
    class LayoutObserver extends ResizeObserver {
      constructor(private notify: ResizeObserverCallback) {
        super(notify);
      }
      override observe(target: Element, options?: ResizeObserverOptions) {
        super.observe(target, options);
        if (target.getAttribute("aria-label") !== above) return;
        deliveries.set(target, (blockSize) => {
          const size = { blockSize, inlineSize: 374 };
          this.notify(
            [
              {
                target,
                contentRect: new DOMRect(0, 0, 374, blockSize),
                borderBoxSize: [size],
                contentBoxSize: [size],
                devicePixelContentBoxSize: [size],
              },
            ],
            this,
          );
        });
      }
    }
    vi.stubGlobal("ResizeObserver", LayoutObserver);
    server.use(
      http.get(url, ({ request }) =>
        libraryMoviesResponse(
          request,
          Array.from({ length: 100 }, (_, index) => storedFilm(index + 1)),
        ),
      ),
    );
    renderLibrary(<GridBelowSection />);
    const films = await screen.findByRole("grid", { name: "Films" });
    await within(films).findByRole("article", { name: "Film 1" });
    for (let offset = 500; offset <= 6000; offset += 500)
      await scrollLibrary(offset);
    await scrollLibrary(6390);
    const firstFilm = (id: number) => {
      const firstRow = within(films).getAllByRole("row")[0];
      if (!firstRow) throw new Error("Missing first visible row");
      return within(firstRow).getByRole("article", { name: `Film ${id}` });
    };
    await waitFor(() => expect(firstFilm(initialFilm)).toBeVisible());

    const section = screen.getByRole("region", { name: above });
    await act(async () => {
      height = nextHeight;
      deliveries.get(section)?.(nextHeight);
    });
    await waitFor(() => expect(firstFilm(nextFilm)).toBeVisible());
  },
);

it("shows placeholders while waiting, then retries a failed first page", async () => {
  const pending = gate();
  let failed = true;
  server.use(
    http.get(url, async () => {
      await pending.wait;
      return failed
        ? HttpResponse.json({ detail: "Unavailable" }, { status: 503 })
        : HttpResponse.json(filmPage([1]));
    }),
  );
  grid();
  expectLoadingCards();
  pending.release();
  expect(
    await screen.findByText("Couldn't load your watchlist."),
  ).toBeVisible();
  failed = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
});

it("waits for the first grid read offline and reads once when online", async () => {
  const reads: string[] = [];
  server.use(
    http.get(url, ({ request }) => {
      reads.push(request.url);
      return HttpResponse.json(filmPage([1]));
    }),
  );
  onlineManager.setOnline(false);
  grid();

  expectLoadingCards();
  expect(screen.queryByText("Empty collection")).not.toBeInTheDocument();
  expect(reads).toHaveLength(0);

  onlineManager.setOnline(true);
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
  expect(
    screen.queryByRole("status", { name: "Loading films" }),
  ).not.toBeInTheDocument();
  expect(reads).toHaveLength(1);
});

it("shows placeholders in place of films it has read until it may draw them", async () => {
  server.use(http.get(url, () => HttpResponse.json(filmPage([1]))));
  function HeldGrid() {
    const params = { watchlist: true };
    const read = useLibraryGridRead(params);
    const [isHeld, setHeld] = useState(true);
    return (
      <>
        <output aria-label="Read">
          {read.isSuccess ? "success" : "waiting"}
        </output>
        <button onClick={() => setHeld(false)}>Draw</button>
        <LibraryGrid
          params={params}
          read={read}
          source="watchlist"
          errorMessage="Couldn't load your watchlist."
          waitForFirstLoad={isHeld}
        />
      </>
    );
  }
  renderLibrary(<HeldGrid />);
  const loading = { name: "Loading films" };
  expectLoadingCards();
  await waitFor(() =>
    expect(screen.getByRole("status", { name: "Read" })).toHaveTextContent(
      "success",
    ),
  );
  expectLoadingCards();
  expect(
    screen.queryByRole("link", { name: "Film 1" }),
  ).not.toBeInTheDocument();

  await userEvent.setup().click(screen.getByRole("button", { name: "Draw" }));
  expect(await screen.findByRole("link", { name: "Film 1" })).toBeVisible();
  expect(screen.queryByRole("status", loading)).not.toBeInTheDocument();
});

it("ends an empty collection at the first page", async () => {
  const pages: string[] = [];
  server.use(
    http.get(url, ({ request }) => {
      pages.push(new URL(request.url).searchParams.get("page") ?? "");
      return HttpResponse.json(filmPage([], 1, 0));
    }),
  );
  grid();
  expect(await screen.findByText("Empty collection")).toBeVisible();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 200));
  });
  expect(pages).toEqual(["1"]);
});

it("retries a later page, drops repeats and stops at the last page", async () => {
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
  });
  measuredCollectionGeometry((deliver) => requestAnimationFrame(deliver));
  // the virtualizer defers row measurements while it counts the page as scrolling, and stops counting 150 ms of real
  // time after the last scroll event. settled means no frame is pending and the position held through a longer wait.
  async function settleMeasurements() {
    for (let round = 0; round < 20; round++) {
      await act(async () => {
        await vi.runOnlyPendingTimersAsync();
      });
      if (vi.getTimerCount() > 0) continue;
      const position = window.scrollY;
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
      });
      if (vi.getTimerCount() === 0 && window.scrollY === position) return;
    }
    throw new Error("Row measurements did not settle");
  }
  const entered = gate();
  const failure = gate();
  let fail = true;
  const reads: number[] = [];
  server.use(
    http.get(url, async ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get("page"));
      reads.push(page);
      if (page === 2 && fail) {
        entered.release();
        await failure.wait;
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
      }
      return HttpResponse.json({
        ...filmPage(
          page === 1
            ? Array.from({ length: 100 }, (_, i) => i + 1)
            : [100, 101],
          page,
          2,
        ),
        total_results: 102,
      });
    }),
  );
  grid();
  await screen.findAllByRole("link", { name: "Film 1" });
  await scrollLibrary(estimatedPageHeight - 600);
  await act(async () => {
    await entered.wait;
  });
  // finish measurement compensation while the failed response is still held
  await settleMeasurements();
  const beforeFailure = window.scrollY;
  expect(beforeFailure).toBeGreaterThan(0);
  failure.release();
  expect(
    await screen.findByText("Couldn't load your watchlist."),
  ).toBeVisible();
  expect(window.scrollY).toBe(beforeFailure);
  await settleMeasurements();
  expect(window.scrollY).toBe(beforeFailure);
  fail = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("link", { name: "Film 101" })).toBeVisible();
  const cells = screen.getAllByRole("gridcell");
  expect(
    cells.filter(
      (cell) =>
        within(cell).queryAllByRole("link", { name: "Film 100" }).length > 0,
    ),
  ).toHaveLength(1);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 200));
  });
  expect(reads).toEqual([1, 2, 2]);
});

it("refetches loaded pages in order after a save without reading ahead during the refetch", async () => {
  const held = gate();
  const entered = gate();
  let changed = false;
  const reads: number[] = [];
  server.use(
    http.get(url, async ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get("page"));
      reads.push(page);
      if (changed && page === 1) {
        entered.release();
        await held.wait;
      }
      return HttpResponse.json({
        ...filmPage(
          page < 3
            ? Array.from(
                { length: 100 },
                (_, i) => i + (page - 1) * 100 + (changed ? 2 : 1),
              )
            : [changed ? 202 : 201],
          page,
          3,
        ),
        total_results: 201,
      });
    }),
    http.patch(`${apiBaseUrl}/user-movie-data/1`, () => {
      changed = true;
      const previous = storedFilm(1).user_movie_data;
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({ ...previous, user_on_watchlist: false }),
          previous,
        ),
      );
    }),
  );
  grid();
  await screen.findAllByRole("link", { name: "Film 1" });
  await scrollLibrary(estimatedPageHeight - 600);
  await screen.findAllByRole("link", { name: "Film 101" });
  await scrollLibrary(0);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Actions for Film 1" }));
  const menu = await screen.findByRole("menu");
  await user.click(
    within(menu).getByRole("menuitemcheckbox", { name: "Watchlist" }),
  );
  try {
    await act(async () => {
      await entered.wait;
    });
    await waitFor(() => expect(menu).not.toBeInTheDocument());
    await scrollLibrary(2 * estimatedPageHeight - 600);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    expect(reads).toEqual([1, 2, 1]);
  } finally {
    await act(async () => {
      held.release();
    });
  }
  expect(await screen.findByRole("link", { name: "Film 201" })).toBeVisible();
  expect(reads.slice(0, 4)).toEqual([1, 2, 1, 2]);
  await scrollLibrary(0);
  await waitFor(() =>
    expect(screen.queryAllByRole("link", { name: "Film 1" })).toHaveLength(0),
  );
});

it("retries a save refetch on a complete list instead of reading a next page", async () => {
  let changed = false;
  let fail = false;
  const reads: string[] = [];
  server.use(
    http.get(url, ({ request }) => {
      reads.push(new URL(request.url).searchParams.get("page") ?? "");
      if (fail)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
      return HttpResponse.json(filmPage(changed ? [] : [1]));
    }),
    http.patch(`${apiBaseUrl}/user-movie-data/1`, () => {
      changed = true;
      fail = true;
      const previous = storedFilm(1).user_movie_data;
      return HttpResponse.json(
        mockMovieSave(
          createMockUserMovieData({ ...previous, user_on_watchlist: false }),
          previous,
        ),
      );
    }),
  );
  grid();
  await screen.findAllByRole("link", { name: "Film 1" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Actions for Film 1" }));
  await user.click(screen.getByRole("menuitemcheckbox", { name: "Watchlist" }));
  await screen.findByText("Couldn't load your watchlist.");
  fail = false;
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Empty collection")).toBeVisible();
  expect(reads).toEqual(["1", "1", "1"]);
  expect(screen.queryAllByRole("link", { name: "Film 1" })).toHaveLength(0);
});
