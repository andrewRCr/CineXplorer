import { lazy, Suspense, useState, type ReactNode } from "react";
import {
  MemoryRouter,
  Routes,
  Route,
  Outlet,
  Link,
  useLocation,
  useNavigate,
} from "react-router";
import { render, screen, act, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import ErrorBoundary from "@/components/core/ErrorBoundary";
import { ThemeSelectProvider } from "@/components/core/chakra/theme-provider";
import { TestProviders } from "@tests/helpers/test-providers";
import { styleSystem, expectResolvedColor } from "@tests/helpers/theme-styles";
import { authHandlers, clearBrowserAuth, profile } from "@tests/helpers/auth";
import { server } from "@tests/mocks/server";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { DetailPageFrame } from "@/components/layout/DetailPageState";
import LoadingContent from "@/components/layout/LoadingContent";
import { HeldPageContent } from "@/components/layout/PageFade";
import { useOpensPage } from "@/components/layout/usePageFade";
import Home from "@/pages/home/Home";
import { homeHandlers } from "@/pages/home/__tests__/homeFixtures";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import BaseLayout from "../BaseLayout";

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  server.use(
    http.post(`${apiBaseUrl}/logs/`, () =>
      HttpResponse.json({ success: true }),
    ),
  );
});
afterEach(() => {
  delete window.__dismissPreloadOverlay;
});

function renderLayout(children: ReactNode, entry = "/broken") {
  return render(
    <ThemeSelectProvider>
      <TestProviders system={styleSystem}>
        <MemoryRouter initialEntries={[entry]}>
          <AuthContextProvider>
            <LiveAnnouncer />
            <Suspense fallback={<p>Outside loading...</p>}>
              <Link to="/broken?fixed=1">Change query</Link>
              <Routes>
                <Route element={<BaseLayout />}>
                  <Route path="/broken" element={children} />
                  <Route path="/browse" element={<h1>Film catalog</h1>} />
                </Route>
              </Routes>
            </Suspense>
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>
    </ThemeSelectProvider>,
  );
}
function BrokenPage() {
  const { search } = useLocation();
  if (!search) throw new Error("Page failed");
  return <h1>Recovered page</h1>;
}

it("contains a page error between a working bar and footer", async () => {
  const user = userEvent.setup();
  renderLayout(<BrokenPage />);
  const heading = screen.getByRole("heading", {
    level: 1,
    name: "Oops! Something went wrong",
  });
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  const banner = screen.getByRole("banner");
  const footer = screen.getByRole("contentinfo");
  expect(
    banner.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    heading.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await user.click(screen.getByRole("link", { name: "Explore" }));
  expect(
    await screen.findByRole("heading", { name: "Film catalog" }),
  ).toBeVisible();
  expect(
    screen.queryByText("Oops! Something went wrong"),
  ).not.toBeInTheDocument();
});

it("clears a page error when only the query changes", async () => {
  const user = userEvent.setup();
  renderLayout(<BrokenPage />);
  expect(screen.getByText("Oops! Something went wrong")).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Change query" }));
  expect(
    await screen.findByRole("heading", { name: "Recovered page" }),
  ).toBeVisible();
});

it("retries a failed page in place", async () => {
  let fail = true;
  function RetryPage() {
    if (fail) throw new Error("Retryable failure");
    return <h1>Ready after retry</h1>;
  }
  const user = userEvent.setup();
  renderLayout(<RetryPage />);
  expect(screen.getByText("Oops! Something went wrong")).toBeVisible();
  fail = false;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    screen.getByRole("heading", { name: "Ready after retry" }),
  ).toBeVisible();
});

it("keeps state inside the content area across path and query navigation", async () => {
  function StatefulLayout() {
    const [count, setCount] = useState(0);
    return (
      <>
        <button onClick={() => setCount(count + 1)}>Count {count}</button>
        <Link to="/second">Next path</Link>
        <Link to="/second?x=1">Next query</Link>
        <Outlet />
      </>
    );
  }
  const user = userEvent.setup();
  render(
    <ThemeSelectProvider>
      <TestProviders>
        <MemoryRouter initialEntries={["/first"]}>
          <AuthContextProvider>
            <Routes>
              <Route element={<BaseLayout />}>
                <Route element={<StatefulLayout />}>
                  <Route path="/first" element={<h1>First</h1>} />
                  <Route path="/second" element={<h1>Second</h1>} />
                </Route>
              </Route>
            </Routes>
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>
    </ThemeSelectProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Count 0" }));
  await user.click(screen.getByRole("link", { name: "Next path" }));
  expect(screen.getByRole("button", { name: "Count 1" })).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Next query" }));
  expect(screen.getByRole("button", { name: "Count 1" })).toBeVisible();
});

it.each([null, "google", "github"])(
  "loads a lazy page under the bar (provider=%s)",
  async (provider) => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const Page = lazy(async () => {
      await pending;
      return { default: () => <h1>Lazy page</h1> };
    });
    if (provider) sessionStorage.setItem("oauth_in_progress", provider);
    const dismissed = vi.fn();
    window.__dismissPreloadOverlay = dismissed;
    renderLayout(<Page />);
    expect(screen.getByRole("banner")).toBeVisible();
    const message = provider
      ? `Signing in with ${provider === "google" ? "Google" : "GitHub"}...`
      : "Loading...";
    if (provider) expect(screen.getByText(message)).toBeVisible();
    else expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeVisible();
    expect(dismissed).toHaveBeenCalledTimes(1);
    await act(async () => {
      release?.();
      await pending;
    });
    expect(
      await screen.findByRole("heading", { name: "Lazy page" }),
    ).toBeVisible();
    expect(dismissed).toHaveBeenCalledTimes(1);
  },
);

it("colors the error display separator with the subtle theme border", async () => {
  function Throw(): never {
    throw new Error("Details failure");
  }
  render(
    <ThemeSelectProvider>
      <TestProviders system={styleSystem}>
        <ErrorBoundary showErrorDetails>
          <Throw />
        </ErrorBoundary>
      </TestProviders>
    </ThemeSelectProvider>,
  );
  const separator = await screen.findByRole("separator");
  expectResolvedColor(
    separator,
    "border-top-color",
    "var(--chakra-colors-border-subtle-01)",
  );
});

it("holds the page in the one main landmark, apart from the bars and the footer", () => {
  renderLayout(<h1>Film page</h1>);
  const main = screen.getByRole("main");
  expect(
    within(main).getByRole("heading", { level: 1, name: "Film page" }),
  ).toBeVisible();
  const shell = [
    screen.getByRole("banner"),
    screen.getByRole("contentinfo"),
    ...screen.getAllByRole("navigation"),
  ];
  for (const part of shell) {
    expect(main).not.toContainElement(part);
    expect(part).not.toContainElement(main);
  }
});

it("keeps a page's error in the main landmark", () => {
  renderLayout(<BrokenPage />);
  expect(
    within(screen.getByRole("main")).getByRole("heading", {
      name: "Oops! Something went wrong",
    }),
  ).toBeVisible();
});

it("keeps the same wait through route code, sign-in and signed-in Home's first reads", async () => {
  homeHandlers();
  const code = gate();
  const session = gate();
  const viewing = gate();
  const Page = lazy(async () => {
    await code.wait;
    return { default: Home };
  });
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      await session.wait;
      return HttpResponse.json({
        meta: { is_authenticated: true },
        data: { user: profile },
      });
    }),
    http.get(`${apiBaseUrl}/user-movie-data/entries`, async () => {
      await viewing.wait;
      return HttpResponse.json({
        page: 1,
        total_pages: 0,
        total_results: 0,
        results: [],
      });
    }),
  );
  const message = "Loading...";
  const text = () => screen.getByText(message, { selector: "p" });
  renderLayout(<Page />);
  try {
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    const codeText = await screen.findByText(
      message,
      { selector: "p" },
      { timeout: 3000 },
    );
    const region = screen.getByRole("status");
    await waitFor(() => expect(region).toHaveTextContent(message));
    code.release();
    await waitFor(() => expect(codeText).not.toBeInTheDocument());
    const sessionText = text();
    expect(sessionText).toBeVisible();
    session.release();
    await waitFor(() => expect(sessionText).not.toBeInTheDocument());
    expect(text()).toBeVisible();
    expect(region).toHaveTextContent(message);
  } finally {
    code.release();
    session.release();
    viewing.release();
  }
  expect(
    await screen.findByRole("heading", { name: /^Welcome/ }),
  ).toBeVisible();
});

function observeFades() {
  const targets: Element[] = [];
  const descriptor = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "animate",
  );
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value(this: Element) {
      targets.push(this);
      return { cancel: vi.fn() };
    },
  });
  return {
    targets,
    restore() {
      if (descriptor)
        Object.defineProperty(Element.prototype, "animate", descriptor);
      else Reflect.deleteProperty(Element.prototype, "animate");
    },
  };
}

function renderArrivals(
  entry = "/first",
  personCode: Promise<void> = Promise.resolve(),
) {
  function Arrival() {
    const navigate = useNavigate();
    const { pathname, search, hash } = useLocation();
    const [waiting, setWaiting] = useState(pathname === "/wait");
    return (
      <>
        <h1>
          {pathname}
          {search}
          {hash}
        </h1>
        <Link to="/second">Go forward</Link>
        <Link to="/login">Open sign-in</Link>
        <Link to="/own-opening">Open on its own</Link>
        <Link to="/person/1">Open a person</Link>
        <Link to="/browse">Open Explore</Link>
        <Link to="/browse/now-playing">Now playing</Link>
        <Link to="/browse/upcoming">Upcoming</Link>
        <Link to="/BROWSE/UPCOMING/">Other spelling</Link>
        <Link to="/SECOND/">Same page spelling</Link>
        <Link to="?sort=b" state={{ sort: true }}>
          Sort
        </Link>
        <Link to="?query=a#results">Search and jump</Link>
        <Link to={{ pathname, search, hash: "#details" }}>Jump</Link>
        <Link to={{ pathname, search, hash }} state={{ updated: true }}>
          Change state
        </Link>
        <Link to="/first" state={{ restoreScroll: true }}>
          Restore scroll
        </Link>
        <Link
          to="/first"
          state={{
            steps: [],
            landing: { link: { id: 1, place: "films" }, top: 60 },
          }}
        >
          Land on film
        </Link>
        <button onClick={() => void navigate(-1)}>Browser Back</button>
        <button onClick={() => void navigate(1)}>Browser Forward</button>
        <button
          onClick={() =>
            void navigate({ pathname, search, hash }, { replace: true })
          }
        >
          Clear return state
        </button>
        {waiting ? (
          <>
            <LoadingContent />
            <button onClick={() => setWaiting(false)}>Finish loading</button>
          </>
        ) : (
          <p>Ready</p>
        )}
      </>
    );
  }
  function OwnOpening() {
    useOpensPage();
    return <Arrival />;
  }
  function WaitingPerson() {
    const [waiting, setWaiting] = useState(true);
    return (
      <DetailPageFrame>
        <HeldPageContent>
          {waiting ? <LoadingContent /> : <h1>Imani Cole</h1>}
        </HeldPageContent>
        <button onClick={() => setWaiting(false)}>Finish loading</button>
      </DetailPageFrame>
    );
  }
  const LatePerson = lazy(async () => {
    await personCode;
    return { default: WaitingPerson };
  });
  render(
    <ThemeSelectProvider>
      <TestProviders>
        <MemoryRouter initialEntries={[entry]}>
          <AuthContextProvider>
            <Routes>
              <Route element={<BaseLayout />}>
                <Route path="/late-person" element={<LatePerson />} />
                <Route path="/own-opening" element={<OwnOpening />} />
                <Route path="/person/:id" element={<WaitingPerson />} />
                <Route path="*" element={<Arrival />} />
              </Route>
            </Routes>
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>
    </ThemeSelectProvider>,
  );
}

it("fades the same page wrapper once on each forward path change", async () => {
  const user = userEvent.setup();
  const fades = observeFades();
  try {
    renderArrivals();
    const main = screen.getByRole("main");
    const content = within(main);
    expect(fades.targets).toEqual([]);

    await user.click(content.getByRole("link", { name: "Go forward" }));
    const second = content.getByRole("heading", { name: "/second" });
    expect(fades.targets).toHaveLength(1);
    const [wrapper] = fades.targets;
    expect(wrapper).not.toBe(main);
    expect(wrapper).toContainElement(second);

    await user.click(content.getByRole("link", { name: "Open Explore" }));
    expect(wrapper).toContainElement(
      content.getByRole("heading", { name: "/browse" }),
    );
    expect(fades.targets).toEqual([wrapper, wrapper]);
  } finally {
    fades.restore();
  }
});

it.each([
  {
    start: "Open Explore",
    samePage: [
      "Now playing",
      "Upcoming",
      "Other spelling",
      "Sort",
      "Search and jump",
      "Jump",
      "Change state",
    ],
  },
  {
    start: "Go forward",
    samePage: [
      "Same page spelling",
      "Sort",
      "Search and jump",
      "Jump",
      "Change state",
    ],
  },
])(
  "keeps one fade through $start and further changes on that page",
  async ({ start, samePage }) => {
    const user = userEvent.setup();
    const fades = observeFades();
    try {
      renderArrivals();
      const content = within(screen.getByRole("main"));
      for (const name of [start, ...samePage]) {
        await user.click(content.getByRole("link", { name }));
      }
      expect(fades.targets).toHaveLength(1);
    } finally {
      fades.restore();
    }
  },
);

it.each(["Browser Back", "Restore scroll", "Land on film"])(
  "shows %s and the replacement clearing its return state at once",
  async (back) => {
    const user = userEvent.setup();
    const fades = observeFades();
    try {
      renderArrivals();
      const content = within(screen.getByRole("main"));
      await user.click(content.getByRole("link", { name: "Go forward" }));
      await user.click(
        content.getByRole(back === "Browser Back" ? "button" : "link", {
          name: back,
        }),
      );
      expect(content.getByRole("heading", { name: "/first" })).toBeVisible();
      if (back === "Browser Back") {
        await user.click(
          content.getByRole("button", { name: "Browser Forward" }),
        );
        expect(content.getByRole("heading", { name: "/second" })).toBeVisible();
      } else {
        await user.click(
          content.getByRole("button", { name: "Clear return state" }),
        );
      }
      expect(fades.targets).toHaveLength(1);
    } finally {
      fades.restore();
    }
  },
);

it("fades across the sign-in boundary in both directions", async () => {
  const user = userEvent.setup();
  const fades = observeFades();
  try {
    renderArrivals();
    const firstMain = screen.getByRole("main");
    await user.click(
      within(firstMain).getByRole("link", { name: "Open sign-in" }),
    );
    const signIn = screen.getByRole("main");
    expect(signIn).not.toBe(firstMain);
    expect(fades.targets[0]).toContainElement(
      within(signIn).getByRole("heading", { name: "/login" }),
    );
    await user.click(within(signIn).getByRole("link", { name: "Go forward" }));
    const secondMain = screen.getByRole("main");
    expect(secondMain).not.toBe(signIn);
    expect(fades.targets).toHaveLength(2);
    expect(fades.targets[1]).toContainElement(
      within(secondMain).getByRole("heading", { name: "/second" }),
    );
  } finally {
    fades.restore();
  }
});

it("keeps the search field through the sign-in boundary once the bar's wait is over", async () => {
  mockViewport(1280, 800);
  const session = gate();
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      await session.wait;
      return HttpResponse.json({ status: 401 }, { status: 401 });
    }),
  );
  const user = userEvent.setup();
  const search = { name: "Search films" };
  try {
    renderArrivals("/login");
    expect(screen.queryByRole("combobox", search)).not.toBeInTheDocument();
    expect(
      await screen.findByRole("combobox", search, { timeout: 3000 }),
    ).toBeVisible();
    const signIn = screen.getByRole("main");

    await user.click(within(signIn).getByRole("link", { name: "Go forward" }));
    expect(screen.getByRole("main")).not.toBe(signIn);
    expect(screen.getByRole("combobox", search)).toBeVisible();

    await user.click(screen.getByRole("link", { name: "Open sign-in" }));
    expect(screen.getByRole("heading", { name: "/login" })).toBeVisible();
    expect(screen.getByRole("combobox", search)).toBeVisible();
  } finally {
    session.release();
  }
});

it("fades the finished page once on a first load that had to wait", async () => {
  const user = userEvent.setup();
  const fades = observeFades();
  try {
    renderArrivals("/wait");
    expect(fades.targets).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Finish loading" }));
    expect(fades.targets).toHaveLength(1);
    expect(fades.targets[0]).toContainElement(screen.getByText("Ready"));
  } finally {
    fades.restore();
  }
});

it("lets a page take over its opening from a layout effect", async () => {
  const user = userEvent.setup();
  const fades = observeFades();
  try {
    renderArrivals();
    const main = within(screen.getByRole("main"));
    await user.click(main.getByRole("link", { name: "Open on its own" }));
    expect(main.getByRole("heading", { name: "/own-opening" })).toBeVisible();
    expect(fades.targets).toEqual([]);
    await user.click(main.getByRole("link", { name: "Go forward" }));
    expect(fades.targets).toHaveLength(1);
  } finally {
    fades.restore();
  }
});

it.each([
  { opening: "a press", entry: "/first", backFades: 1 },
  { opening: "its address", entry: "/person/1", backFades: 0 },
])(
  "fades each part of a waiting page once as it shows, opened from $opening",
  async ({ entry, backFades }) => {
    const user = userEvent.setup();
    const fades = observeFades();
    try {
      renderArrivals(entry);
      const main = within(screen.getByRole("main"));
      const opener = main.queryByRole("link", { name: "Open a person" });
      if (opener) await user.click(opener);
      const fadesOf = (part: HTMLElement) =>
        fades.targets.filter((target) => target.contains(part)).length;
      const back = main.getByRole("link", { name: "Back to Results" });
      expect(fadesOf(back)).toBe(backFades);

      await user.click(main.getByRole("button", { name: "Finish loading" }));
      const name = main.getByRole("heading", { name: "Imani Cole" });
      await waitFor(() => expect(fadesOf(name)).toBe(1));
      expect(fadesOf(back)).toBe(backFades);
    } finally {
      fades.restore();
    }
  },
);

it("fades in what stands around a page's wait once its code has come, then the page's content", async () => {
  const user = userEvent.setup();
  const fades = observeFades();
  const code = gate();
  try {
    renderArrivals("/late-person", code.wait);
    const main = within(screen.getByRole("main"));
    const fadesOf = (part: HTMLElement) =>
      fades.targets.filter((target) => target.contains(part)).length;
    expect(main.queryByRole("link")).not.toBeInTheDocument();
    code.release();
    const back = await main.findByRole("link", { name: "Back to Results" });
    await waitFor(() => expect(fadesOf(back)).toBe(1));
    expect(fades.targets).toHaveLength(1);

    await user.click(main.getByRole("button", { name: "Finish loading" }));
    const name = main.getByRole("heading", { name: "Imani Cole" });
    await waitFor(() => expect(fadesOf(name)).toBe(1));
    expect(fadesOf(back)).toBe(1);
  } finally {
    code.release();
    fades.restore();
  }
});

it("never starts a page animation with reduced motion", async () => {
  const user = userEvent.setup();
  const fades = observeFades();
  const matchMedia = vi.mocked(window.matchMedia).getMockImplementation();
  if (!matchMedia)
    throw new Error("Expected the test media query implementation");
  const preference = vi
    .spyOn(window, "matchMedia")
    .mockImplementation((query) => ({
      ...matchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
  try {
    renderArrivals("/wait");
    await user.click(screen.getByRole("button", { name: "Finish loading" }));
    expect(screen.getByText("Ready")).toBeVisible();
    await user.click(
      within(screen.getByRole("main")).getByRole("link", {
        name: "Go forward",
      }),
    );
    expect(fades.targets).toEqual([]);
  } finally {
    preference.mockRestore();
    fades.restore();
  }
});
