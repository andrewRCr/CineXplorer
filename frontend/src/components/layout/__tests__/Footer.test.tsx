import { ChakraProvider } from "@chakra-ui/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { styleSystem } from "@tests/helpers/theme-styles";
import { ColorModeProvider } from "@/components/core/chakra/color-mode";
import { ThemeSelectProvider } from "@/components/core/chakra/theme-provider";
import { Toaster } from "@/components/core/chakra/toaster";
import { ROUTES } from "@/constants/routes";
import tmdbLogo from "@/assets/tmdb_logo_alt_short.svg";
import Footer from "../Footer";

afterEach(() => vi.unstubAllGlobals());

const copyright = (year = new Date().getFullYear()) => `© ${year} CineXplorer`;
const notice =
  "This product uses the TMDB API but is not endorsed or certified by TMDB.";

const footer = (
  <ThemeSelectProvider>
    <ColorModeProvider>
      <Footer />
    </ColorModeProvider>
  </ThemeSelectProvider>
);

it.each([2030, 2031])(
  "shows %i and the site name in the named footer",
  (year) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(year, 5, 15, 12));
      render(footer);

      const landmark = screen.getByRole("contentinfo", {
        name: "Application footer with TMDB attribution and theme controls",
      });
      expect(within(landmark).getByText(copyright(year))).toBeVisible();
      expect(landmark).not.toHaveTextContent("All rights reserved");
    } finally {
      vi.useRealTimers();
    }
  },
);

it.each([
  ["Privacy", ROUTES.PRIVACY],
  ["Terms", ROUTES.TERMS],
])("opens %s from the footer", async (label, path) => {
  const user = userEvent.setup();
  renderWithRoutes([
    { path: "/", element: footer },
    { path, element: <h1>{label}</h1> },
  ]);

  const link = screen.getByRole("link", { name: label });
  expect(link).toHaveAttribute("href", path);
  await user.click(link);
  expect(screen.getByRole("heading", { name: label })).toBeVisible();
});

it("states the TMDB notice word for word", () => {
  render(footer);

  expect(screen.getByText(notice)).toBeVisible();
});

it("draws the approved TMDB logo at 12px and full opacity without a link", () => {
  render(footer);

  const logo = screen.getByRole("img", { name: "TMDB logo" });
  expect(logo).toHaveAttribute("src", tmdbLogo);
  for (const link of screen.getAllByRole("link"))
    expect(link).not.toContainElement(logo);
  expect(logo).toHaveStyle({ height: "12px" });
  expect(getComputedStyle(logo).opacity || "1").toBe("1");
});

it("tabs through Privacy, Terms, palette and mode before the debug links", async () => {
  const user = userEvent.setup();
  render(footer);

  const palette = await screen.findByRole("button", { name: "Marquee" });
  const mode = await screen.findByRole("button", { name: "Toggle color mode" });
  await user.tab();
  expect(screen.getByRole("link", { name: "Privacy" })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("link", { name: "Terms" })).toHaveFocus();
  await user.tab();
  expect(palette).toHaveFocus();
  await user.tab();
  expect(mode).toHaveFocus();
  if (import.meta.env.DEV) {
    await user.tab();
    expect(screen.getByRole("link", { name: "Theme" })).toHaveFocus();
  }
});

it("sets its plain text in the weight of its links", () => {
  render(
    <ThemeSelectProvider>
      <ChakraProvider value={styleSystem}>
        <Footer />
      </ChakraProvider>
    </ThemeSelectProvider>,
  );
  const weightOf = (element: HTMLElement) =>
    getComputedStyle(element).fontWeight;
  const linkWeight = weightOf(screen.getByRole("link", { name: "Privacy" }));
  expect(weightOf(screen.getByText(copyright()))).toBe(linkWeight);
  expect(weightOf(screen.getByText(notice))).toBe(linkWeight);
});

it("tells the notices how much of it is in view, and nothing once it goes", () => {
  const resized = new Map<Element, () => void>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private read: () => void) {}
      observe(element: Element) {
        resized.set(element, this.read);
      }
      disconnect() {}
    },
  );
  const view = render(
    <>
      <Toaster />
      {footer}
    </>,
  );
  const reach = () =>
    screen
      .getByRole("region", { name: /^Notifications/ })
      .style.getPropertyValue("--footer-reach");
  const place = vi.spyOn(
    screen.getByRole("contentinfo"),
    "getBoundingClientRect",
  );
  const standAt = (top: number) =>
    place.mockReturnValue(new DOMRect(0, top, 1280, 61));
  const stand = (top: number, event: string) => {
    standAt(top);
    act(() => {
      window.dispatchEvent(new Event(event));
    });
  };
  stand(window.innerHeight - 40, "scroll");
  expect(reach()).toBe("40px");
  // a footer can end on part of a pixel, and notices stand on whole ones
  stand(window.innerHeight - 94.6, "resize");
  expect(reach()).toBe("95px");
  // a longer palette name can wrap it, which a page that fits its window takes up without changing height
  standAt(window.innerHeight - 143);
  act(() => resized.get(screen.getByRole("contentinfo"))?.());
  expect(reach()).toBe("143px");
  stand(window.innerHeight + 500, "scroll");
  expect(reach()).toBe("0px");

  stand(window.innerHeight - 61, "scroll");
  view.rerender(<Toaster />);
  expect(reach()).toBe("0px");
});
