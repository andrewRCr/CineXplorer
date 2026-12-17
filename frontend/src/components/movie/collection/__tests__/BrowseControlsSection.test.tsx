import { useState } from "react";
import { act, fireEvent, render, screen } from "@tests/helpers/test-renderer";
import { expect, it, vi } from "vitest";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import BrowseControlsSection from "../BrowseControlsSection";

it("discards an unfinished edit before a scroll close moves focus", () => {
  vi.useFakeTimers();
  try {
    const onBrowseParamsChange = vi.fn();
    function Filters() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <BrowseControlsSection
            showControls
            isAdvancedPanelOpen={open}
            browseParams={{ ...DEFAULT_BROWSE_PARAMS, minYear: "2000" }}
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
    const year = screen.getByPlaceholderText("1900");
    act(() => year.focus());
    fireEvent.change(year, { target: { value: "20" } });
    vi.stubGlobal("scrollY", 450);
    fireEvent.scroll(window);
    act(() => vi.advanceTimersByTime(50));
    expect(
      screen.getByRole("button", { name: "Outside filters" }),
    ).toHaveFocus();
    expect(screen.getByTestId("collapsible-sub-nav-drawer")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    act(() => vi.advanceTimersByTime(500));
    expect(onBrowseParamsChange).not.toHaveBeenCalled();
    expect(year).toHaveValue(2000);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
