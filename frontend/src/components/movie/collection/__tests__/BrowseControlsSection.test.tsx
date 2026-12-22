import { useState } from "react";
import { act, fireEvent, render, screen } from "@tests/helpers/test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import BrowseControlsSection from "@/components/movie/collection/BrowseControlsSection";

it("discards an unfinished edit before a scroll close moves focus", async () => {
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers();
  try {
    const user = userEvent.setup({
      advanceTimers: vi.advanceTimersByTimeAsync,
    });
    const onBrowseParamsChange = vi.fn();
    function Filters() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <BrowseControlsSection
            showControls
            isAdvancedPanelOpen={open}
            browseParams={DEFAULT_BROWSE_PARAMS}
            onBrowseParamsChange={onBrowseParamsChange}
            onToggleAdvancedPanel={() => setOpen((value) => !value)}
            onSetAdvancedPanelOpen={(value) => {
              screen.getByRole("button", { name: "Outside filters" }).focus();
              setOpen(value);
            }}
          />
          <button>Outside filters</button>
        </>
      );
    }

    vi.stubGlobal("scrollY", 0);
    render(<Filters />);
    const [year] = screen.getAllByRole("spinbutton");
    if (!year) throw new Error("Missing year field");
    await user.type(year, "20");
    vi.stubGlobal("scrollY", 450);
    fireEvent.scroll(window);
    act(() => vi.advanceTimersByTime(50));
    expect(
      screen.getByRole("button", { name: "Outside filters" }),
    ).toHaveFocus();
    expect(
      screen.getByRole("button", {
        name: "Advanced filters",
        hidden: true,
      }),
    ).toHaveAttribute("aria-expanded", "false");
    act(() => vi.advanceTimersByTime(500));
    expect(onBrowseParamsChange).not.toHaveBeenCalled();
    expect(year).toHaveValue(null);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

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
    const year = screen.getByRole("combobox", { name: "Year" });
    await user.click(year);
    expect(year).toHaveAttribute("aria-expanded", "true");
    await scrollTo(400);
    expect(row()).not.toHaveAttribute("inert");

    await user.click(year);
    expect(year).toHaveAttribute("aria-expanded", "false");
    // a mouse press leaves no focus ring, so focus on the list's button doesn't hold the row
    act(() => year.blur());
    await scrollTo(414);
    expect(row()).not.toHaveAttribute("inert");
    await scrollTo(415);
    expect(row()).toHaveAttribute("inert");
  });

  it("lets the row go on the next move down after keyboard focus leaves it", async () => {
    const user = userEvent.setup();
    renderRow();
    // Genre, Year, then Advanced filters
    for (let stop = 0; stop < 3; stop++) await user.tab();
    expect(
      screen.getByRole("button", { name: "Advanced filters" }),
    ).toHaveFocus();
    await scrollTo(400);
    expect(row()).not.toHaveAttribute("inert");

    act(() => screen.getByRole("button", { name: "Outside filters" }).focus());
    await scrollTo(401);
    expect(row()).toHaveAttribute("inert");
  });
});
