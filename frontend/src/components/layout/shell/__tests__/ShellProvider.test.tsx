import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import BrowseControlsSection from "@/components/movie/collection/BrowseControlsSection";
import NavBar from "@/components/layout/navbar/NavBar";
import PhoneNavBar from "@/components/layout/navbar/PhoneNavBar";
import WideNavBar from "@/components/layout/navbar/WideNavBar";
import { BottomBar } from "@/components/layout/shell/BottomBar";
import { ShellProvider } from "@/components/layout/shell/ShellProvider";
import { GridEmptyState } from "@/components/movie/collection/shared";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useMovieCollectionState } from "@/hooks/movie/useMovieCollectionState";
import { sessionKey } from "@/lib/session";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { TestProviders } from "@tests/helpers/test-providers";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";

const phone = [390, 844] as const;
const tablet = [800, 1024] as const;

/** Explore with a year and a rating asked for, which brings its filters open */
const filtered = "/browse?minYear=1990&maxYear=2010&minRating=6&maxRating=9";

function Address() {
  const { pathname, search } = useLocation();
  return (
    <output aria-label="Address">
      {pathname}
      {search}
    </output>
  );
}

/** jsdom gives nothing a box, so what is drawn is said. only the list's length is read */
const drawn = [new DOMRect()] as unknown as DOMRectList;

/** Explore's filters, kept in the address as its page keeps them */
function Filters() {
  const state = useMovieCollectionState();
  return (
    <BrowseControlsSection
      showControls
      isAdvancedPanelOpen={state.isAdvancedPanelOpen}
      browseParams={state.browseParams}
      onBrowseParamsChange={state.onBrowseParamsChange}
      onToggleAdvancedPanel={state.toggleAdvancedPanel}
      onSetAdvancedPanelOpen={state.setIsAdvancedPanelOpen}
    />
  );
}

/**
 * the page frame with its three bars around a page. jsdom answers every style's media query as a 1024px window, so the
 * bottom bar is drawn without the box that hides it there.
 */
function renderShell(
  [width, height]: readonly [number, number],
  entry = "/browse",
) {
  const viewport = mockViewport(width, height);
  render(
    <TestProviders>
      <MemoryRouter initialEntries={[entry]}>
        <AuthContextProvider>
          <EntryDialogHost>
            <ShellProvider>
              <NavBar />
              <Routes>
                <Route path="/browse" element={<Filters />} />
                <Route
                  path="*"
                  element={<Link to="/browse">To Explore</Link>}
                />
              </Routes>
              <Link to="/">To Home</Link>
              <Link to={filtered}>To filtered Explore</Link>
              <button>On the page</button>
              <Address />
              <BottomBar />
            </ShellProvider>
          </EntryDialogHost>
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
  return viewport;
}

/** moves the page as one scrolled frame, as a browser reports it */
async function scrollTo(y: number) {
  vi.stubGlobal("scrollY", y);
  await act(async () => {
    window.dispatchEvent(new Event("scroll"));
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
}

const foldedButton = () =>
  screen.queryByRole("button", { name: "Show navigation", hidden: true });
const topBar = () => screen.getByRole("banner", { hidden: true });
const filterBar = () => screen.getByTestId("collapsible-sub-nav");
// the wide row's, which is the one jsdom draws
const wordmark = () => screen.getByRole("link", { name: "CineXplorer" });
const bottomLink = (name: string) => {
  const found = screen
    .getAllByRole("link", { name, hidden: true })
    .find((each) => screen.getByTestId("bottom-bar-links").contains(each));
  if (!found) throw new Error(`Missing ${name}`);
  return found;
};
const hidesParts = () => [
  topBar(),
  ...screen.queryAllByTestId("collapsible-sub-nav"),
  screen.getByTestId("bottom-bar-links"),
];

function expectFolded() {
  expect(foldedButton()).toBeInTheDocument();
  for (const part of hidesParts()) expect(part).toHaveAttribute("inert");
}
function expectOpen() {
  expect(foldedButton()).not.toBeInTheDocument();
  for (const part of hidesParts()) expect(part).not.toHaveAttribute("inert");
}

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  // where a tab remembers that a visitor closed the filters
  sessionStorage.clear();
  vi.stubGlobal("scrollY", 0);
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
    5000,
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("where the shell folds", () => {
  it.each([
    ["a phone", 390, 844],
    ["a phone on its side", 844, 390],
    ["a window just narrower than a tablet's", 767, 1024],
    ["a window just shorter than a tablet's", 1023, 479],
  ])("folds on %s as the page scrolls down", async (_, width, height) => {
    renderShell([width, height]);
    expectOpen();
    await scrollTo(63);
    expectOpen();
    await scrollTo(64);
    expectFolded();
    await scrollTo(63);
    expectOpen();
  });

  it.each([
    ["a tablet", 768, 1024],
    ["a tablet's shortest window", 1023, 480],
    ["a wide window", 1024, 400],
  ])(
    "stays open on %s, where the filter bar hides by itself",
    async (_, width, height) => {
      renderShell([width, height]);
      await scrollTo(199);
      expect(filterBar()).not.toHaveAttribute("inert");
      await scrollTo(400);
      expect(foldedButton()).not.toBeInTheDocument();
      expect(topBar()).not.toHaveAttribute("inert");
      expect(screen.getByTestId("bottom-bar-links")).not.toHaveAttribute(
        "inert",
      );
      expect(filterBar()).toHaveAttribute("inert");
    },
  );
});

describe("the folded button", () => {
  it("says that the navigation is closed, and opens nothing as focus rests on it", async () => {
    renderShell(phone);
    await scrollTo(400);
    const button = foldedButton();
    expect(button).toHaveAttribute("aria-expanded", "false");
    act(() => button?.focus());
    expect(button).toHaveFocus();
    expectFolded();
  });

  it.each([
    ["/browse", "Explore"],
    ["/library", "Library"],
    ["/movie/550", null],
  ])("shows at %s the icon of %s", async (entry, name) => {
    renderShell(phone, entry);
    const drawing = (within: Element | null) =>
      // the icons have no role or name
      // eslint-disable-next-line testing-library/no-node-access
      within?.querySelector("path")?.getAttribute("d");
    const icons = ["Home", "Explore", "Watchlist", "Library", "History"].map(
      (page) => [page, drawing(bottomLink(page))],
    );
    await scrollTo(400);
    const shown = drawing(foldedButton());
    expect(shown).toBeTruthy();
    expect(icons.find(([, icon]) => icon === shown)?.[0] ?? null).toBe(name);
  });

  it.each(["pointer", "{Enter}", " "])(
    "opens the shell by %s and focuses the page's own link, following none",
    async (press) => {
      const user = userEvent.setup();
      renderShell(phone, "/library");
      await scrollTo(400);
      const button = foldedButton();
      if (!button) throw new Error("The shell folds");
      if (press === "pointer") await user.click(button);
      else {
        act(() => button.focus());
        await user.keyboard(press);
      }
      expectOpen();
      expect(bottomLink("Library")).toHaveFocus();
      expect(screen.getByLabelText("Address")).toHaveTextContent("/library");
    },
  );

  it("focuses the link for a press that leaves the button without focus, as Safari's does", async () => {
    renderShell(phone);
    await scrollTo(400);
    const button = foldedButton();
    if (!button) throw new Error("The shell folds");
    fireEvent.click(button);
    expect(bottomLink("Explore")).toHaveFocus();
  });

  it("focuses Home's link where the bar holds no current page", async () => {
    const user = userEvent.setup();
    renderShell(phone, "/movie/550");
    await scrollTo(400);
    await user.click(foldedButton() ?? document.body);
    expect(bottomLink("Home")).toHaveFocus();
    expect(screen.getByLabelText("Address")).toHaveTextContent("/movie/550");
  });

  it("stays pressed open until the page moves 15px further down", async () => {
    const user = userEvent.setup();
    renderShell(phone);
    await scrollTo(400);
    await user.click(foldedButton() ?? document.body);
    await scrollTo(414);
    expectOpen();
    await scrollTo(416);
    expectFolded();
  });

  it("hands its focus to the page's link as a scroll opens the shell", async () => {
    renderShell(phone);
    await scrollTo(400);
    act(() => foldedButton()?.focus());
    await scrollTo(380);
    expectOpen();
    expect(bottomLink("Explore")).toHaveFocus();
  });

  it("leaves focus on the page as a scroll opens the shell", async () => {
    renderShell(phone);
    const onPage = screen.getByRole("button", { name: "On the page" });
    act(() => onPage.focus());
    await scrollTo(400);
    expect(onPage).toHaveFocus();
    await scrollTo(380);
    expectOpen();
    expect(onPage).toHaveFocus();
  });
});

it.each([
  ["the top bar", wordmark],
  ["the filter bar", () => screen.getByRole("combobox", { name: "Genre" })],
  ["the bottom bar", () => bottomLink("History")],
])(
  "moves focus from %s to the folded button before it hides, without scrolling",
  async (_, control) => {
    renderShell(phone);
    const from = control();
    act(() => from.focus());
    expect(from).toHaveFocus();
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    const hiddenAsFocusMoved: boolean[] = [];
    const onFocusIn = () => {
      hiddenAsFocusMoved.push(
        hidesParts().some((part) => part.hasAttribute("inert")),
      );
    };
    document.addEventListener("focusin", onFocusIn);
    try {
      await scrollTo(400);
    } finally {
      document.removeEventListener("focusin", onFocusIn);
    }
    expect(foldedButton()).toHaveFocus();
    expect(hiddenAsFocusMoved).toEqual([false]);
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    expectFolded();
  },
);

describe("a window that changes size", () => {
  it("opens the shell as it becomes a tablet's, and moves the button's focus to a link", async () => {
    const viewport = renderShell(phone);
    await scrollTo(400);
    act(() => foldedButton()?.focus());
    viewport.resize(...tablet);
    expectOpen();
    expect(bottomLink("Explore")).toHaveFocus();
  });

  it("starts open as it becomes a phone's, a hidden filter bar included", async () => {
    const viewport = renderShell(tablet);
    await scrollTo(400);
    expect(filterBar()).toHaveAttribute("inert");
    viewport.resize(800, 390);
    expectOpen();
    await scrollTo(420);
    expectFolded();
  });
});

describe("what keeps the shell open", () => {
  /** each control's button, the narrow row's before the wide one's */
  const first = (role: "button" | "combobox", name: string) => {
    const [control] = screen.getAllByRole(role, { name, hidden: true });
    if (!control) throw new Error(`Missing ${name}`);
    return control;
  };
  const advanced = () => first("button", "Advanced filters");
  const accountButtons = () =>
    screen.findAllByRole("button", { name: profile.username, hidden: true });

  const holds: [string, () => HTMLElement, boolean][] = [
    ["Genre", () => first("combobox", "Genre"), false],
    ["Year", () => first("combobox", "Year"), false],
    ["Sort", () => first("combobox", "Sort by"), false],
    ["the Language list", () => first("combobox", "Language"), true],
    ["the genre picker", () => first("button", "All genres"), true],
  ];

  it.each(holds)(
    "%s, and for 15px more once it closes",
    async (_, control, inFilters) => {
      const user = userEvent.setup();
      setAuthTokens(token());
      renderShell(phone);
      await accountButtons();
      if (inFilters) await user.click(advanced());
      await user.click(control());
      await waitFor(() =>
        expect(control()).toHaveAttribute("aria-expanded", "true"),
      );
      await scrollTo(400);
      expectOpen();
      await user.click(control());
      await waitFor(() =>
        expect(control()).toHaveAttribute("aria-expanded", "false"),
      );
      await scrollTo(414);
      expectOpen();
      await scrollTo(416);
      expectFolded();
    },
  );

  it("the account menu only until the scroll has closed it, and for 15px more", async () => {
    const user = userEvent.setup();
    setAuthTokens(token());
    renderShell(phone);
    await accountButtons();
    await user.click(first("button", profile.username));
    const menu = await screen.findByRole("menu");
    vi.stubGlobal("scrollY", 400);
    // a page's scroll is the document's, and the menu reads it there
    fireEvent.scroll(document);
    await waitFor(() => expect(menu).not.toBeVisible());
    expectOpen();
    await scrollTo(414);
    expectOpen();
    await scrollTo(416);
    expectFolded();
  });

  it("phone search, and for 15px more once it closes", async () => {
    const user = userEvent.setup();
    renderShell(phone);
    await screen.findByRole("link", { name: "Sign in" });
    await user.click(first("button", "Search films"));
    await scrollTo(400);
    expectOpen();
    await user.click(first("button", "Close search"));
    await scrollTo(414);
    expectOpen();
    await scrollTo(416);
    expectFolded();
  });

  it.each([
    ["a year", 0],
    ["a rating", 2],
  ])(
    "%s being typed, and for 15px more once focus leaves the field",
    async (_, index) => {
      const user = userEvent.setup();
      renderShell(phone);
      await user.click(advanced());
      const field = screen.getAllByRole("spinbutton")[index];
      if (!field) throw new Error(`Missing field ${index}`);
      await user.click(field);
      await scrollTo(400);
      expectOpen();
      expect(field).toHaveFocus();
      expect(advanced()).toHaveAttribute("aria-expanded", "true");
      act(() => field.blur());
      await scrollTo(414);
      expectOpen();
      await scrollTo(416);
      expectFolded();
    },
  );

  it("not a checkbox in the filters that has focus", async () => {
    const user = userEvent.setup();
    renderShell(phone);
    await user.click(advanced());
    const [box] = screen.getAllByRole("checkbox");
    if (!box) throw new Error("Missing a checkbox");
    act(() => box.focus());
    await scrollTo(400);
    expectFolded();
  });

  it("not the Advanced filters button, though it is marked open", async () => {
    const user = userEvent.setup();
    renderShell(phone);
    await user.click(advanced());
    expect(advanced()).toHaveAttribute("aria-expanded", "true");
    await scrollTo(400);
    expectFolded();
  });

  it("not a Language list left marked open in filters that have closed", async () => {
    const user = userEvent.setup();
    renderShell(phone);
    await user.click(advanced());
    await user.click(first("combobox", "Language"));
    // the filters close under the open list
    fireEvent.click(advanced());
    first("combobox", "Language").setAttribute("aria-expanded", "true");
    await scrollTo(400);
    expectFolded();
  });

  it("nothing in the wide bar's hidden row", async () => {
    server.use(
      http.get(`${apiBaseUrl}/movies/suggestions`, () =>
        HttpResponse.json([createMockMovieSuggestion({ title: "Alien" })]),
      ),
    );
    const user = userEvent.setup();
    setAuthTokens(token());
    renderShell(phone);
    const [, wideAccount] = await accountButtons();
    if (!wideAccount) throw new Error("Missing the wide bar's account button");
    const wideSearch = first("combobox", "Search films");
    await user.type(wideSearch, "al");
    await waitFor(() =>
      expect(wideSearch).toHaveAttribute("aria-expanded", "true"),
    );
    wideAccount.setAttribute("aria-expanded", "true");
    act(() => screen.getByRole("button", { name: "On the page" }).focus());
    wideSearch.setAttribute("aria-expanded", "true");
    await scrollTo(400);
    expectFolded();
  });

  it("not keyboard focus in the filter row", async () => {
    const user = userEvent.setup();
    renderShell(phone);
    // the top bar's last stop, and on to the filter row's first
    const signIn = await screen.findByRole("link", { name: "Sign in" });
    act(() => signIn.focus());
    await user.tab();
    expect(first("combobox", "Genre")).toHaveFocus();
    await scrollTo(400);
    expectFolded();
    expect(foldedButton()).toHaveFocus();
  });

  it("not keyboard focus that reaches the filter row before a pressed-open shell folds again", async () => {
    const user = userEvent.setup();
    renderShell(phone);
    const signIn = await screen.findByRole("link", { name: "Sign in" });
    await scrollTo(400);
    await user.click(foldedButton() ?? document.body);
    await scrollTo(410);
    act(() => signIn.focus());
    await user.tab();
    expect(first("combobox", "Genre")).toHaveFocus();
    await scrollTo(416);
    expectFolded();
  });

  it("a list that opens as the bars fold brings them back", async () => {
    renderShell(phone);
    const genre = first("combobox", "Genre");
    await scrollTo(400);
    expectFolded();
    fireEvent.click(genre);
    await waitFor(() => expectOpen());
    expect(genre).toHaveAttribute("aria-expanded", "true");
  });

  it("the lists of a filter bar that mounts later, and none on a page left with one open", async () => {
    const user = userEvent.setup();
    renderShell(phone, "/");
    const openYear = async () => {
      await user.click(first("combobox", "Year"));
      await scrollTo(400);
      expectOpen();
    };
    await user.click(screen.getByRole("link", { name: "To Explore" }));
    await openYear();
    await user.click(screen.getByRole("link", { name: "To Home" }));
    await scrollTo(500);
    expectFolded();
    await scrollTo(0);
    await user.click(screen.getByRole("link", { name: "To Explore" }));
    await openYear();
  });

  it.each(["phone search has opened and closed", "sign-in has resolved"])(
    "the account menu once %s, which replaces its button",
    async (when) => {
      const user = userEvent.setup();
      setAuthTokens(token());
      renderShell(phone);
      await accountButtons();
      if (when.startsWith("phone search")) {
        await user.click(first("button", "Search films"));
        await user.click(first("button", "Close search"));
        await accountButtons();
      }
      await user.click(first("button", profile.username));
      await waitFor(() =>
        expect(first("button", profile.username)).toHaveAttribute(
          "aria-expanded",
          "true",
        ),
      );
      await scrollTo(400);
      expectOpen();
    },
  );
});

describe("a fold with the advanced filters open", () => {
  const advanced = () =>
    screen.getByRole("button", { name: "Advanced filters", hidden: true });
  const drawer = () => screen.getByTestId("collapsible-sub-nav-drawer");
  const fields = () =>
    screen.getAllByRole<HTMLInputElement>("spinbutton", { hidden: true });
  const field = (index: number) => {
    const found = fields()[index];
    if (!found) throw new Error(`Missing field ${index}`);
    return found;
  };
  /** types over what a field holds, without emptying it first */
  const typeOver = (index: number, value: string) =>
    userEvent.type(field(index), value, {
      initialSelectionStart: 0,
      initialSelectionEnd: field(index).value.length,
    });

  it("drops the edits, moves focus to the folded button, closes the filters, then hides the bar", async () => {
    renderShell(phone, filtered);
    await typeOver(0, "1995");
    expect(field(0)).toHaveValue(1995);
    // a field keeps the bars open while it has focus
    act(() => advanced().focus());
    const asFocusMoved: object[] = [];
    const onFocusIn = () =>
      asFocusMoved.push({
        year: field(0).value,
        onButton: foldedButton()?.matches(":focus"),
        filtersOpen: !drawer().hasAttribute("inert"),
        barInReach: !filterBar().hasAttribute("inert"),
      });
    document.addEventListener("focusin", onFocusIn);
    try {
      await scrollTo(400);
    } finally {
      document.removeEventListener("focusin", onFocusIn);
    }
    expect(asFocusMoved).toEqual([
      { year: "1990", onButton: true, filtersOpen: true, barInReach: true },
    ]);
    expect(drawer()).toHaveAttribute("inert");
    expectFolded();
  });

  const address = () => screen.getByLabelText("Address");
  // past the wait after which a field applies what was typed
  const waitForEdits = () =>
    act(() => new Promise((resolve) => setTimeout(resolve, 650)));

  it.each([
    ["year", 0, "1995", 1990],
    ["rating", 2, "7", 6],
  ])(
    "drops a %s that isn't applied yet, and asks for the same films",
    async (_, index, edit, before) => {
      const user = userEvent.setup();
      renderShell(phone, filtered);
      await typeOver(index, edit);
      expect(field(index)).toHaveValue(Number(edit));
      act(() => field(index).blur());
      await scrollTo(400);
      await waitForEdits();
      expectFolded();
      expect(address()).toHaveTextContent(filtered);

      await user.click(foldedButton() ?? document.body);
      await user.click(advanced());
      expect(drawer()).not.toHaveAttribute("inert");
      expect(field(index)).toHaveValue(before);
    },
  );

  it("keeps a year taken off by emptying its field, which applies at once, and drops what was typed after", async () => {
    const user = userEvent.setup();
    renderShell(phone, filtered);
    await user.clear(field(0));
    const withoutYear = "/browse?maxYear=2010&minRating=6&maxRating=9";
    expect(address()).toHaveTextContent(withoutYear);
    await user.type(field(0), "1995");
    act(() => field(0).blur());
    await scrollTo(400);
    await waitForEdits();
    expectFolded();
    expect(address()).toHaveTextContent(withoutYear);

    await user.click(foldedButton() ?? document.body);
    await user.click(advanced());
    expect(field(0)).toHaveValue(null);
  });
});

describe("filters a page brings open while the bars are folded", () => {
  const drawer = () => screen.getByTestId("collapsible-sub-nav-drawer");

  it("close where the page is down at its earlier place", async () => {
    const user = userEvent.setup();
    renderShell(phone, "/movie/550");
    await scrollTo(400);
    await user.click(screen.getByRole("link", { name: "To filtered Explore" }));
    await waitFor(() => expect(drawer()).toHaveAttribute("inert"));
    expectFolded();
    await user.click(foldedButton() ?? document.body);
    expectOpen();
    expect(drawer()).toHaveAttribute("inert");
    expect(bottomLink("Explore")).toHaveFocus();
  });

  it("stay where the page starts at its top, which opens the bars", async () => {
    const user = userEvent.setup();
    renderShell(phone, "/movie/550");
    await scrollTo(400);
    vi.stubGlobal("scrollY", 0);
    await user.click(screen.getByRole("link", { name: "To filtered Explore" }));
    await scrollTo(0);
    expectOpen();
    expect(drawer()).not.toHaveAttribute("inert");
  });
});

describe("the bottom bar's links under open filters", () => {
  const advanced = () =>
    screen.getByRole("button", { name: "Advanced filters", hidden: true });
  const links = () => screen.getByTestId("bottom-bar-links");

  /** jsdom lays nothing out, so the open filters' height and the bottom bar's place are given */
  function layOut(windowHeight: () => number) {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.id === "bottom-bar")
          return new DOMRect(12, windowHeight() - 72, 366, 60);
        if (this.dataset.testid === "collapsible-sub-nav")
          return new DOMRect(0, 65, 390, 500);
        return new DOMRect();
      },
    );
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue(drawn);
    document.documentElement.style.setProperty(
      "--chakra-sizes-layout-navbar",
      "65px",
    );
  }

  it.each([
    // the filters end at 565px, and the bar starts 72px above the window's foot
    ["a phone", 375, 553, 84],
    ["a phone where they end just over it", 390, 628, 9],
    ["a phone tall enough for both", 390, 664, 0],
    ["a tablet", 768, 553, 84],
    ["a tablet tall enough for both", 768, 664, 0],
  ])("on %s", async (_, width, height, covered) => {
    layOut(() => height);
    const user = userEvent.setup();
    renderShell([width, height]);
    expect(links()).not.toHaveAttribute("inert");
    const bar = screen
      .getAllByRole("navigation", { name: "Main", hidden: true })
      .find((each) => each.contains(links()));
    const cut = () => bar && getComputedStyle(bar).clipPath;
    expect(cut()).toBe("none");
    await user.click(advanced());
    if (covered) {
      expect(links()).toHaveAttribute("inert");
      // it shows and takes presses below the filters alone
      expect(cut()).toMatch(new RegExp(`^inset\\(${covered}px -`));
    } else {
      expect(links()).not.toHaveAttribute("inert");
      expect(cut()).toBe("none");
    }
    // the filters' height takes a moment to follow, and the bar doesn't wait for it
    await user.click(advanced());
    expect(links()).not.toHaveAttribute("inert");
    expect(cut()).toBe("none");
  });

  it("come back as the window grows", async () => {
    let height = 553;
    layOut(() => height);
    const user = userEvent.setup();
    renderShell([375, height]);
    await user.click(advanced());
    expect(links()).toHaveAttribute("inert");
    height = 700;
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(links()).not.toHaveAttribute("inert");
  });
});

describe("around a folded shell", () => {
  it("back to top opens the bars without waiting for the page to move", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("scrollTo", vi.fn());
    renderShell(phone);
    await scrollTo(400);
    expectFolded();
    await user.click(screen.getByRole("button", { name: "Scroll to top" }));
    expectOpen();
  });

  it("Log gives focus to the folded button as it closes", async () => {
    const user = userEvent.setup();
    setAuthTokens(token());
    renderShell(phone);
    const log = await screen.findByRole("button", {
      name: "Log a film",
      hidden: true,
    });
    await user.click(log);
    const dialog = await screen.findByRole("dialog", { name: "Review or log" });
    // the page is let go a moment before the dialog closes, and moves
    await act(async () => {
      document.body.removeAttribute("data-scroll-lock");
    });
    await scrollTo(400);
    expectFolded();
    vi.spyOn(log, "getClientRects").mockReturnValue(drawn);
    const button = foldedButton();
    if (!button) throw new Error("The shell folds");
    vi.spyOn(button, "getClientRects").mockReturnValue(drawn);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(foldedButton()).toHaveFocus());
  });
});

it("Search again puts the words in the wide bar's field, over what was typed there", async () => {
  const user = userEvent.setup();
  mockViewport(1280, 800);
  render(
    <TestProviders>
      <MemoryRouter>
        <AuthContextProvider>
          <EntryDialogHost>
            <ShellProvider>
              <NavBar />
              <GridEmptyState searchedFor="alein" />
            </ShellProvider>
          </EntryDialogHost>
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
  await screen.findByRole("link", { name: "Sign in" });
  // the narrow bar's own field, if it opened, would be a second one
  const field = () =>
    screen.getByRole("combobox", { name: "Search films", hidden: true });
  await user.type(field(), "star");
  await user.click(screen.getByRole("button", { name: "Search again" }));
  expect(field()).toHaveFocus();
  expect(field()).toHaveValue("alein");
});

function holdSignIn(signedIn: boolean) {
  const held = gate();
  if (signedIn) setAuthTokens(token());
  server.use(
    http.get(
      signedIn
        ? `${apiBaseUrl}/profile/`
        : `${siteOrigin}/_allauth/browser/v1/auth/session`,
      async () => {
        await held.wait;
        return signedIn
          ? HttpResponse.json(profile)
          : HttpResponse.json({ status: 401 }, { status: 401 });
      },
    ),
  );
  return held.release;
}

function renderWaitingBar(narrow: boolean, page?: ReactNode) {
  const [width, height] = narrow ? phone : ([1280, 800] as const);
  mockViewport(width, height);
  return render(
    <StrictMode>
      <TestProviders>
        <MemoryRouter>
          <AuthContextProvider>
            <EntryDialogHost>
              <ShellProvider>
                {narrow ? <PhoneNavBar /> : <WideNavBar />}
                <GridEmptyState searchedFor="alein" />
                {page}
              </ShellProvider>
            </EntryDialogHost>
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>
    </StrictMode>,
  );
}

const searchName = { name: "Search films" };

it.each([
  { narrow: false, signedIn: true },
  { narrow: false, signedIn: false },
  { narrow: true, signedIn: true },
  { narrow: true, signedIn: false },
])(
  "keeps controls out of reach until sign-in is known (narrow=$narrow, signed in=$signedIn)",
  async ({ narrow, signedIn }) => {
    const release = holdSignIn(signedIn);
    const user = userEvent.setup();
    const searchRole = narrow ? "button" : "combobox";
    const logName = { name: narrow ? "Log a film" : "Log", exact: true };
    renderWaitingBar(narrow);
    try {
      const first = screen.getByRole("link", { name: "CineXplorer" });
      const links = narrow
        ? []
        : signedIn
          ? ["Explore", "Watchlist", "Library", "History"]
          : ["Explore"];
      expect(screen.queryByRole(searchRole, searchName)).toBeNull();
      expect(screen.queryByRole("button", logName)).toBeNull();
      expect(screen.queryByRole("button", { name: "Account" })).toBeNull();
      expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
      for (const stop of [
        first,
        ...links.map((name) => screen.getByRole("link", { name })),
        screen.getByRole("button", { name: "Search again" }),
      ]) {
        await user.tab();
        expect(stop).toHaveFocus();
      }

      release();
      if (signedIn) {
        await screen.findByRole("button", { name: profile.username });
        expect(screen.getByRole("button", logName)).toBeVisible();
      } else {
        await screen.findByRole("link", { name: "Sign in" });
        expect(screen.queryByRole("button", logName)).toBeNull();
      }
      expect(screen.getByRole(searchRole, searchName)).toBeVisible();
    } finally {
      release();
    }
  },
);

it("shows the unresolved controls after one second while a profile read keeps failing", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const requested = gate();
  setAuthTokens(token());
  server.use(
    http.get(`${apiBaseUrl}/profile/`, () => {
      requested.release();
      return HttpResponse.json({}, { status: 503 });
    }),
  );
  const view = renderWaitingBar(false);
  try {
    await requested.wait;
    act(() => vi.advanceTimersByTime(999));
    expect(screen.queryByRole("combobox", searchName)).toBeNull();
    expect(screen.queryByRole("button", { name: "Log" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Account" })).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("combobox", searchName)).toBeVisible();
    expect(screen.getByRole("button", { name: "Log" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Account" })).toBeVisible();
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});

it.each([false, true])(
  "focuses search inside the Search again press during the wait (narrow=%s)",
  async (narrow) => {
    const release = holdSignIn(false);
    const user = userEvent.setup();
    renderWaitingBar(narrow);
    const searchRole = narrow ? "button" : "combobox";
    const again = screen.getByRole("button", { name: "Search again" });
    let focusedDuringPress = false;
    const rememberFocus = (event: MouseEvent) => {
      if (event.target === again)
        focusedDuringPress =
          screen.queryByRole("combobox", searchName)?.matches(":focus") ??
          false;
    };
    window.addEventListener("click", rememberFocus);
    try {
      expect(screen.queryByRole(searchRole, searchName)).toBeNull();
      await user.click(again);
      const field = screen.getByRole("combobox", searchName);
      expect(focusedDuringPress).toBe(true);
      expect(field).toHaveValue("alein");
      if (narrow) await user.keyboard("{Escape}");
      expect(screen.getByRole(searchRole, searchName)).toBeVisible();
    } finally {
      window.removeEventListener("click", rememberFocus);
      release();
    }
  },
);

function SessionActions() {
  const auth = useAuthContext();
  const client = useQueryClient();
  return (
    <>
      <button
        onClick={() => void client.resetQueries({ queryKey: sessionKey })}
      >
        Read session again
      </button>
      <button onClick={() => void auth?.login(profile.username, "test")}>
        Sign in here
      </button>
      <button onClick={() => void auth?.logout({ repeated: true })}>
        Retry sign-out
      </button>
    </>
  );
}

it("keeps the search field during a new session read, sign-in and sign-out on the same page", async () => {
  server.use(
    http.post(`${apiBaseUrl}/token/`, () =>
      HttpResponse.json({ user_id: profile.id, access_token: token() }),
    ),
    http.post(`${apiBaseUrl}/logout/`, () =>
      HttpResponse.json({}, { status: 503 }),
    ),
  );
  const user = userEvent.setup();
  renderWaitingBar(false, <SessionActions />);
  await screen.findByRole("link", { name: "Sign in" });
  const search = screen.getByRole("combobox", searchName);
  await user.type(search, "alien");

  const readAgain = holdSignIn(false);
  try {
    await user.click(
      screen.getByRole("button", { name: "Read session again" }),
    );
    expect(screen.getByRole("combobox", searchName)).toBe(search);
  } finally {
    readAgain();
  }
  await screen.findByRole("link", { name: "Sign in" });

  await user.click(screen.getByRole("button", { name: "Sign in here" }));
  await screen.findByRole("button", { name: profile.username });
  expect(screen.getByRole("button", { name: "Log" })).toBeVisible();
  expect(screen.getByRole("combobox", searchName)).toBe(search);

  await user.click(screen.getByRole("button", { name: "Retry sign-out" }));
  await screen.findByRole("link", { name: "Sign in" });
  expect(screen.queryByRole("button", { name: "Log" })).toBeNull();
  expect(screen.getByRole("combobox", searchName)).toBe(search);
  expect(search).toHaveValue("alien");
});
