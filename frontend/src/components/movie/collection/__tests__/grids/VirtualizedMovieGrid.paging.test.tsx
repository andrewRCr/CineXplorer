import { useQueryClient } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import VirtualizedMovieGrid from "@/components/movie/collection/VirtualizedMovieGrid";
import {
  getSavedScrollPosition,
  getScrollKeys,
  saveScrollPosition,
} from "@/components/movie/collection/shared/scrollStorage";
import { browsePage, renderBrowseGrid, serveBrowse } from "./grid-test-utils";

const scrollTo = (y: number) => act(async () => window.scrollTo(0, y));
const returning = { pathname: "/browse", state: { restoreScroll: true } };

function ReloadResults() {
  const client = useQueryClient();
  return (
    <button
      onClick={() =>
        void client.invalidateQueries({ queryKey: ["movies", "virtualized"] })
      }
    >
      Reload results
    </button>
  );
}

async function savePosition(y: number) {
  await scrollTo(y);
  await waitFor(() => {
    expect(
      getScrollKeys().some((key) => getSavedScrollPosition(key) === y),
    ).toBe(true);
  });
  const key = getScrollKeys().find((key) => getSavedScrollPosition(key) === y);
  if (!key) throw new Error("Expected a saved Browse position");
  return key;
}

describe("VirtualizedMovieGrid paging errors", () => {
  beforeEach(async () => {
    sessionStorage.clear();
    measuredCollectionGeometry();
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(824);
    vi.stubGlobal("innerHeight", 600);
    await scrollTo(0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it("keeps the results, stops requesting the refused page and resumes after Try again", async () => {
    let allowSecondPage = false;
    const cursors = serveBrowse((cursor) => {
      if (cursor === null) return browsePage(1, 3, 260, 7);
      if (cursor === "7" && allowSecondPage) return browsePage(4, 1, 260, 13);
      if (cursor === "13") return browsePage(5, 1, 260);
      return undefined;
    });
    const user = userEvent.setup();
    renderBrowseGrid("/browse", <VirtualizedMovieGrid />);

    const retry = await screen.findByRole("button", { name: "Try again" });
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 2000)));
    expect(cursors).toEqual([null, "7"]);
    const firstMovie = screen.getByRole("article", { name: "Movie 1" });
    expect(firstMovie).toBeVisible();
    expect(firstMovie.compareDocumentPosition(retry)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    allowSecondPage = true;
    await user.click(retry);

    expect(
      await screen.findByRole("article", { name: "Movie 5" }),
    ).toBeVisible();
    expect(cursors).toEqual([null, "7", "7", "13"]);
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
  });

  it("loads the new results and clears a refused page error when a filter changes", async () => {
    const cursors = serveBrowse((cursor, params) => {
      if (params.get("genres") === "12") {
        if (cursor === null) return browsePage(25, 3, 140, 7);
        if (cursor === "7") return browsePage(28, 1, 140);
      } else if (cursor === null) return browsePage(1, 3, 140, 7);
      return undefined;
    });
    const user = userEvent.setup();
    renderBrowseGrid(
      "/browse",
      <>
        <Link to="?genres=12">Adventure results</Link>
        <VirtualizedMovieGrid />
      </>,
    );

    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Adventure results" }));

    expect(
      await screen.findByRole("article", { name: "Movie 28" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
    expect(cursors).toEqual([null, "7", null, "7"]);
  });

  it("refetches the loaded pages on Try again after a reload fails", async () => {
    vi.stubGlobal("innerHeight", 240);
    let phase: "first load" | "failed reload" | "recovered" = "first load";
    const cursors = serveBrowse((cursor) => {
      const offset = phase === "first load" ? 0 : 100;
      if (cursor === null) return browsePage(1 + offset, 20, 60, 2);
      if (cursor === "2" && phase !== "failed reload") {
        return browsePage(21 + offset, 20, 60, 3);
      }
      if (cursor === "3") return browsePage(41 + offset, 20, 60);
      return undefined;
    });
    const user = userEvent.setup();
    renderBrowseGrid(
      "/browse",
      <>
        <ReloadResults />
        <VirtualizedMovieGrid />
      </>,
    );

    await screen.findByRole("article", { name: "Movie 1" });
    await scrollTo(820);
    await screen.findByRole("article", { name: "Movie 21" });
    phase = "failed reload";
    await user.click(screen.getByRole("button", { name: "Reload results" }));
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("article", { name: "Movie 21" })).toBeVisible();
    expect(cursors).toEqual([null, "2", null, "2"]);

    phase = "recovered";
    await user.click(retry);
    expect(
      await screen.findByRole("article", { name: "Movie 121" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("article", { name: "Movie 21" }),
    ).not.toBeInTheDocument();
    expect(cursors).toEqual([null, "2", null, "2", null, "2"]);
  });

  it("resets to the top on a first-page error during a saved return", async () => {
    let failFirstPage = false;
    const cursors = serveBrowse(() =>
      failFirstPage ? undefined : browsePage(1, 20),
    );
    const user = userEvent.setup();
    const firstVisit = renderBrowseGrid("/browse", <VirtualizedMovieGrid />);
    await screen.findByRole("article", { name: "Movie 1" });
    await savePosition(820);
    firstVisit.unmount();
    await scrollTo(820);
    failFirstPage = true;
    renderBrowseGrid("/browse", <VirtualizedMovieGrid />, returning);

    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(retry).toBeVisible();
    expect(window.scrollY).toBe(0);
    expect(screen.queryByRole("article")).not.toBeInTheDocument();

    failFirstPage = false;
    await user.click(retry);
    expect(
      await screen.findByRole("article", { name: "Movie 1" }),
    ).toBeVisible();
    expect(window.scrollY).toBe(0);
    expect(cursors).toEqual([null, null, null]);
  });

  it("saves a new position after a refused continuation during a deep return", async () => {
    vi.stubGlobal("innerHeight", 240);
    let phase: "first visit" | "return" | "recovered" = "first visit";
    const cursors = serveBrowse((cursor) => {
      if (cursor === null) {
        return phase === "first visit"
          ? browsePage(1, 20)
          : browsePage(1, 20, 80, 2);
      }
      if (cursor === "2" && phase === "recovered")
        return browsePage(21, 20, 80, 3);
      return undefined;
    });
    const user = userEvent.setup();
    const firstVisit = renderBrowseGrid("/browse", <VirtualizedMovieGrid />);
    await screen.findByRole("article", { name: "Movie 1" });
    const key = await savePosition(820);
    firstVisit.unmount();
    saveScrollPosition(key, 2700);
    await scrollTo(0);

    // the browser clamps a scroll to the document's current extent as pages arrive
    let scrollLimit = 820;
    const scroll = vi.mocked(window.scrollTo).getMockImplementation();
    if (!scroll) throw new Error("Expected measured scroll geometry");
    vi.mocked(window.scrollTo).mockImplementation(
      (value: number | ScrollToOptions, y?: number) => {
        const top = typeof value === "number" ? (y ?? 0) : (value.top ?? 0);
        scroll(0, Math.min(scrollLimit, top));
      },
    );

    phase = "return";
    renderBrowseGrid("/browse", <VirtualizedMovieGrid />, returning);
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(window.scrollY).toBe(820);
    // the initial scroll guard must finish before a new position can be saved
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 360)));
    await savePosition(755);
    expect(getSavedScrollPosition(key)).toBe(755);

    scrollLimit = 1900;
    phase = "recovered";
    await user.click(retry);
    expect(
      await screen.findByRole("article", { name: "Movie 21" }),
    ).toBeVisible();
    expect(window.scrollY).toBe(755);
    expect(cursors).toEqual([null, null, "2", "2"]);
  });
});
