import { Link, MemoryRouter, useLocation } from "react-router";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpResponse, http } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { server } from "@tests/mocks/server";
import {
  authHandlers,
  clearBrowserAuth,
  demoToken,
  profile,
  token,
} from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { TestProviders } from "@tests/helpers/test-providers";
import { styleSystem, expectResolvedColor } from "@tests/helpers/theme-styles";
import { mockViewport } from "@tests/helpers/viewport";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import AccountControl from "../AccountControl";

function Location() {
  const location = useLocation();
  return (
    <output aria-label="Location">
      {location.pathname}
      {location.search}
    </output>
  );
}
function renderControl(entry = "/browse?genres=27") {
  return render(
    <TestProviders system={styleSystem}>
      <MemoryRouter initialEntries={[entry]}>
        <AuthContextProvider>
          <AccountControl />
          <Location />
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
}
beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  window.location.href = "http://localhost:3000/";
});

it("holds the account space until the session check settles", async () => {
  const held = gate();
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      await held.wait;
      return HttpResponse.json({
        meta: { is_authenticated: true },
        data: { user: profile },
      });
    }),
  );
  renderControl();
  expect(
    screen.queryByRole("link", { name: "Sign in" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  held.release();
  expect(
    await screen.findByRole("button", { name: profile.username }),
  ).toBeVisible();
});

it("is named Account until a slow profile gives the visitor's name", async () => {
  const held = gate();
  server.use(
    http.get(`${apiBaseUrl}/profile/`, async () => {
      await held.wait;
      return HttpResponse.json(profile);
    }),
  );
  setAuthTokens(token());
  renderControl();
  expect(await screen.findByRole("button", { name: "Account" })).toBeVisible();
  held.release();
  expect(
    await screen.findByRole("button", { name: profile.username }),
  ).toBeVisible();
});

it("links signed-out visitors back to their current page with keyboard focus", async () => {
  const user = userEvent.setup();
  renderControl();
  const link = await screen.findByRole("link", { name: "Sign in" });
  expect(link).toHaveAttribute("href", "/login?next=%2Fbrowse%3Fgenres%3D27");
  await user.tab();
  expect(link).toHaveFocus();
  expectResolvedColor(link, "color", "var(--chakra-colors-foreground)");
  expectResolvedColor(link, "outline-color", "var(--chakra-colors-ring)");
});

it("opens the Sign out menu and returns focus on Escape", async () => {
  const user = userEvent.setup();
  setAuthTokens(token());
  renderControl();
  const trigger = await screen.findByRole("button", { name: profile.username });
  expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expectResolvedColor(trigger, "color", "var(--chakra-colors-foreground)");
  const name = screen.getByText(profile.username);
  // computed lengths resolve rem against this document's root font size
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  expect(getComputedStyle(name).maxWidth).toBe(`${12 * rem}px`);
  expect(getComputedStyle(name).whiteSpace).toBe("nowrap");
  expect(getComputedStyle(name).overflow).toBe("hidden");
  expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
  // the decorative avatar is outside the accessibility tree; inspect its rendered colors through the trigger
  // eslint-disable-next-line testing-library/no-node-access
  const avatar = trigger.lastElementChild;
  if (!(avatar instanceof HTMLElement)) throw new Error("Missing avatar");
  expectResolvedColor(avatar, "color", "var(--chakra-colors-foreground)");
  expectResolvedColor(
    avatar,
    "background-color",
    "var(--chakra-colors-layer-02)",
  );
  await user.click(trigger);
  const menu = await screen.findByRole("menu");
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(
    within(menu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent),
  ).toEqual(["Sign out"]);
  expectResolvedColor(menu, "background-color", "var(--chakra-colors-popover)");
  expectResolvedColor(
    menu,
    "border-color",
    "var(--chakra-colors-border-subtle-02)",
  );
  expect(getComputedStyle(menu).borderWidth).toBe("1px");
  expectResolvedColor(
    within(menu).getByRole("menuitem", { name: "Sign out" }),
    "color",
    "var(--chakra-colors-on-popover)",
  );
  await user.keyboard("{ArrowDown}");
  expect(menu).toHaveFocus();
  const highlighted = within(menu)
    .getAllByRole("menuitem")
    .find((item) => item.hasAttribute("data-highlighted"));
  if (!highlighted) throw new Error("No highlighted menu item");
  expectResolvedColor(
    highlighted,
    "background-color",
    "var(--chakra-colors-tertiary)",
  );
  expectResolvedColor(highlighted, "color", "var(--chakra-colors-on-tertiary)");
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
  );
  expect(trigger).toHaveFocus();
});

it("closes the menu by a tap outside it, which follows no link under it", async () => {
  const user = userEvent.setup();
  setAuthTokens(token());
  render(
    <TestProviders system={styleSystem}>
      <MemoryRouter initialEntries={["/browse"]}>
        <AuthContextProvider>
          <AccountControl />
          <Link to="/history">Under the finger</Link>
          <Location />
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
  const trigger = await screen.findByRole("button", { name: profile.username });
  await user.click(trigger);
  const menu = await screen.findByRole("menu");
  await waitFor(() => expect(menu).toHaveFocus());
  const link = screen.getByText("Under the finger");
  await user.pointer([{ keys: "[TouchA]", target: link }]);
  await waitFor(() => expect(menu).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(screen.getByRole("status")).toHaveTextContent("/browse");
  await user.pointer([{ keys: "[TouchA]", target: link }]);
  expect(screen.getByRole("status")).toHaveTextContent("/history");
});

it("posts sign out, closes the menu and lets sign-out choose Login", async () => {
  const user = userEvent.setup();
  let signedOut = false;
  server.use(
    http.post(`${apiBaseUrl}/logout/`, () => {
      signedOut = true;
      return HttpResponse.json({ message: "Logged out" });
    }),
  );
  setAuthTokens(token());
  renderControl();
  await user.click(
    await screen.findByRole("button", { name: profile.username }),
  );
  await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
  await waitFor(() => expect(signedOut).toBe(true));
  expect(await screen.findByRole("link", { name: "Sign in" })).toBeVisible();
  expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/login$/);
  await waitFor(() =>
    expect(window.location.href).toBe("/login?signed_out=true"),
  );
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

const widths = [
  { layout: "phone", width: 390 },
  { layout: "wide", width: 1280 },
];

/** the letter in the control's circle, which is drawn by style and hidden from a screen reader */
function initialIn(control: HTMLElement) {
  return control.querySelector("[data-initial]")?.getAttribute("data-initial");
}

function highlightedIn(menu: HTMLElement) {
  return within(menu)
    .getAllByRole("menuitem")
    .filter((item) => item.hasAttribute("data-highlighted"))
    .map((item) => item.textContent);
}

describe("in a demo", () => {
  // the nightly job deletes this one on a Tuesday, at 10:30 am in London
  const demo = {
    ...profile,
    username: "demo-3f9a1c",
    demo_ends_at: "2030-01-08T10:30:00Z",
  };
  const line = (day: string) =>
    `Your demo lasts until ${day}. Signing out ends it now.`;

  beforeEach(() => {
    vi.stubEnv("TZ", "Europe/London");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime("2030-01-07T15:00:00Z");
    server.use(
      http.get(`${apiBaseUrl}/profile/`, () => HttpResponse.json(demo)),
    );
    // it outlasts the night one of these tests skips
    setAuthTokens(demoToken(Date.parse("2030-01-09T00:00:00Z") / 1000));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const findControl = () =>
    screen.findByRole("button", { name: "Demo account" });

  /** open the menu by keyboard, which lights its first item */
  async function openByKeyboard(user: ReturnType<typeof userEvent.setup>) {
    await findControl();
    await user.tab();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    await waitFor(() =>
      expect(highlightedIn(menu)).toEqual(["Create account"]),
    );
    return menu;
  }

  it.each(widths)(
    'reads "Demo", with "D" as its initial, and is named "Demo account" on a $layout screen',
    async ({ width }) => {
      mockViewport(width, 800);
      renderControl();
      const control = await findControl();
      expect(within(control).getByText("Demo")).toBeInTheDocument();
      expect(initialIn(control)).toBe("D");
      expect(screen.queryByText(demo.username)).not.toBeInTheDocument();
    },
  );

  it.each(widths)(
    "says how long it lasts as its menu's description on a $layout screen",
    async ({ width }) => {
      const user = userEvent.setup();
      mockViewport(width, 800);
      renderControl();
      await user.click(await findControl());
      const menu = await screen.findByRole("menu", { name: "Demo account" });
      expect(menu).toHaveAccessibleDescription(line("Tuesday"));
      expect(within(menu).getByText(line("Tuesday"))).toBeVisible();
    },
  );

  it("works the day out each time the menu opens, on a page left open overnight", async () => {
    const user = userEvent.setup();
    renderControl();
    const control = await findControl();
    await user.click(control);
    expect(await screen.findByRole("menu")).toHaveAccessibleDescription(
      line("Tuesday"),
    );
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    vi.setSystemTime("2030-01-08T08:00:00Z");
    await user.click(control);
    expect(await screen.findByRole("menu")).toHaveAccessibleDescription(
      line("later today"),
    );
  });

  it("limits its menu's width, so the line can wrap", async () => {
    const user = userEvent.setup();
    renderControl();
    await user.click(await findControl());
    const menu = await screen.findByRole("menu");
    // the limit is the room beside the control, which only a browser's layout can measure
    expect(getComputedStyle(menu).maxWidth).not.toBe("none");
  });

  it('moves by key between "Create account" and "Sign out" alone', async () => {
    const user = userEvent.setup();
    renderControl();
    const menu = await openByKeyboard(user);
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Create account", "Sign out"]);
    await user.keyboard("{ArrowUp}");
    expect(highlightedIn(menu)).toEqual(["Create account"]);
    await user.keyboard("{ArrowDown}");
    expect(highlightedIn(menu)).toEqual(["Sign out"]);
    await user.keyboard("{ArrowDown}");
    expect(highlightedIn(menu)).toEqual(["Sign out"]);
    await user.keyboard("{Home}");
    expect(highlightedIn(menu)).toEqual(["Create account"]);
  });

  it("keeps Tab on the menu, as one with no link does", async () => {
    const user = userEvent.setup();
    renderControl();
    await user.click(await findControl());
    const menu = await screen.findByRole("menu");
    await waitFor(() => expect(menu).toHaveFocus());
    // jsdom gives nothing a box, and the menu takes only what has one for a stop
    const box = new DOMRect(0, 0, 80, 48);
    vi.spyOn(
      within(menu).getByRole("menuitem", { name: "Create account" }),
      "getClientRects",
    ).mockReturnValue(Object.assign([box], { item: () => box }));
    await user.tab();
    expect(menu).toHaveFocus();
  });

  it.each(["a press", "Enter", "Space"])(
    'opens sign-up by %s on "Create account", with the page to return to',
    async (how) => {
      const user = userEvent.setup();
      renderControl();
      const menu = await openByKeyboard(user);
      const item = within(menu).getByRole("menuitem", {
        name: "Create account",
      });
      const signUp = "/register?next=%2Fbrowse%3Fgenres%3D27";
      expect(item).toHaveAttribute("href", signUp);
      if (how === "a press") await user.click(item);
      else await user.keyboard(how === "Enter" ? "{Enter}" : " ");
      await waitFor(() =>
        expect(screen.getByLabelText("Location")).toHaveTextContent(signUp),
      );
      await waitFor(() => expect(menu).not.toBeInTheDocument());
      expect(await findControl()).toBeVisible();
    },
  );

  it("leaves the link to the browser when Enter is pressed with Ctrl, for a new tab", async () => {
    const user = userEvent.setup();
    renderControl();
    await openByKeyboard(user);
    let isLeft = false;
    window.addEventListener(
      "click",
      (event) => {
        isLeft = event.ctrlKey && !event.defaultPrevented;
        // jsdom has no tab to open
        event.preventDefault();
      },
      { once: true },
    );
    await user.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(isLeft).toBe(true));
    expect(screen.getByLabelText("Location")).toHaveTextContent(
      "/browse?genres=27",
    );
  });

  it('ends the demo by "Sign out"', async () => {
    const user = userEvent.setup();
    let signOuts = 0;
    server.use(
      http.post(`${apiBaseUrl}/logout/`, () => {
        signOuts += 1;
        return HttpResponse.json({ message: "Logged out" });
      }),
    );
    renderControl();
    await user.click(await findControl());
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    await waitFor(() =>
      expect(window.location.href).toBe("/login?signed_out=true"),
    );
    expect(signOuts).toBe(1);
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeVisible();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

it.each(widths)(
  "keeps the username and a menu of Sign out alone for any other account on a $layout screen",
  async ({ width }) => {
    const user = userEvent.setup();
    mockViewport(width, 800);
    server.use(
      http.get(`${apiBaseUrl}/profile/`, () =>
        HttpResponse.json({ ...profile, demo_ends_at: null }),
      ),
    );
    setAuthTokens(token());
    renderControl();
    const control = await screen.findByRole("button", {
      name: profile.username,
    });
    expect(within(control).getByText(profile.username)).toBeInTheDocument();
    expect(initialIn(control)).toBe("v");
    await user.click(control);
    const menu = await screen.findByRole("menu", { name: profile.username });
    expect(menu).toHaveTextContent(/^Sign out$/);
    expect(menu).not.toHaveAttribute("aria-describedby");
    expect(getComputedStyle(menu).maxWidth).toBe("none");
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(1);
  },
);
