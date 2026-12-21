import { useState } from "react";
import { act, fireEvent, render, screen } from "@tests/helpers/test-renderer";
import { expect, it, vi } from "vitest";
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
