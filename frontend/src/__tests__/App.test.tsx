import userEvent from "@testing-library/user-event";
import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import type { components } from "@/types/api";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { setupAppTest, startAt } from "@tests/helpers/app-test";
import { profile, token } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { homeHandlers } from "@/pages/home/__tests__/homeFixtures";
import { authSearchJourneys, mockAuthSearch } from "./App.search.fixtures";

const developmentPage = vi.hoisted(() => ({
  code: Promise.resolve(),
}));
// the page's own code, coming as late as a test asks
vi.mock("@/pages/user/TestLogin", async (importOriginal) => {
  await developmentPage.code;
  return importOriginal();
});

setupAppTest();

function startPendingProviderReturn() {
  const response = gate();
  sessionStorage.setItem("oauth_in_progress", "google");
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      await response.wait;
      return HttpResponse.json({
        meta: { is_authenticated: true },
        data: { user: profile },
      });
    }),
  );
  startAt("/login?next=%2Fwatchlist");
  return response;
}

it("offers password recovery when Google sign-in returns signed out", async () => {
  sessionStorage.setItem("oauth_in_progress", "google");
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () =>
      HttpResponse.json(
        {
          status: 401,
          data: { flows: [{ id: "verify_email", is_pending: true }] },
          meta: { is_authenticated: false },
        },
        { status: 401 },
      ),
    ),
  );
  startAt("/login?next=%2Fwatchlist");

  expect(
    await screen.findByText(
      "You're still signed out. Try again in a few minutes or choose Forgot password.",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Forgot password?" }),
  ).toHaveAttribute("href", "/forgot-password?next=%2Fwatchlist");
  expect(window.location.pathname + window.location.search).toBe(
    "/login?next=%2Fwatchlist",
  );
});

it("shows how to fix a refused GitHub sign-up and keeps the requested page", async () => {
  startAt("/login?error=signup_closed&error_process=login&next=%2Fwatchlist");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "GitHub didn't share a verified primary email address, so we couldn't create your account. Verify one in your GitHub email settings and try again, or sign up with email.",
  );
  expect(window.location.pathname + window.location.search).toBe(
    "/login?next=%2Fwatchlist",
  );
});

it("shows the usual recovery message for a generic OAuth error", async () => {
  startAt("/login?error=oauth");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Sign-in failed. Try again in a few minutes or choose Forgot password.",
  );
});

it.each([
  ["a server error", () => new HttpResponse(null, { status: 500 })],
  ["a network error", () => HttpResponse.error()],
] as const)(
  "does not infer a signed-out Google return from %s",
  async (_, respond) => {
    sessionStorage.setItem("oauth_in_progress", "google");
    server.use(
      http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, respond),
    );
    startAt("/login");

    await screen.findByRole("link", { name: "Sign in" });
    await screen.findByRole("textbox", { name: "Username or email address" });
    expect(
      screen.queryByText(/You're still signed out/),
    ).not.toBeInTheDocument();
    expect(window.location.search).toBe("");
  },
);

it("shows the normal Login form to a signed-out visitor arriving from Google Search", async () => {
  vi.spyOn(document, "referrer", "get").mockReturnValue(
    "https://www.google.com/",
  );
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () =>
      HttpResponse.json(
        {
          status: 401,
          data: { flows: [{ id: "login" }] },
          meta: { is_authenticated: false },
        },
        { status: 401 },
      ),
    ),
  );
  startAt("/login");

  await screen.findByRole("link", { name: "Sign in" });
  await screen.findByRole("textbox", { name: "Username or email address" });
  expect(screen.queryByText(/You're still signed out/)).not.toBeInTheDocument();
  expect(window.location.search).toBe("");
});

it.each([
  ["verify", "Verify your email"],
  ["reset", "Set new password"],
])(
  "keeps a Login %s link with a leftover Google sign-in marker",
  async (action, title) => {
    const address = `/login?${action}=fixture-email-key`;
    sessionStorage.setItem("oauth_in_progress", "google");
    startAt(address);

    await waitFor(() =>
      expect(sessionStorage.getItem("oauth_in_progress")).toBeNull(),
    );
    expect(window.location.pathname + window.location.search).toBe(address);
    expect(await screen.findByRole("dialog", { name: title })).toBeVisible();
  },
);

it("contains a shell failure in the last-resort full-page display", async () => {
  window.__dismissPreloadOverlay = () => {
    throw new Error("Shell failed");
  };
  startAt("/login");
  expect(
    await screen.findByRole("heading", { name: "Oops! Something went wrong" }),
  ).toBeVisible();
  expect(screen.queryByRole("banner")).not.toBeInTheDocument();
  expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
});

it("loads the protected development page with a page-level fallback", async () => {
  const code = gate();
  developmentPage.code = code.wait;
  setAuthTokens(token());
  const { container } = startAt("/testlogin");
  // the area is empty for a second, so it has nothing to find it by
  // eslint-disable-next-line testing-library/no-node-access
  const area = () => container.querySelector("div:empty");
  try {
    await waitFor(() => expect(area()).toBeInTheDocument());
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
    expect(area()).toHaveStyle({ minHeight: `${window.innerHeight}px` });
    expect(
      await screen.findByText(
        "Loading...",
        { selector: "p" },
        { timeout: 3000 },
      ),
    ).toBeVisible();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  } finally {
    code.release();
  }
  expect(
    await screen.findByRole("button", { name: "Get User Details" }),
  ).toBeVisible();
});

it.each([
  ["/library?liked=true", "Library"],
  ["/history", "History"],
])("returns from sign-in to %s", async (path, title) => {
  server.use(
    http.post(`${apiBaseUrl}/token/`, () =>
      HttpResponse.json({
        user_id: profile.id,
        access_token: token(),
        username: profile.username,
      }),
    ),
  );
  const user = userEvent.setup();
  startAt(path);
  await screen.findByRole("textbox", { name: "Username or email address" });
  await waitFor(() =>
    expect(new URL(document.URL).pathname + new URL(document.URL).search).toBe(
      `/login?next=${encodeURIComponent(path)}`,
    ),
  );
  await user.type(
    screen.getByRole("textbox", { name: "Username or email address" }),
    "viewer",
  );
  await user.type(screen.getByLabelText("Password"), "testpass123");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(
    await screen.findByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  expect(new URL(document.URL).pathname + new URL(document.URL).search).toBe(
    path,
  );
});

it.each([
  ["/watchlist?sort=added#films", "?next=%2Fwatchlist%3Fsort%3Dadded%23films"],
  ["//elsewhere.example", ""],
  ["/register", ""],
])(
  "carries only a safe return page through account links from %s",
  async (next, query) => {
    const user = userEvent.setup();
    startAt(`/login?next=${encodeURIComponent(next)}`);
    const register = await screen.findByRole("link", {
      name: "Create account",
    });
    expect(register).toHaveAttribute("href", `/register${query}`);
    expect(
      screen.getByRole("link", { name: "Forgot password?" }),
    ).toHaveAttribute("href", `/forgot-password${query}`);
    await user.click(register);
    expect(
      within(await screen.findByText(/Already have an account/)).getByRole(
        "link",
        { name: "Sign in" },
      ),
    ).toHaveAttribute("href", `/login${query}`);
  },
);

it.each([
  ["/watchlist", "?next=%2Fwatchlist"],
  ["//elsewhere.example", ""],
  ["/forgot-password", ""],
])(
  "keeps a safe return page after registration from %s",
  async (next, query) => {
    const registration = {
      message:
        "Registration successful. Please check your email to verify your account.",
      user_id: profile.id,
      email: "new-viewer@example.com",
      email_sent: true,
    } satisfies components["schemas"]["RegisterResponseSchema"];
    server.use(
      http.post(`${apiBaseUrl}/register/`, () =>
        HttpResponse.json(registration, { status: 201 }),
      ),
    );
    const user = userEvent.setup();
    startAt(`/register?next=${encodeURIComponent(next)}`);
    await user.type(
      await screen.findByLabelText("Email address"),
      registration.email,
    );
    await user.type(
      screen.getByLabelText("CineXplorer username"),
      "new-viewer",
    );
    await user.type(screen.getByLabelText("Password"), "Fresh-pass-42");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(/Account created!/)).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe(
      `/login${query}`,
    );
  },
);

it.each([
  ["/watchlist", "?next=%2Fwatchlist"],
  ["//elsewhere.example", ""],
  ["/login", ""],
])(
  "carries only a safe return page through password recovery from %s",
  async (next, query) => {
    server.use(
      http.post(`${siteOrigin}/_allauth/browser/v1/auth/password/request`, () =>
        HttpResponse.json({ status: 200 }),
      ),
    );
    const user = userEvent.setup();
    startAt(`/forgot-password?next=${encodeURIComponent(next)}`);
    const reset = await screen.findByRole("button", {
      name: "Send reset link",
    });
    expect(
      within(screen.getByText(/Remember your password/)).getByRole("link", {
        name: "Sign in",
      }),
    ).toHaveAttribute("href", `/login${query}`);
    await user.type(
      screen.getByRole("textbox", { name: "Email address" }),
      "viewer@example.com",
    );
    await user.click(reset);
    expect(
      await screen.findByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", `/login${query}`);
  },
);

it("renders the watchlist on its own address", async () => {
  setAuthTokens(token());
  startAt("/watchlist");
  expect(
    await screen.findByRole("heading", { level: 1, name: "Watchlist" }),
  ).toBeVisible();
  expect(new URL(document.URL).pathname).toBe("/watchlist");
});

it("renders History on its own address with one page heading", async () => {
  setAuthTokens(token());
  startAt("/history");
  expect(
    await screen.findByRole("heading", { level: 1, name: "History" }),
  ).toBeVisible();
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(new URL(document.URL).pathname).toBe("/history");
});

it.each(["/library/anything", "/library/history", "/profile", "/settings"])(
  "shows Not Found at %s",
  async (path) => {
    setAuthTokens(token());
    startAt(path);
    expect(
      await screen.findByRole("heading", { name: /not found/i }),
    ).toBeVisible();
  },
);

it.each(["/library", "/library?liked=true&sort=title"])(
  "renders the Library heading without Library navigation at %s",
  async (path) => {
    setAuthTokens(token());
    startAt(path);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Library" }),
    ).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.queryByRole("navigation", { name: "Library" }),
    ).not.toBeInTheDocument();
  },
);

it.each([
  ["/privacy", "Privacy", "CineXplorer Privacy Policy"],
  ["/terms", "Terms", "CineXplorer Terms of Service"],
])(
  "keeps the footer destination %s open when provider sign-in finishes",
  async (path, label, title) => {
    const user = userEvent.setup();
    sessionStorage.setItem("oauth_start_time", String(Date.now()));
    const response = startPendingProviderReturn();

    try {
      const footer = await screen.findByRole("contentinfo");
      await user.click(within(footer).getByRole("link", { name: label }));
      expect(
        await screen.findByRole("heading", { level: 1, name: title }),
      ).toBeVisible();
    } finally {
      response.release();
    }

    expect(
      await screen.findByRole("button", { name: profile.username }),
    ).toBeVisible();
    expect(window.location.pathname).toBe(path);
    expect(
      screen.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
  },
);

it.each([
  ["/privacy", "Privacy", "CineXplorer Privacy Policy"],
  ["/terms", "Terms", "CineXplorer Terms of Service"],
])(
  "keeps the browser at %s when provider sign-in finishes before the route commits",
  async (path, label, title) => {
    const response = startPendingProviderReturn();

    try {
      const footer = await screen.findByRole("contentinfo");
      expect(within(footer).getByRole("link", { name: label })).toHaveAttribute(
        "href",
        path,
      );
      // advance browser history and let the provider reply before the router sees it
      window.history.pushState(window.history.state, "", path);
    } finally {
      response.release();
    }

    expect(
      await screen.findByRole("button", { name: profile.username }),
    ).toBeVisible();
    expect(window.location.pathname).toBe(path);

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: title,
      }),
    ).toBeVisible();
  },
);

it("serves Home's pitch at the root route", async () => {
  homeHandlers();
  startAt("/");
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Track what you watch. Find what's next.",
    }),
  ).toBeVisible();
});

it("opens the privacy policy in the app layout while signed out", async () => {
  startAt("/privacy");

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "CineXplorer Privacy Policy",
    }),
  ).toBeVisible();
  expect(screen.getByRole("banner")).toBeVisible();
  expect(screen.getByRole("contentinfo")).toBeVisible();
  expect(new URL(document.URL).pathname).toBe("/privacy");
});

it("opens the terms while signed out and follows its privacy link", async () => {
  const user = userEvent.setup();
  startAt("/terms");

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "CineXplorer Terms of Service",
    }),
  ).toBeVisible();
  expect(new URL(document.URL).pathname).toBe("/terms");
  await user.click(
    within(screen.getByRole("main")).getByRole("link", {
      name: "Privacy Policy",
    }),
  );
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "CineXplorer Privacy Policy",
    }),
  ).toBeVisible();
  expect(new URL(document.URL).pathname).toBe("/privacy");
});

it.each([
  ["/privacy", "CineXplorer Privacy Policy"],
  ["/Terms/", "CineXplorer Terms of Service"],
])(
  "keeps the legal page at %s open with an OAuth error query",
  async (path, title) => {
    const address = `${path}?error=oauth`;
    startAt(address);

    expect(
      await screen.findByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe(address);
  },
);

it.each(authSearchJourneys)(
  "replaces the bar from $path after choosing $row",
  async ({ path, authField, row, title, address }) => {
    mockAuthSearch();
    const user = userEvent.setup();
    startAt(path);
    await screen.findByRole("textbox", { name: authField });
    const field = { name: "Search films" };
    const original = await screen.findByRole("combobox", field);
    await user.type(original, "al");
    const list = await screen.findByRole("listbox");
    expect(original).toHaveFocus();
    await user.click(within(list).getByRole("option", { name: row }));
    expect(
      await screen.findByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe(address);
    expect(original).not.toBeInTheDocument();
    const replacement = screen.getByRole("combobox", field);
    expect(replacement).toHaveValue("");
    expect(replacement).not.toHaveFocus();
  },
);

it.each([
  ["/featured", "/", "Track what you watch. Find what's next."],
  ["/search?query=%20", "/", "Track what you watch. Find what's next."],
  ["/watchlist", "/login?next=%2Fwatchlist", "Sign in"],
])("holds the main area as %s redirects", async (from, to, title) => {
  homeHandlers();
  const replaceState = window.history.replaceState.bind(window.history);
  let areaHeight: string | undefined;
  vi.spyOn(window.history, "replaceState").mockImplementation(
    (data, unused, url) => {
      if (url === to) {
        const main = screen.getByRole("main");
        // the redirect moves in an effect, so read the committed area before the address changes
        // eslint-disable-next-line testing-library/no-node-access
        const area = main.querySelector(":scope div:empty");
        if (area) areaHeight = getComputedStyle(area).minHeight;
      }
      replaceState(data, unused, url);
    },
  );
  startAt(from);
  expect(
    await screen.findByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  expect(areaHeight).toBe(`${window.innerHeight}px`);
});
