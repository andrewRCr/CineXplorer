import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TestProviders } from "@tests/helpers/test-providers";
import { ShellProvider } from "@/components/layout/shell/ShellProvider";
import { useShell } from "@/components/layout/shell/useShell";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";

const filterBar = () => screen.getByTestId("collapsible-sub-nav");

let barHeight: number;

beforeEach(() => {
  barHeight = 499;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const isFilterBar = this.dataset.testid === "collapsible-sub-nav";
      return new DOMRect(0, 65, 1024, isFilterBar ? barHeight : 0);
    },
  );
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
    5000,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Height() {
  return <output>{useShell().filterBarHeight}</output>;
}

function renderPage() {
  render(
    <TestProviders>
      <MemoryRouter initialEntries={["/browse"]}>
        <ShellProvider>
          <Height />
          <Link to="/elsewhere">Leave</Link>
          <Routes>
            <Route
              path="/browse"
              element={
                <MovieCollectionLayout
                  showBrowseControls
                  renderPageHeader={false}
                />
              }
            />
            <Route path="/elsewhere" element={<h1>Elsewhere</h1>} />
          </Routes>
        </ShellProvider>
      </MemoryRouter>
    </TestProviders>,
  );
}

function topPadding() {
  // eslint-disable-next-line testing-library/no-node-access -- the filter bar's parent is the padded page
  const page = filterBar().parentElement;
  if (!page) throw new Error("Missing page");
  return getComputedStyle(page).paddingTop;
}

it("leaves the filter bar's measured height above the page", () => {
  renderPage();
  expect(topPadding()).toBe("499px");
});

it("leaves the closed row's usual height above the page when the bar measures less", () => {
  barHeight = 49;
  renderPage();
  expect(topPadding()).toBe("52px");
});

it("keeps that room as the filter bar slides away", async () => {
  renderPage();
  const room = topPadding();
  vi.stubGlobal("scrollY", 600);
  await act(async () => {
    window.dispatchEvent(new Event("scroll"));
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  expect(filterBar()).toHaveAttribute("inert");
  expect(topPadding()).toBe(room);
  expect(screen.getByRole("status")).toHaveTextContent("499");
});

it("tells the shell its height, and nothing once the page is left", async () => {
  renderPage();
  expect(screen.getByRole("status")).toHaveTextContent("499");
  await userEvent.click(screen.getByRole("link", { name: "Leave" }));
  expect(screen.getByRole("heading", { name: "Elsewhere" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent(/^0$/);
});
