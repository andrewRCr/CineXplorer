import { expect, it, vi } from "vitest";
import { act, render, screen } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { CollapsibleSubNav } from "@/components/layout/CollapsibleSubNav";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import { useMovieCollectionState } from "@/hooks/movie/useMovieCollectionState";
import { parseBrowseParamsFromUrl } from "@/utilities/browseUrlSync";
import AdvancedFiltersPanel from "@/components/movie/browse/AdvancedFiltersPanel";
import type { AdvancedFiltersPanelHandle } from "@/components/movie/browse/AdvancedFiltersPanel";
import QuickBrowseBar from "../QuickBrowseBar";

async function withDebounceClock(
  test: (user: ReturnType<typeof userEvent.setup>) => Promise<void>,
) {
  // testing library recognizes fake clocks through the Jest timer API
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  try {
    await test(userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync }));
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function URLBackedFilters() {
  const { browseParams, onBrowseParamsChange } = useMovieCollectionState();
  const { search } = useLocation();
  return (
    <>
      <AdvancedFiltersPanel
        browseParams={browseParams}
        onBrowseParamsChange={onBrowseParamsChange}
      />
      <output>
        {browseParams.minYear}/{browseParams.minRating}
      </output>
      <p aria-label="Filter address">{search || "(no filters)"}</p>
      <Link to="/?minYear=2000&minRating=5">Earlier filters</Link>
      <Link to="/">Explore</Link>
    </>
  );
}

it("keeps navigated year and rating values past the pending edit deadlines", async () => {
  await withDebounceClock(async (user) => {
    render(<URLBackedFilters />);
    const [year, , rating] = screen.getAllByRole("spinbutton");
    if (!year || !rating) throw new Error("Missing filter fields");

    await user.type(year, "2001");
    await user.type(rating, "6");
    await advance(200);
    await user.click(screen.getByRole("link", { name: "Earlier filters" }));
    const address = screen.getByLabelText("Filter address");
    expect(address).toHaveTextContent("?minYear=2000&minRating=5");
    expect(year).toHaveValue(2000);
    expect(rating).toHaveValue(5);

    await advance(500);
    expect(address).toHaveTextContent("?minYear=2000&minRating=5");
    expect(year).toHaveValue(2000);
    expect(rating).toHaveValue(5);
  });
});

it("leaves a cleared rating empty when Explore replaces its pending edit", async () => {
  await withDebounceClock(async (user) => {
    render(<URLBackedFilters />);
    await user.click(screen.getByRole("link", { name: "Earlier filters" }));
    const [, , rating] = screen.getAllByRole("spinbutton");
    if (!rating) throw new Error("Missing rating field");
    await user.click(rating);
    await user.keyboard("{Control>}a{/Control}6");
    expect(rating).toHaveValue(6);
    await advance(200);
    await user.click(screen.getByRole("link", { name: "Explore" }));
    const address = screen.getByLabelText("Filter address");
    expect(address).toHaveTextContent("(no filters)");
    expect(rating).toHaveValue(null);

    await advance(500);
    expect(address).toHaveTextContent("(no filters)");
    expect(rating).toHaveValue(null);
  });
});

it("applies staggered edits on their original deadlines after the first updates the URL", async () => {
  await withDebounceClock(async (user) => {
    render(<URLBackedFilters />);
    const [minYear, , minRating] = screen.getAllByRole("spinbutton");
    if (!minYear || !minRating) throw new Error("Missing filter fields");
    const applied = screen.getByRole("status");
    await user.type(minYear, "2001");
    await advance(250);
    await user.type(minRating, "6");
    await advance(250);
    expect(applied).toHaveTextContent("2001/");
    expect(applied).not.toHaveTextContent("2001/6");
    await advance(250);
    expect(applied).toHaveTextContent("2001/6");
  });
});

it("discards drafts in focused and previously focused fields", async () => {
  await withDebounceClock(async (user) => {
    const panel = createRef<AdvancedFiltersPanelHandle>();
    const onChange = vi.fn();
    render(
      <AdvancedFiltersPanel
        ref={panel}
        browseParams={DEFAULT_BROWSE_PARAMS}
        onBrowseParamsChange={onChange}
      />,
    );
    const [minYear, maxYear, minRating, maxRating] =
      screen.getAllByRole("spinbutton");
    if (!minYear || !maxYear || !minRating || !maxRating)
      throw new Error("Missing filter fields");
    await user.type(minYear, "2001");
    await user.type(maxYear, "2002");
    await user.type(maxRating, "8");
    await user.type(minRating, "11");
    expect(minRating).toHaveFocus();
    expect(maxRating).toHaveValue(8);

    act(() => panel.current?.discardUnappliedEdits());
    await advance(500);

    expect(onChange).not.toHaveBeenCalled();
    for (const field of [minYear, maxYear, minRating, maxRating]) {
      expect(field).toHaveValue(null);
    }
  });
});

it("leaves the applied year when a discard is followed by blur in the same tick", async () => {
  await withDebounceClock(async (user) => {
    const panel = createRef<AdvancedFiltersPanelHandle>();
    const onChange = vi.fn();
    render(
      <>
        <AdvancedFiltersPanel
          ref={panel}
          browseParams={DEFAULT_BROWSE_PARAMS}
          onBrowseParamsChange={onChange}
        />
        <button>Outside filters</button>
      </>,
    );
    const [year] = screen.getAllByRole("spinbutton");
    if (!year) throw new Error("Missing year field");
    await user.type(year, "20");
    const outside = screen.getByRole("button", { name: "Outside filters" });

    act(() => {
      panel.current?.discardUnappliedEdits();
      outside.focus();
    });
    await advance(500);

    expect(outside).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    expect(year).toHaveValue(null);
  });
});

it("clamps an applied URL rating on ordinary blur after discard and reopen", async () => {
  const user = userEvent.setup();
  const panel = createRef<AdvancedFiltersPanelHandle>();
  const props = {
    ref: panel,
    browseParams: parseBrowseParamsFromUrl("?minRating=11"),
    onBrowseParamsChange: vi.fn(),
  };
  const { rerender } = render(<AdvancedFiltersPanel {...props} />);
  act(() => panel.current?.discardUnappliedEdits());
  rerender(<AdvancedFiltersPanel {...props} isDrawerOpen={false} />);
  rerender(<AdvancedFiltersPanel {...props} isDrawerOpen />);
  const [, , minRating, maxRating] = screen.getAllByRole("spinbutton");
  if (!minRating || !maxRating) throw new Error("Missing rating fields");

  await user.click(minRating);
  await user.tab();

  expect(maxRating).toHaveFocus();
  expect(minRating).toHaveValue(10);
});

it("does not reapply a pending value after Clear all filters", async () => {
  await withDebounceClock(async (user) => {
    render(<URLBackedFilters />);
    const [year, , rating] = screen.getAllByRole("spinbutton");
    if (!year || !rating) throw new Error("Missing filter fields");
    const applied = screen.getByRole("status");
    await user.type(year, "2001");
    await advance(500);
    expect(applied).toHaveTextContent(/^2001\/$/);

    await user.type(rating, "6");
    await user.click(screen.getByRole("button", { name: "Clear all filters" }));
    await advance(500);

    expect(applied).toHaveTextContent(/^\/$/);
    expect(rating).toHaveValue(null);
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
