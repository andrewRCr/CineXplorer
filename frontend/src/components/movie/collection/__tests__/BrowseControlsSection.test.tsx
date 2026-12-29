import { act, render, screen } from "@tests/helpers/test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import BrowseControlsSection from "@/components/movie/collection/BrowseControlsSection";

describe("once the page is past the filter row's threshold", () => {
  const row = () => screen.getByTestId("collapsible-sub-nav");

  const renderRow = () =>
    render(
      <>
        <BrowseControlsSection
          showControls
          isAdvancedPanelOpen={false}
          browseParams={DEFAULT_BROWSE_PARAMS}
          onBrowseParamsChange={vi.fn()}
          onToggleAdvancedPanel={vi.fn()}
        />
        <button>Outside filters</button>
      </>,
    );

  /** move the page as one scrolled frame, as a browser reports it */
  async function scrollTo(y: number) {
    vi.stubGlobal("scrollY", y);
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
  }

  beforeEach(() => {
    vi.stubGlobal("scrollY", 0);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
      5000,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("keeps the row for 15px more after one of its lists closes", async () => {
    const user = userEvent.setup();
    renderRow();
    const sort = screen.getByRole("combobox", { name: "Sort by" });
    await user.click(sort);
    expect(sort).toHaveAttribute("aria-expanded", "true");
    await scrollTo(400);
    expect(row()).not.toHaveAttribute("inert");

    await user.click(sort);
    expect(sort).toHaveAttribute("aria-expanded", "false");
    // a mouse press leaves no focus ring, so focus on the list's button doesn't hold the row
    act(() => sort.blur());
    await scrollTo(414);
    expect(row()).not.toHaveAttribute("inert");
    await scrollTo(415);
    expect(row()).toHaveAttribute("inert");
  });

  it("lets the row go on the next move down after keyboard focus leaves it", async () => {
    const user = userEvent.setup();
    renderRow();
    for (const name of [
      "Genre",
      "Year",
      "Rating",
      "Certification",
      "Language",
    ]) {
      await user.tab();
      expect(screen.getByRole("button", { name })).toHaveFocus();
    }
    await user.tab();
    expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveFocus();
    await scrollTo(400);
    expect(row()).not.toHaveAttribute("inert");

    act(() => screen.getByRole("button", { name: "Outside filters" }).focus());
    await scrollTo(401);
    expect(row()).toHaveAttribute("inert");
  });
});
