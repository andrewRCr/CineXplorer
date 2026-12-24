import { renderToStaticMarkup } from "react-dom/server";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import {
  RiBookmarkFill,
  RiBookmarkLine,
  RiCompass3Fill,
  RiCompass3Line,
  RiHistoryFill,
  RiHistoryLine,
  RiHome5Fill,
  RiHome5Line,
  RiStackFill,
  RiStackLine,
} from "react-icons/ri";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, expect, it } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import { siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import AccountControl from "@/components/layout/navbar/AccountControl";
import { BottomBar } from "@/components/layout/shell/BottomBar";

const pages = [
  { name: "Home", path: "/", line: RiHome5Line, fill: RiHome5Fill },
  {
    name: "Explore",
    path: "/browse",
    line: RiCompass3Line,
    fill: RiCompass3Fill,
  },
  {
    name: "Watchlist",
    path: "/watchlist",
    line: RiBookmarkLine,
    fill: RiBookmarkFill,
  },
  { name: "Library", path: "/library", line: RiStackLine, fill: RiStackFill },
  {
    name: "History",
    path: "/history",
    line: RiHistoryLine,
    fill: RiHistoryFill,
  },
];

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});

function Address() {
  const { pathname, search } = useLocation();
  return <output aria-label="Address">{`${pathname}${search}`}</output>;
}

function renderBar(entry = "/") {
  render(
    <TestProviders>
      <MemoryRouter initialEntries={[entry]}>
        <AuthContextProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              {pages.slice(2).map(({ path, name }) => (
                <Route key={path} path={path} element={<h1>{name}</h1>} />
              ))}
            </Route>
            <Route path="*" element={null} />
          </Routes>
          {/* shows once the sign-in check has resolved, either way */}
          <AccountControl />
          <BottomBar />
          <Address />
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
}

const links = () =>
  within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");

/** an icon's drawing, whatever size and color it is given */
function drawing(markup: string) {
  const icon = document.createElement("div");
  icon.innerHTML = markup;
  return icon.querySelector("path")?.getAttribute("d");
}

function expectPages(current: string | null) {
  expect(links().map((link) => link.getAttribute("href"))).toEqual(
    pages.map(({ path }) => path),
  );
  for (const [index, { name, line: Line, fill: Fill }] of pages.entries()) {
    const link = links()[index];
    if (!link) throw new Error(`Missing ${name}`);
    const isCurrent = name === current;
    expect(link).toHaveAccessibleName(name);
    if (isCurrent) expect(link).toHaveAttribute("aria-current", "page");
    else expect(link).not.toHaveAttribute("aria-current");
    expect(drawing(link.innerHTML)).toBe(
      drawing(renderToStaticMarkup(isCurrent ? <Fill /> : <Line />)),
    );
  }
}

it.each(["anonymous", "resolving", "authenticated"])(
  "holds the five pages, named and in order, when %s",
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
    try {
      if (status === "anonymous")
        await screen.findByRole("link", { name: "Sign in" });
      if (status === "authenticated")
        await screen.findByRole("button", { name: profile.username });
      expectPages("Home");
    } finally {
      held.release();
    }
  },
);

it.each([
  ["/", "Home"],
  ["/browse", "Explore"],
  ["/browse/now-playing", "Explore"],
  ["/browse/upcoming", "Explore"],
  ["/watchlist", "Watchlist"],
  ["/library/", "Library"],
  ["/history", "History"],
  ["/movie/550", null],
  ["/search?query=alien", null],
])("marks the page at %s as %s", async (entry, current) => {
  setAuthTokens(token());
  renderBar(entry);
  await screen.findByRole("button", { name: profile.username });
  expectPages(current);
});

it.each(["Watchlist", "Library", "History"])(
  "leads a signed-out press on %s to sign-in, with that page to return to",
  async (name) => {
    const user = userEvent.setup();
    renderBar();
    await screen.findByRole("link", { name: "Sign in" });
    await user.click(screen.getByRole("link", { name }));
    expect(screen.getByLabelText("Address")).toHaveTextContent(
      `/login?next=${encodeURIComponent(`/${name.toLowerCase()}`)}`,
    );
  },
);
