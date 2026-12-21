import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import VirtualizedMovieGrid from "../../VirtualizedMovieGrid";
import { browsePage, renderBrowseGrid, serveBrowse } from "./grid-test-utils";

describe("VirtualizedMovieGrid paging errors", () => {
  beforeEach(async () => {
    sessionStorage.clear();
    measuredCollectionGeometry();
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(824);
    vi.stubGlobal("innerHeight", 600);
    await act(async () => window.scrollTo(0, 0));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it("keeps the results, stops requesting the refused page and resumes after Retry", async () => {
    let allowSecondPage = false;
    const cursors = serveBrowse((cursor) => {
      if (cursor === null) return browsePage(1, 3, 5, 2);
      if (cursor === "2" && allowSecondPage) return browsePage(4, 1, 5, 3);
      if (cursor === "3") return browsePage(5, 1);
      return undefined;
    });
    const user = userEvent.setup();
    renderBrowseGrid("/browse", <VirtualizedMovieGrid />);

    const retry = await screen.findByRole("button", { name: "Retry" });
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 2000)));
    expect(cursors).toEqual([null, "2"]);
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
    expect(cursors).toEqual([null, "2", "2", "3"]);
    expect(
      screen.queryByRole("button", { name: "Retry" }),
    ).not.toBeInTheDocument();
  });

  it("loads the new results and clears a refused page error when a filter changes", async () => {
    const cursors = serveBrowse((cursor, params) => {
      if (cursor !== null) return undefined;
      if (params.get("genres") === "12") return browsePage(25, 1);
      return browsePage(1, 3, 4, 2);
    });
    const user = userEvent.setup();
    renderBrowseGrid(
      "/browse",
      <>
        <Link to="?genres=12">Adventure results</Link>
        <VirtualizedMovieGrid />
      </>,
    );

    expect(await screen.findByRole("button", { name: "Retry" })).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Adventure results" }));

    expect(
      await screen.findByRole("article", { name: "Movie 25" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Retry" }),
    ).not.toBeInTheDocument();
    expect(cursors).toEqual([null, "2", null]);
  });

  it("still shows an initial error and retries the first page", async () => {
    let allowFirstPage = false;
    const cursors = serveBrowse(() =>
      allowFirstPage ? browsePage(1, 1) : undefined,
    );
    const user = userEvent.setup();
    renderBrowseGrid("/browse", <VirtualizedMovieGrid />);

    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(retry).toBeVisible();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();

    allowFirstPage = true;
    await user.click(retry);
    await waitFor(() => expect(cursors).toEqual([null, null]));
    expect(
      await screen.findByRole("article", { name: "Movie 1" }),
    ).toBeVisible();
  });
});
