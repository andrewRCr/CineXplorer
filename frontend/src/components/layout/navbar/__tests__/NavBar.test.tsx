import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { siteOrigin } from "@/config/baseUrls";
import { TestProviders } from "@tests/helpers/test-providers";
import { styleSystem, expectResolvedColor } from "@tests/helpers/theme-styles";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { waitForFocusWithin } from "@tests/helpers/focus";
import NavBar from "../NavBar";
import PhoneNavBar from "../PhoneNavBar";
import WideNavBar from "../WideNavBar";
import MainNavLinks from "../MainNavLinks";

function renderBar(entry = "/browse", children = <WideNavBar />) {
  return render(
    <TestProviders system={styleSystem}>
      <MemoryRouter initialEntries={[entry]}>
        <AuthContextProvider>{children}</AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
}
beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});

it("makes the bar the themed banner landmark", () => {
  renderBar("/", <NavBar />);
  const banner = screen.getByRole("banner");
  expectResolvedColor(
    banner,
    "background-color",
    "var(--chakra-colors-layer-01)",
  );
  expectResolvedColor(
    banner,
    "border-bottom-color",
    "var(--chakra-colors-border-strong-01)",
  );
  expect(getComputedStyle(banner).height).toBe("65px");
});

it("restores Log focus to the menu when the wide opener is hidden", async () => {
  setAuthTokens(token());
  const user = userEvent.setup();
  renderBar(
    "/browse",
    <EntryDialogHost>
      <WideNavBar />
      <PhoneNavBar />
    </EntryDialogHost>,
  );
  const wideLog = await screen.findByRole("button", { name: "Log" });
  const phoneMenu = screen.getByRole("button", { name: "Open menu" });
  const box = new DOMRect(0, 0, 80, 32);
  const visible: DOMRectList = Object.assign([box], {
    item: (index: number) => (index === 0 ? box : null),
  });
  const menuRects = vi.spyOn(phoneMenu, "getClientRects");
  onTestFinished(() => {
    menuRects.mockRestore();
  });

  await user.click(wideLog);
  const log = await screen.findByRole("dialog", { name: "Review or log" });
  await waitForFocusWithin(log);
  // jsdom has no responsive layout. Model the visible phone control after resize.
  menuRects.mockReturnValue(visible);
  await user.click(within(log).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(phoneMenu).toHaveFocus());
});

it("links the decorative logo and wordmark home without adding a heading", async () => {
  const user = userEvent.setup();
  renderBar();
  const wordmark = screen.getByRole("link", { name: "CineXplorer" });
  expect(wordmark).toHaveAttribute("href", "/");
  expect(within(wordmark).queryByRole("img")).not.toBeInTheDocument();
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  await user.tab();
  expect(wordmark).toHaveFocus();
  expectResolvedColor(wordmark, "outline-color", "var(--chakra-colors-ring)");
});

it.each(["anonymous", "resolving", "authenticated"])(
  "shows only routed links when %s",
  async (status) => {
    const held = gate();
    if (status === "authenticated") setAuthTokens(token());
    if (status === "resolving")
      server.use(
        http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
          await held.wait;
          return HttpResponse.json({ status: 401 }, { status: 401 });
        }),
      );
    renderBar();
    if (status === "anonymous")
      await screen.findByRole("link", { name: "Sign in" });
    if (status === "authenticated")
      await screen.findByRole("button", { name: profile.username });
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual(
      status === "authenticated"
        ? [
            ["Explore", "/browse"],
            ["Watchlist", "/watchlist"],
            ["Library", "/library"],
            ["History", "/history"],
          ]
        : [["Explore", "/browse"]],
    );
    for (const link of screen.getAllByRole("link"))
      expect(["/journal", "/log", "/settings", "/featured"]).not.toContain(
        link.getAttribute("href"),
      );
    held.release();
  },
);

it.each([
  ["/browse", "Explore"],
  ["/browse/now-playing", "Explore"],
  ["/browse/upcoming", "Explore"],
  ["/", null],
  ["/search?query=x", null],
  ["/movie/550", null],
  ["/profile", null],
  ["/login", null],
  ["/watchlist", "Watchlist"],
  ["/browse/sequential", null],
  ["/library", "Library"],
  ["/history", "History"],
  ["/history/anything", null],
  ["/library/history", null],
  ["/libr%61ry/history", null],
  ["/library/anything", null],
  ["/br%6Fwse/upcoming", "Explore"],
  ["/wa%74chlist", "Watchlist"],
  ["/hi%73tory", "History"],
])("marks the current place on %s", async (entry, current) => {
  setAuthTokens(token());
  const user = userEvent.setup();
  renderBar(entry);
  await screen.findByRole("button", { name: profile.username });
  const nav = within(screen.getByRole("navigation", { name: "Main" }));
  expect(
    nav
      .getAllByRole("link")
      .filter((link) => link.hasAttribute("aria-current"))
      .map((link) => [link.textContent, link.getAttribute("aria-current")]),
  ).toEqual(current ? [[current, "page"]] : []);
  const films = nav.getByRole("link", { name: "Explore" });
  const watchlist = nav.getByRole("link", { name: "Watchlist" });
  expectResolvedColor(films, "color", "var(--chakra-colors-foreground)");
  if (current === "Explore")
    expectResolvedColor(
      films,
      "text-decoration-color",
      "var(--chakra-colors-tertiary)",
    );
  await user.tab();
  await user.tab();
  expect(films).toHaveFocus();
  expectResolvedColor(films, "outline-color", "var(--chakra-colors-ring)");
  expect(getComputedStyle(films).outlineWidth).toBe("2px");
  await user.tab();
  expect(watchlist).toHaveFocus();
  expectResolvedColor(watchlist, "outline-color", "var(--chakra-colors-ring)");
});

it("notifies the drawer when a navigation link is chosen", async () => {
  function Example() {
    const [closed, setClosed] = useState(false);
    return (
      <>
        <MainNavLinks onNavigate={() => setClosed(true)} />
        {closed && <p>Navigation closed</p>}
      </>
    );
  }
  const user = userEvent.setup();
  renderBar("/", <Example />);
  await user.click(screen.getByRole("link", { name: "Explore" }));
  expect(screen.getByText("Navigation closed")).toBeVisible();
});
