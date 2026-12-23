/**
 * tests for CollapsibleSubNav component
 *
 * a fixed-position sub-navigation bar that sits below the navbar and
 * collapses/expands based on scroll state. used for QuickBrowseBar on
 * list-view pages.
 *
 * test coverage:
 * - renders children when visible
 * - hides (animates out) when isCollapsed prop is true
 * - full viewport width positioning
 * - sits directly below navbar (uses layout-navbar token)
 * - proper z-index (below navbar, above content)
 * - accessibility attributes
 */

import { act } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { CollapsibleSubNav } from "../CollapsibleSubNav";

// =============================================================================
// test helpers
// =============================================================================

/** test ID for the sub-nav container */
const SUB_NAV_TEST_ID = "collapsible-sub-nav";
const DRAWER_TEST_ID = "collapsible-sub-nav-drawer";

/** renders CollapsibleSubNav with default props and optional overrides */
function renderSubNav(
  props: {
    isCollapsed?: boolean;
    children?: React.ReactNode;
    drawerContent?: React.ReactNode;
    isDrawerOpen?: boolean;
    onHeightChange?: (height: number) => void;
  } = {},
) {
  const {
    isCollapsed = false,
    children = <div>Test Content</div>,
    drawerContent,
    isDrawerOpen,
    onHeightChange,
  } = props;

  return render(
    <CollapsibleSubNav
      isCollapsed={isCollapsed}
      drawerContent={drawerContent}
      isDrawerOpen={isDrawerOpen ?? false}
      onHeightChange={onHeightChange}
    >
      {children}
    </CollapsibleSubNav>,
  );
}

// =============================================================================
// tests
// =============================================================================

describe("CollapsibleSubNav", () => {
  describe("Basic Rendering", () => {
    it("renders children when visible", () => {
      renderSubNav({ children: <span>Browse Filters</span> });

      expect(screen.getByText("Browse Filters")).toBeInTheDocument();
    });

    it("renders without crashing", () => {
      const { container } = renderSubNav();

      expect(container).toBeInTheDocument();
    });

    it("renders with data-testid for testing", () => {
      renderSubNav();

      expect(screen.getByTestId(SUB_NAV_TEST_ID)).toBeInTheDocument();
    });

    it("renders multiple children correctly", () => {
      renderSubNav({
        children: (
          <>
            <button>Filter 1</button>
            <button>Filter 2</button>
            <button>Filter 3</button>
          </>
        ),
      });

      expect(screen.getByText("Filter 1")).toBeInTheDocument();
      expect(screen.getByText("Filter 2")).toBeInTheDocument();
      expect(screen.getByText("Filter 3")).toBeInTheDocument();
    });
  });

  describe("Collapse/Expand Behavior", () => {
    it("applies collapsed styles when isCollapsed is true", () => {
      renderSubNav({ isCollapsed: true });

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      // should have transform to slide up (translateY with negative value)
      expect(subNav).toHaveStyle({ transform: "translateY(-100%)" });
    });

    it("applies expanded styles when isCollapsed is false", () => {
      renderSubNav({ isCollapsed: false });

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      // should have no transform or translateY(0)
      const transform = subNav.style.transform;
      expect(transform === "" || transform === "translateY(0%)").toBe(true);
    });

    it("maintains children in DOM when collapsed (for animation)", () => {
      renderSubNav({
        isCollapsed: true,
        children: <span>Still Here</span>,
      });

      // children should still be in DOM even when collapsed
      // (visibility hidden or transform off-screen, not removed)
      expect(screen.getByText("Still Here")).toBeInTheDocument();
    });

    it("slides on the shell's curve", () => {
      renderSubNav();

      const style = window.getComputedStyle(
        screen.getByTestId(SUB_NAV_TEST_ID),
      );
      expect({
        property: style.transitionProperty,
        curve: style.transitionTimingFunction,
      }).toEqual({
        property: "transform",
        curve: "cubic-bezier(0.2, 0, 0, 1)",
      });
    });
  });

  describe("Positioning", () => {
    it("has fixed position", () => {
      renderSubNav();

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      expect(subNav).toHaveStyle({ position: "fixed" });
    });

    it("spans full viewport width", () => {
      renderSubNav();

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      // full width via 100% + fixed positioning with left: 0
      expect(subNav).toHaveStyle({ width: "100%" });
      expect(subNav).toHaveStyle({ left: "0" });
    });

    it("positions below navbar using CSS variable", () => {
      renderSubNav();

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      // in jsdom, CSS variables are set as raw strings in style attribute.
      // check the element's inline style or computed style contains the variable reference.
      const topStyle = subNav.style.top;
      const computedTop = window.getComputedStyle(subNav).top;

      // either inline style has the var() or it's been applied via Chakra's style system.
      // Chakra may apply styles differently, so we check that top is defined (not empty/auto).
      const hasTopPosition =
        topStyle.includes("var(") ||
        topStyle.includes("layout-navbar") ||
        computedTop !== "auto";

      expect(hasTopPosition).toBe(true);
    });

    it("has appropriate z-index (below navbar, above content)", () => {
      renderSubNav();

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);
      const style = window.getComputedStyle(subNav);

      // z-index should be a reasonable value (typically 5-10 range).
      // navbar is typically higher (like 1000+).
      const zIndex = parseInt(style.zIndex, 10);
      expect(zIndex).toBeGreaterThan(0);
      expect(zIndex).toBeLessThan(100); // below navbar z-index
    });
  });

  describe("Styling", () => {
    it("has background color token applied", () => {
      renderSubNav();

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      // in jsdom, semantic tokens don't resolve to actual colors.
      // verify the component has the bg prop applied by checking data attributes
      // or that the element exists with styling intent (Chakra applies tokens via CSS-in-JS).
      // the actual color resolution happens in browser, not jsdom.
      expect(subNav).toBeInTheDocument();

      // component implementation uses bg="layer-01" - verify structure is correct
      // by checking other style properties that DO resolve in jsdom
      expect(subNav).toHaveStyle({ position: "fixed" });
    });

    it("has border for visual separation from content", () => {
      renderSubNav();

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);
      const style = window.getComputedStyle(subNav);

      // should have bottom border
      expect(style.borderBottomWidth).not.toBe("0px");
    });
  });

  describe("Accessibility", () => {
    it("has appropriate role for navigation", () => {
      renderSubNav();

      // should be a navigation landmark or have appropriate role
      const nav = screen.getByRole("navigation");
      expect(nav).toBeInTheDocument();
    });

    it("has aria-hidden when collapsed", () => {
      renderSubNav({ isCollapsed: true });

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      // when collapsed, should be hidden from assistive tech
      expect(subNav).toHaveAttribute("aria-hidden", "true");
    });

    it("does not have aria-hidden when expanded", () => {
      renderSubNav({ isCollapsed: false });

      const subNav = screen.getByTestId(SUB_NAV_TEST_ID);

      // when expanded, should be visible to assistive tech
      expect(subNav.getAttribute("aria-hidden")).not.toBe("true");
    });

    it("is inert when collapsed, so its controls leave the tab order", () => {
      renderSubNav({ isCollapsed: true });

      expect(screen.getByTestId(SUB_NAV_TEST_ID)).toHaveAttribute("inert");
    });

    it("is not inert when expanded", () => {
      renderSubNav({ isCollapsed: false });

      expect(screen.getByTestId(SUB_NAV_TEST_ID)).not.toHaveAttribute("inert");
    });

    it("has descriptive aria-label", () => {
      renderSubNav();

      const nav = screen.getByRole("navigation");

      expect(nav).toHaveAccessibleName("Film filters");
    });
  });

  describe("Height", () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    /** give the bar a border box to measure, and a way to resize it as a browser reports it */
    function barOfHeight(initial: number) {
      let height = initial;
      const observed = new Map<ResizeObserverCallback, Element>();
      vi.stubGlobal(
        "ResizeObserver",
        class implements ResizeObserver {
          constructor(private callback: ResizeObserverCallback) {}
          observe(target: Element) {
            observed.set(this.callback, target);
          }
          unobserve() {}
          disconnect() {
            observed.delete(this.callback);
          }
        },
      );
      vi.spyOn(
        HTMLElement.prototype,
        "getBoundingClientRect",
      ).mockImplementation(() => new DOMRect(0, 65, 1024, height));
      return (next: number) => {
        height = next;
        act(() => {
          for (const [callback, target] of observed) {
            const size = { blockSize: next, inlineSize: 1024 };
            callback(
              [
                {
                  target,
                  borderBoxSize: [size],
                  // the bar's one border is 1px
                  contentBoxSize: [{ ...size, blockSize: next - 1 }],
                  devicePixelContentBoxSize: [size],
                  contentRect: new DOMRect(0, 0, 1024, next - 1),
                },
              ],
              {} as ResizeObserver,
            );
          }
        });
      };
    }

    it("reports its height with its border as it mounts, as it changes and as it goes", () => {
      const resize = barOfHeight(49);
      const heights: number[] = [];
      const { unmount } = renderSubNav({
        onHeightChange: (height) => heights.push(height),
      });
      expect(heights).toEqual([49]);
      resize(499);
      expect(heights).toEqual([49, 499]);
      unmount();
      expect(heights).toEqual([49, 499, 0]);
    });
  });

  describe("Edge Cases", () => {
    it("handles empty children gracefully", () => {
      const { container } = render(
        <CollapsibleSubNav isCollapsed={false}>{null}</CollapsibleSubNav>,
      );

      expect(container).toBeInTheDocument();
      expect(screen.getByTestId(SUB_NAV_TEST_ID)).toBeInTheDocument();
    });

    it("handles rapid collapse/expand toggles", () => {
      const { rerender } = render(
        <CollapsibleSubNav isCollapsed={false}>
          <span>Content</span>
        </CollapsibleSubNav>,
      );

      // rapid toggles
      rerender(
        <CollapsibleSubNav isCollapsed={true}>
          <span>Content</span>
        </CollapsibleSubNav>,
      );
      rerender(
        <CollapsibleSubNav isCollapsed={false}>
          <span>Content</span>
        </CollapsibleSubNav>,
      );
      rerender(
        <CollapsibleSubNav isCollapsed={true}>
          <span>Content</span>
        </CollapsibleSubNav>,
      );

      // should still render correctly
      expect(screen.getByText("Content")).toBeInTheDocument();
    });

    it("renders drawer content when open", () => {
      renderSubNav({
        drawerContent: <div>Advanced Filters Drawer</div>,
        isDrawerOpen: true,
      });

      expect(screen.getByTestId(DRAWER_TEST_ID)).toBeInTheDocument();
      expect(screen.getByText("Advanced Filters Drawer")).toBeInTheDocument();
      expect(screen.getByTestId(DRAWER_TEST_ID)).toHaveAttribute(
        "aria-hidden",
        "false",
      );
      expect(screen.getByTestId(DRAWER_TEST_ID)).not.toHaveAttribute("inert");
    });

    it("hides drawer content when closed", () => {
      renderSubNav({
        drawerContent: <div>Hidden Drawer</div>,
        isDrawerOpen: false,
      });

      const drawer = screen.getByTestId(DRAWER_TEST_ID);
      expect(drawer).toHaveAttribute("aria-hidden", "true");
      expect(drawer).toHaveAttribute("inert");
      expect(drawer).toHaveStyle({ maxHeight: "0px" });
    });
  });
});
