import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { CollapsibleSubNav } from "@/components/layout/CollapsibleSubNav";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import AdvancedFiltersPanel from "../AdvancedFiltersPanel";
import QuickBrowseBar from "../QuickBrowseBar";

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
