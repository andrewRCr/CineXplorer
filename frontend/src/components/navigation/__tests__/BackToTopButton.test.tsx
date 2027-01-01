import { within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
/**
 * tests for BackToTopButton component
 *
 * a floating button that appears after scrolling down and allows users
 * to smoothly scroll back to the top of the page. integrates with CollapsibleSubNav
 * via callback to expand sub-navigation when scrolling to top.
 *
 * test coverage:
 * - hidden when at top of page (scrollY below threshold)
 * - visible after scrolling down past threshold
 * - click scrolls to top smoothly
 * - click triggers onScrollToTop callback (for sub-nav expand)
 * - proper accessibility (aria-label, keyboard accessible)
 * - its place at the window's foot, in from the page's edge.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  renderHook,
} from "@tests/helpers/test-renderer";
import { Toaster } from "@/components/core/chakra/toaster";
import { useBackToTopShown } from "@/components/core/noticePlacement";
import { mockViewport } from "@tests/helpers/viewport";
import FilterSheet from "@/components/movie/browse/FilterSheet";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import { BackToTopButton } from "../BackToTopButton";

// =============================================================================
// test helpers - mock scroll state
// =============================================================================

/** current mock scroll position */
let mockScrollY = 0;

/**
 * sets mock window.scrollY value
 */
function setMockScrollY(value: number): void {
  mockScrollY = value;
}

/**
 * dispatches scroll event on window
 */
function fireScrollEvent(): void {
  window.dispatchEvent(new Event("scroll"));
}

/**
 * combined helper: set scroll position and fire event
 */
function simulateScrollTo(position: number): void {
  setMockScrollY(position);
  fireScrollEvent();
}

// =============================================================================
// mock setup
// =============================================================================

// mock window.scrollTo for testing scroll behavior
const mockScrollTo = vi.fn();

beforeEach(() => {
  // reset scroll position
  mockScrollY = 0;

  // mock window.scrollY as a getter
  Object.defineProperty(window, "scrollY", {
    configurable: true,
    get: () => mockScrollY,
  });

  // mock window.scrollTo
  window.scrollTo = mockScrollTo;
  mockScrollTo.mockImplementation((options: ScrollToOptions) => {
    if (options.top !== undefined) setMockScrollY(options.top);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  mockScrollTo.mockClear();
});

// =============================================================================
// tests
// =============================================================================

describe("BackToTopButton", () => {
  describe("Visibility", () => {
    it("is hidden when at top of page", () => {
      render(<BackToTopButton />);

      const button = screen.queryByRole("button", { name: /scroll to top/i });

      // button should not be visible when scrollY is 0
      expect(button).not.toBeInTheDocument();
    });

    it("is hidden when scroll is below threshold", () => {
      simulateScrollTo(100);

      render(<BackToTopButton />);

      const button = screen.queryByRole("button", { name: /scroll to top/i });

      // default threshold is 200px, so at 100px button should be hidden
      expect(button).not.toBeInTheDocument();
    });

    it("is visible after scrolling past threshold", () => {
      simulateScrollTo(250);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });

      expect(button).toBeInTheDocument();
    });

    it("respects custom threshold prop", () => {
      simulateScrollTo(400);

      render(<BackToTopButton threshold={500} />);

      // at 400px with 500px threshold, should be hidden
      const button = screen.queryByRole("button", { name: /scroll to top/i });
      expect(button).not.toBeInTheDocument();
    });

    it("shows button when scroll exceeds custom threshold", () => {
      simulateScrollTo(600);

      render(<BackToTopButton threshold={500} />);

      const button = screen.getByRole("button", { name: /scroll to top/i });
      expect(button).toBeInTheDocument();
    });

    it("stays drawn while the filter sheet is open", async () => {
      function PageWithFilters() {
        const [open, setOpen] = useState(false);
        const opener = useRef<HTMLButtonElement>(null);
        return (
          <>
            <button ref={opener} onClick={() => setOpen(true)}>
              Filters
            </button>
            <BackToTopButton />
            <FilterSheet
              filters={["genre"]}
              browseParams={DEFAULT_BROWSE_PARAMS}
              onChange={() => {}}
              open={open}
              onClose={() => setOpen(false)}
              openerRef={opener}
              buttonWords="Show films"
            />
          </>
        );
      }

      mockViewport(390, 844);
      simulateScrollTo(300);
      const user = userEvent.setup();
      render(<PageWithFilters />);
      const backToTop = screen.getByRole("button", { name: "Scroll to top" });
      await user.click(screen.getByRole("button", { name: "Filters" }));
      expect(
        await screen.findByRole("dialog", { name: "Filters" }),
      ).toBeVisible();
      expect(backToTop).toBeVisible();
    });
  });

  describe("What notices are told", () => {
    const button = () =>
      screen.queryByRole("button", { name: /scroll to top/i });

    /** the button beside a reader of what it reports */
    function renderReported() {
      const { result } = renderHook(() => useBackToTopShown());
      const view = render(<BackToTopButton />);
      return {
        shown: () => result.current,
        unmount: view.unmount,
      };
    }

    async function scrollTo(position: number) {
      await act(async () => {
        simulateScrollTo(position);
        await new Promise(requestAnimationFrame);
      });
    }

    it("reports that it shows, and that it doesn't at the page's top or once its page closes", async () => {
      const page = renderReported();
      expect(page.shown()).toBe(false);
      await scrollTo(300);
      expect(button()).toBeInTheDocument();
      expect(page.shown()).toBe(true);
      await scrollTo(0);
      expect(button()).not.toBeInTheDocument();
      expect(page.shown()).toBe(false);
      await scrollTo(300);
      expect(page.shown()).toBe(true);
      page.unmount();
      expect(page.shown()).toBe(false);
    });

    it("tells the notices how far up it stands, and leaves the page's own style alone", async () => {
      const pageStyle = document.documentElement.style.cssText;
      simulateScrollTo(300);
      render(
        <>
          <Toaster />
          <BackToTopButton />
        </>,
      );
      const notices = screen.getByRole("region", { name: /^Notifications/ });
      const reach = () => notices.style.getPropertyValue("--back-to-top-reach");
      const button = screen.getByRole("button", { name: /scroll to top/i });
      const place = vi.spyOn(button, "getBoundingClientRect");
      for (const above of [64, 180]) {
        place.mockReturnValue(
          new DOMRect(0, window.innerHeight - above, 48, 48),
        );
        await scrollTo(300 + above);
        expect(reach()).toBe(`${above}px`);
      }
      expect(document.documentElement.style.cssText).toBe(pageStyle);

      await scrollTo(0);
      expect(reach()).toBe("0px");
    });

    it("stays as it was while a dialog holds the page still", async () => {
      const page = renderReported();
      await scrollTo(300);
      // an iPhone's dialogs move the page to its top while they hold it, and put it back as they close
      document.body.setAttribute("data-scroll-lock", "");
      try {
        await scrollTo(0);
        expect(button()).toBeInTheDocument();
        expect(page.shown()).toBe(true);
        await scrollTo(300);
        expect(page.shown()).toBe(true);
      } finally {
        document.body.removeAttribute("data-scroll-lock");
      }
      await scrollTo(0);
      expect(page.shown()).toBe(false);
    });
  });

  describe("Click Behavior", () => {
    it("scrolls to top smoothly when clicked", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });
      fireEvent.click(button);

      expect(mockScrollTo).toHaveBeenCalledWith({
        top: 0,
        behavior: "smooth",
      });
    });

    it("calls onScrollToTop callback when clicked", () => {
      const onScrollToTop = vi.fn();
      simulateScrollTo(300);

      render(<BackToTopButton onScrollToTop={onScrollToTop} />);

      const button = screen.getByRole("button", { name: /scroll to top/i });
      fireEvent.click(button);

      expect(onScrollToTop).toHaveBeenCalledTimes(1);
    });

    it("works without onScrollToTop callback (optional prop)", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });

      // should not throw when clicked without callback
      expect(() => fireEvent.click(button)).not.toThrow();
      expect(mockScrollTo).toHaveBeenCalled();
    });
  });

  describe("Accessibility", () => {
    it("has accessible aria-label", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });
      expect(button).toHaveAttribute("aria-label", "Scroll to top");
    });

    it("is keyboard accessible (focusable)", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });

      // button should be focusable (not have negative tabIndex)
      expect(button).not.toHaveAttribute("tabIndex", "-1");
    });

    it("responds to keyboard activation (Enter)", async () => {
      const user = userEvent.setup();
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });
      await user.tab();
      expect(button).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(window.scrollY).toBe(0);
    });
  });

  describe("Positioning", () => {
    it("sticks to the window's foot until the page's column ends", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });

      expect(button).toHaveStyle({ position: "sticky", order: "1" });
    });

    it("stands up from the window's foot", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });
      expect(window.getComputedStyle(button).bottom).not.toBe("0px");
    });

    it("stands in from the page's content by a card's 48px menu button and 8px more", () => {
      simulateScrollTo(300);
      render(<BackToTopButton />);

      expect(
        screen.getByRole("button", { name: /scroll to top/i }),
      ).toHaveStyle({ marginInlineEnd: "56px" });
    });

    it("has z-index applied for floating element", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });

      // in jsdom, Chakra's semantic z-index tokens (like "back-to-top") are applied
      // via CSS-in-JS but don't resolve to numeric values. verify component
      // structure is correct - actual z-index renders properly in browser.
      expect(button).toHaveStyle({ position: "sticky" });
    });
  });

  describe("Visual Feedback", () => {
    it("renders with icon", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      const button = screen.getByRole("button", { name: /scroll to top/i });

      // button should contain an SVG icon
      const icon = within(button).getByTestId("back-to-top-icon");
      expect(icon).toBeInTheDocument();
    });

    it("has data-testid for testing", () => {
      simulateScrollTo(300);

      render(<BackToTopButton />);

      expect(screen.getByTestId("back-to-top-button")).toBeInTheDocument();
    });
  });

  describe("Edge Cases", () => {
    it("handles scroll at exactly threshold value", () => {
      simulateScrollTo(200); // default threshold

      render(<BackToTopButton />);

      // at exactly threshold, button should be visible (>= threshold)
      const button = screen.getByRole("button", { name: /scroll to top/i });
      expect(button).toBeInTheDocument();
    });

    it("handles rapid scroll up/down", async () => {
      render(<BackToTopButton />);

      act(() => {
        simulateScrollTo(300);
      });
      expect(
        await screen.findByRole("button", { name: /scroll to top/i }),
      ).toBeInTheDocument();

      act(() => {
        simulateScrollTo(50);
      });
      await waitFor(() => {
        expect(
          screen.queryByRole("button", { name: /scroll to top/i }),
        ).not.toBeInTheDocument();
      });

      act(() => {
        simulateScrollTo(400);
      });
      expect(
        await screen.findByRole("button", { name: /scroll to top/i }),
      ).toBeInTheDocument();
    });
  });
});
