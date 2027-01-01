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

it("is fixed to the window, so a page pinned behind a dialog doesn't carry it", () => {
  renderBar("/", <NavBar />);
  expect(getComputedStyle(screen.getByRole("banner")).position).toBe("fixed");
});

const box = new DOMRect(0, 0, 80, 32);
const drawn: DOMRectList = Object.assign([box], {
  item: (index: number) => (index === 0 ? box : null),
});

/** jsdom has no responsive layout, so a control that shows after a resize is given a box */
function show(control: HTMLElement) {
  const rects = vi.spyOn(control, "getClientRects").mockReturnValue(drawn);
  onTestFinished(() => {
    rects.mockRestore();
  });
}

function renderBothBars() {
  setAuthTokens(token());
  renderBar(
    "/browse",
    <EntryDialogHost>
      <WideNavBar />
      <PhoneNavBar />
    </EntryDialogHost>,
  );
}

it.each([
  ["Log", "Log a film"],
  ["Log a film", "Log"],
])(
  "returns focus from the dialog %s opened to %s where a resize leaves that one showing",
  async (opened, showing) => {
    const user = userEvent.setup();
    renderBothBars();
    await user.click(await screen.findByRole("button", { name: opened }));
    const log = await screen.findByRole("dialog", { name: "Review or log" });
    await waitForFocusWithin(log);
    const other = screen.getByRole("button", { name: showing, hidden: true });
    show(other);
    await user.click(within(log).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(other).toHaveFocus());
  },
);

it("returns Log's focus to the search field where a resize shows phone search open", async () => {
  const user = userEvent.setup();
  renderBothBars();
  const wideLog = await screen.findByRole("button", { name: "Log" });
  await user.click(screen.getByRole("button", { name: "Search films" }));
  // the wide bar's own field comes first
  const [, field] = screen.getAllByRole("combobox", { name: "Search films" });
  if (!field) throw new Error("Phone search shows its field");
  expect(field).toHaveFocus();
  await user.click(wideLog);
  const log = await screen.findByRole("dialog", { name: "Review or log" });
  await waitForFocusWithin(log);
  show(field);
  await user.click(within(log).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(field).toHaveFocus());
});

it("links the drawn name home without adding a heading", async () => {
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
