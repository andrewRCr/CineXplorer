import { expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { CollapsibleSubNav } from "@/components/layout/CollapsibleSubNav";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import AdvancedFiltersPanel from "../AdvancedFiltersPanel";
import QuickBrowseBar from "../QuickBrowseBar";

function withDebounceClock(test: () => void) {
  vi.useFakeTimers();
  try {
    test();
  } finally {
    vi.useRealTimers();
  }
}

it.each([
  ["1900", "2001", "minYear"],
  ["0.0", "6", "minRating"],
])(
  "applies %s after a panel re-render during debounce",
  (placeholder, draft, key) => {
    withDebounceClock(() => {
      const onChange = vi.fn();
      const { rerender } = render(
        <AdvancedFiltersPanel
          browseParams={DEFAULT_BROWSE_PARAMS}
          onBrowseParamsChange={onChange}
        />,
      );
      fireEvent.change(screen.getByPlaceholderText(placeholder), {
        target: { value: draft },
      });
      act(() => vi.advanceTimersByTime(250));
      rerender(
        <AdvancedFiltersPanel
          browseParams={{ ...DEFAULT_BROWSE_PARAMS, language: "en" }}
          onBrowseParamsChange={onChange}
        />,
      );
      expect(onChange).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(250));
      expect(onChange).toHaveBeenCalledTimes(1);
      const [update] = onChange.mock.calls[0] ?? [];
      expect(update(DEFAULT_BROWSE_PARAMS)).toMatchObject({ [key]: draft });
    });
  },
);

it("discards drafts in focused and previously focused fields", () => {
  withDebounceClock(() => {
    const panel = createRef<{ discardUnappliedEdits: () => void }>();
    const onChange = vi.fn();
    render(
      <AdvancedFiltersPanel
        ref={panel}
        browseParams={{
          ...DEFAULT_BROWSE_PARAMS,
          minYear: "2000",
          minRating: "5",
        }}
        onBrowseParamsChange={onChange}
      />,
    );
    const year = screen.getByPlaceholderText("1900");
    const rating = screen.getByPlaceholderText("0.0");
    act(() => year.focus());
    fireEvent.change(year, { target: { value: "2001" } });
    act(() => rating.focus());
    fireEvent.change(rating, { target: { value: "11" } });
    expect(rating).toHaveFocus();

    act(() => panel.current?.discardUnappliedEdits());
    act(() => vi.advanceTimersByTime(500));

    expect(onChange).not.toHaveBeenCalled();
    expect(year).toHaveValue(2000);
    expect(rating).toHaveValue(5);
  });
});

it("leaves the applied year when a discard is followed by blur in the same tick", () => {
  withDebounceClock(() => {
    const panel = createRef<{ discardUnappliedEdits: () => void }>();
    const onChange = vi.fn();
    render(
      <>
        <AdvancedFiltersPanel
          ref={panel}
          browseParams={{ ...DEFAULT_BROWSE_PARAMS, minYear: "2000" }}
          onBrowseParamsChange={onChange}
        />
        <button>Outside filters</button>
      </>,
    );
    const year = screen.getByPlaceholderText("1900");
    act(() => year.focus());
    fireEvent.change(year, { target: { value: "20" } });
    const outside = screen.getByRole("button", { name: "Outside filters" });

    act(() => {
      panel.current?.discardUnappliedEdits();
      outside.focus();
    });
    act(() => vi.advanceTimersByTime(500));

    expect(outside).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    expect(year).toHaveValue(2000);
  });
});

it("connects the Language label to its selector", () => {
  render(
    <AdvancedFiltersPanel
      browseParams={DEFAULT_BROWSE_PARAMS}
      onBrowseParamsChange={() => undefined}
    />,
  );
  expect(screen.getByRole("combobox", { name: "Language" })).toBeVisible();
});

function Filters({ closedByPage = false }: { closedByPage?: boolean }) {
  const [requestedOpen, setRequestedOpen] = useState(false);
  const open = requestedOpen && !closedByPage;
  const toggle = () => setRequestedOpen((previous) => !previous);
  return (
    <CollapsibleSubNav
      isCollapsed={false}
      isDrawerOpen={open}
      drawerContent={
        <AdvancedFiltersPanel
          browseParams={DEFAULT_BROWSE_PARAMS}
          onBrowseParamsChange={() => undefined}
          isDrawerOpen={open}
          onToggleCollapse={toggle}
        />
      }
    >
      <QuickBrowseBar
        browseParams={DEFAULT_BROWSE_PARAMS}
        onBrowseParamsChange={() => undefined}
        isAdvancedOpen={open}
        onToggleAdvanced={toggle}
      />
    </CollapsibleSubNav>
  );
}

it("returns focus to the opener when the drawer's Collapse button closes it", async () => {
  const user = userEvent.setup();
  render(<Filters />);
  const opener = screen.getByRole("button", { name: "Advanced filters" });
  await user.click(opener);
  const collapse = screen.getByRole("button", {
    name: "Collapse advanced filters",
  });
  collapse.focus();
  await user.keyboard("{Enter}");
  expect(opener).toHaveAttribute("aria-expanded", "false");
  expect(opener).toHaveFocus();
});

it("does not call focus on the opener when the page closes the focused drawer", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Filters />);
  const opener = screen.getByRole("button", { name: "Advanced filters" });
  await user.click(opener);
  const collapse = screen.getByRole("button", {
    name: "Collapse advanced filters",
  });
  collapse.focus();
  expect(collapse).toHaveFocus();

  rerender(<Filters closedByPage />);

  expect(opener).toHaveAttribute("aria-expanded", "false");
  expect(opener).not.toHaveFocus();
});
