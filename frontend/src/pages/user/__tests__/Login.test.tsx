import { settleToastSubscriptions } from "@tests/helpers/toast";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { render as renderWithoutRouter } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import {
  authHandlers,
  clearBrowserAuth,
  demoToken,
  profile,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { server } from "@tests/mocks/server";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { signOutChannel } from "@/hooks/auth/useSharedSignOut";
import {
  PriorityToaster,
  Toaster,
  priorityToaster,
  toaster,
} from "@/components/core/chakra/toaster";
import logger from "@/services/logger";
import { gate } from "@tests/helpers/web-locks";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { HomeHero } from "@/pages/home/HomeHero";
import Login from "../Login";

const originalConfig = logger.getEnvironmentInfo().config;
const failureMessage =
  "We couldn't send the email. Please try again in a few minutes.";
const sent = "Verification email sent. Check your inbox for the link.";
const signedOut = "You've been signed out.";
const demoBusy = "The demo is busy. Try again later.";
beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  logger.updateConfig({ enableConsole: false, enableBackendReporting: false });
  server.use(
    http.post(`${apiBaseUrl}/token/`, () =>
      HttpResponse.json(
        {
          error: "Please verify your email before signing in.",
          code: "email_not_verified",
          resend_token: "x".repeat(64),
        },
        { status: 403 },
      ),
    ),
  );
});
afterEach(() => {
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
  clearBrowserAuth();
  logger.clearLogs();
  logger.updateConfig(originalConfig);
});

/**
 * asserts the card shows the notice and screen readers hear it through the app's live region (the one status region
 * holding it), with no priority toast alongside
 */
function expectNotice(text: string) {
  const regions = screen
    .getAllByRole("status")
    .filter((region) => within(region).queryByText(text));
  expect(regions).toHaveLength(1);
  // one copy in the card, one in the live region
  expect(screen.getAllByText(text)).toHaveLength(2);
  expect(priorityToaster.getVisibleToasts()).toHaveLength(0);
}

/** asserts the card shows the error as its one alert, with no priority toast alongside */
function expectErrorInCard(text: string) {
  expect(screen.getByRole("alert")).toHaveTextContent(text);
  expect(priorityToaster.getVisibleToasts()).toHaveLength(0);
}

describe("resending from an unverified sign-in", () => {
  it("asks to sign in again when the resend link has expired", async () => {
    const expired =
      "This resend link has expired. Sign in again to get a new one.";
    server.use(
      http.post(`${apiBaseUrl}/resend-verification/`, () =>
        HttpResponse.json({ detail: expired }, { status: 400 }),
      ),
    );
    const user = userEvent.setup();
    render(
      <>
        <AuthContextProvider>
          <Login />
        </AuthContextProvider>
        <Toaster />
        <PriorityToaster />
        <LiveAnnouncer />
      </>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Username or email address" }),
      "viewer",
    );
    await user.type(screen.getByLabelText("Password"), "testpass123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await user.click(
      await screen.findByRole("button", { name: "Resend verification" }),
    );
    expect(await screen.findByText(expired)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Resend verification" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(sent)).not.toBeInTheDocument();
  });

  it("points to the link sent at sign-up, since signing in sends none", async () => {
    server.use(
      http.post(`${apiBaseUrl}/token/`, () =>
        HttpResponse.json(
          {
            error: "Please verify your email before signing in.",
            email: "v***@example.com",
            resend_token: "x".repeat(64),
          },
          { status: 403 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(
      <>
        <AuthContextProvider>
          <Login />
        </AuthContextProvider>
        <PriorityToaster />
        <LiveAnnouncer />
      </>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Username or email address" }),
      "viewer",
    );
    await user.type(
      screen.getByLabelText("Password", { exact: true }),
      "Fresh-pass-42",
    );
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("button", { name: "Resend verification" });
    await waitFor(() =>
      expectNotice(
        "Verify your email address to sign in. Use the link we sent to v***@example.com when you signed up, or get a new one below.",
      ),
    );
  });

  it("reports a sent email in the verification notice", async () => {
    server.use(
      http.post(`${apiBaseUrl}/resend-verification/`, () =>
        HttpResponse.json({ message: "Verification email sent" }),
      ),
    );
    const user = userEvent.setup();
    render(
      <>
        <AuthContextProvider>
          <Login />
        </AuthContextProvider>
        <Toaster />
        <PriorityToaster />
        <LiveAnnouncer />
      </>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Username or email address" }),
      "viewer",
    );
    await user.type(screen.getByLabelText("Password"), "testpass123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await user.click(
      await screen.findByRole("button", { name: "Resend verification" }),
    );
    await waitFor(() => expectNotice(sent));
    expect(
      screen.getByRole("button", { name: "Resend verification" }),
    ).toBeVisible();
  });

  it.each([503, 429, 500, "network"] as const)(
    "reports a failed resend in the verification notice for %s",
    async (outcome) => {
      server.use(
        http.post(`${apiBaseUrl}/resend-verification/`, () =>
          outcome === "network"
            ? HttpResponse.error()
            : HttpResponse.json(
                { detail: failureMessage },
                { status: outcome },
              ),
        ),
      );
      const user = userEvent.setup();
      render(
        <>
          <AuthContextProvider>
            <Login />
          </AuthContextProvider>
          <Toaster />
          <PriorityToaster />
          <LiveAnnouncer />
        </>,
      );
      await user.type(
        screen.getByRole("textbox", { name: "Username or email address" }),
        "viewer",
      );
      await user.type(screen.getByLabelText("Password"), "testpass123");
      await user.click(screen.getByRole("button", { name: "Sign in" }));
      await user.click(
        await screen.findByRole("button", { name: "Resend verification" }),
      );
      const expected =
        outcome === 503
          ? failureMessage
          : outcome === 429
            ? "Too many requests. Please wait a moment before trying again."
            : "Failed to send the email. Please try again later.";
      await waitFor(() => expectNotice(expected));
      expect(
        screen.getByRole("button", { name: "Resend verification" }),
      ).toBeVisible();
      if (outcome !== 503)
        expect(screen.queryByText(failureMessage)).not.toBeInTheDocument();
      else
        expect(
          screen.queryByText("Something went wrong."),
        ).not.toBeInTheDocument();
    },
  );

  it("shows each resend attempt, even one that ends like the last", async () => {
    const held = [gate(), gate()];
    let attempt = 0;
    server.use(
      http.post(`${apiBaseUrl}/resend-verification/`, async () => {
        await held[attempt++]?.wait;
        return HttpResponse.json({ detail: "Slow down" }, { status: 429 });
      }),
    );
    const sending = "Sending a new verification email...";
    const limited =
      "Too many requests. Please wait a moment before trying again.";
    const user = userEvent.setup();
    render(
      <>
        <AuthContextProvider>
          <Login />
        </AuthContextProvider>
        <PriorityToaster />
        <LiveAnnouncer />
      </>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Username or email address" }),
      "viewer",
    );
    await user.type(screen.getByLabelText("Password"), "testpass123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    for (const gateFor of held) {
      await user.click(
        await screen.findByRole("button", { name: "Resend verification" }),
      );
      await waitFor(() => expectNotice(sending));
      gateFor.release();
      await waitFor(() => expectNotice(limited));
    }
    expect(attempt).toBe(2);
  });

  it("drops a resend result once its alert is dismissed", async () => {
    const held = gate();
    server.use(
      http.post(`${apiBaseUrl}/resend-verification/`, async () => {
        await held.wait;
        return HttpResponse.json({ message: "Verification email sent" });
      }),
    );
    const user = userEvent.setup();
    render(
      <>
        <AuthContextProvider>
          <Login />
        </AuthContextProvider>
        <PriorityToaster />
        <LiveAnnouncer />
      </>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Username or email address" }),
      "viewer",
    );
    await user.type(screen.getByLabelText("Password"), "testpass123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await user.click(
      await screen.findByRole("button", { name: "Resend verification" }),
    );
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(
      screen.queryByRole("button", { name: "Resend verification" }),
    ).not.toBeInTheDocument();
    held.release();
    await expect(
      screen.findByText(sent, {}, { timeout: 500 }),
    ).rejects.toThrow();
  });
});

describe("signing in with a password", () => {
  it("shows its progress on the button alone, and a repeated refusal afresh", async () => {
    let held = gate();
    server.use(
      http.post(`${apiBaseUrl}/token/`, async () => {
        await held.wait;
        return HttpResponse.json(
          { error: "Invalid username or password." },
          { status: 401 },
        );
      }),
    );
    const user = userEvent.setup();
    render(
      <>
        <AuthContextProvider>
          <Login />
        </AuthContextProvider>
        <Toaster />
        <PriorityToaster />
        <LiveAnnouncer />
      </>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Username or email address" }),
      "viewer",
    );
    await user.type(screen.getByLabelText("Password"), "wrongpass1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Signing in..." }),
      ).toBeVisible(),
    );
    expect(screen.getAllByText("Signing in...")).toHaveLength(1);
    expect(priorityToaster.getVisibleToasts()).toHaveLength(0);
    held.release();
    await waitFor(() => expectErrorInCard("Invalid username or password."));

    held = gate();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
    held.release();
    await waitFor(() => expectErrorInCard("Invalid username or password."));
  });
});

describe("notices the sign-in page opens with", () => {
  function renderLoginWith(
    entry: string | { pathname: string; state: unknown },
  ) {
    return renderWithoutRouter(
      <TestProviders>
        <MemoryRouter initialEntries={[entry]}>
          <AuthContextProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<h1>Home after sign-in</h1>} />
            </Routes>
            <PriorityToaster />
            <LiveAnnouncer />
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>,
    );
  }

  it("shows a new account's next step in the card", async () => {
    const created =
      "Account created! Check your email to verify your account before signing in.";
    renderLoginWith({
      pathname: "/login",
      state: { registrationSuccess: true, message: created },
    });
    // the card shows it at once; the live region, new with the page, waits until screen readers track it
    await screen.findByText(created);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await waitFor(() => expectNotice(created));
  });

  it("shows an expired session in the card", async () => {
    window.history.replaceState({}, "", "/login?session_expired=true");
    renderLoginWith("/login?session_expired=true");
    const expired = "Session expired. Please sign in again.";
    // the card shows it at once; the live region, new with the page, waits until screen readers track it
    await screen.findByText(expired);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await waitFor(() => expectNotice(expired));
  });

  it("keeps a notice when focus leaves an empty field", async () => {
    const expired = "Session expired. Please sign in again.";
    window.history.replaceState({}, "", "/login?session_expired=true");
    renderLoginWith("/login?session_expired=true");
    await waitFor(() => expectNotice(expired));
    expect(
      screen.getByRole("textbox", { name: "Username or email address" }),
    ).toHaveFocus();
    const user = userEvent.setup();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Dismiss" })).toHaveFocus();
    expectNotice(expired);
  });

  it("keeps the verification key out of a failed verification report", async () => {
    const key = "fixture-verification-key";
    const page = `/login?verify=${key}#fixture-fragment`;
    const reports: string[] = [];
    const originalHref = window.location.href;
    server.use(
      http.post(`${apiBaseUrl}/verify-email/`, async ({ request }) => {
        expect(await request.json()).toEqual({ key });
        return HttpResponse.json(
          { error: "The link expired." },
          { status: 400 },
        );
      }),
      http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
        reports.push(await request.text());
        return HttpResponse.json({ success: true }, { status: 201 });
      }),
    );
    logger.updateConfig({ enableBackendReporting: true });
    window.location.href = `http://localhost:3000${page}`;

    try {
      renderLoginWith(page);
      await userEvent
        .setup()
        .click(
          await screen.findByRole("button", { name: "Complete verification" }),
        );
      await waitFor(() => expect(reports).toHaveLength(1));
      const report = reports[0] ?? "";
      const payload: unknown = JSON.parse(report);
      expect(payload).toMatchObject({
        message: "Email verification error:",
        data: { status: 400 },
      });
      expect(report.includes(key)).toBe(false);
      expect(report.includes("fixture-fragment")).toBe(false);
      expect(payload).toMatchObject({
        url: "http://localhost:3000/login",
      });
    } finally {
      window.location.href = originalHref;
    }
  });

  it("shows a verified email in the card", async () => {
    server.use(
      http.post(`${apiBaseUrl}/verify-email/`, () =>
        HttpResponse.json({
          message: "Email verified",
          email: "viewer@example.com",
        }),
      ),
    );
    window.history.replaceState({}, "", "/login?verify=verify-key");
    renderLoginWith("/login?verify=verify-key");
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Complete verification" }),
    );
    // heard while the dialog still shows its success: the live region sits outside the dialog's page hiding
    const verified = "Email verified. You can now sign in.";
    await waitFor(() => expectNotice(verified));
    expect(screen.getByRole("dialog")).toBeVisible();
    await waitFor(
      () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    expect(
      screen.getByRole("textbox", { name: "Username or email address" }),
    ).toHaveValue("viewer@example.com");
  });

  const reset = "Password reset. You can now sign in with your new password.";

  /** opens the reset dialog, submits a new password the server accepts without signing in, and returns the dialog */
  async function submitPasswordReset(user: ReturnType<typeof userEvent.setup>) {
    server.use(
      http.post(`${siteOrigin}/_allauth/browser/v1/auth/password/reset`, () =>
        HttpResponse.json({}, { status: 401 }),
      ),
    );
    window.history.replaceState({}, "", "/login?reset=reset-key");
    renderLoginWith("/login?reset=reset-key");
    const dialog = await screen.findByRole("dialog", {
      name: "Set new password",
    });
    const password = within(dialog).getByLabelText("New password");
    const confirm = within(dialog).getByLabelText("Confirm password");
    for (const field of [password, confirm])
      expect(field).toHaveAttribute("autocomplete", "new-password");
    await waitFor(() => expect(confirm).toBeVisible());
    await user.type(password, "Fresh-pass-42");
    await user.type(confirm, "Fresh-pass-42");
    await user.click(
      within(dialog).getByRole("button", { name: "Reset password" }),
    );
    return dialog;
  }

  it("shows a reset password in the card when it doesn't sign the visitor in", async () => {
    await submitPasswordReset(userEvent.setup());
    await waitFor(() => expectNotice(reset), { timeout: 4000 });
  });

  it("shows a reset password in the card after the dialog is dismissed early", async () => {
    const user = userEvent.setup();
    const dialog = await submitPasswordReset(user);
    await within(dialog).findByText("Password reset successfully!");
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expectNotice(reset), { timeout: 4000 });
  });
});

describe("returning to the requested page", () => {
  function CurrentPage() {
    const location = useLocation();
    return (
      <p>
        Now at {location.pathname}
        {location.search}
      </p>
    );
  }

  function renderLoginAt(entry: string) {
    return renderWithoutRouter(
      <TestProviders>
        <MemoryRouter initialEntries={[entry]}>
          <AuthContextProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="*" element={<CurrentPage />} />
            </Routes>
          </AuthContextProvider>
        </MemoryRouter>
        <Toaster />
        <PriorityToaster />
        <LiveAnnouncer />
      </TestProviders>,
    );
  }

  async function signInWithPassword() {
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
    await user.type(
      await screen.findByRole("textbox", { name: "Username or email address" }),
      "viewer",
    );
    await user.type(screen.getByLabelText("Password"), "testpass123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
  }

  it("returns there after a password sign-in", async () => {
    renderLoginAt("/login?next=%2Fwatchlist%3Fsort%3Dadded");
    await signInWithPassword();
    expect(
      await screen.findByText("Now at /watchlist?sort=added"),
    ).toBeVisible();
    expect(screen.queryByText(/Welcome back/)).not.toBeInTheDocument();
  });

  it("goes home after a password sign-in when the page is unsafe", async () => {
    renderLoginAt("/login?next=%2F%2Fevil.example");
    await signInWithPassword();
    expect(await screen.findByText("Now at /")).toBeVisible();
  });

  it("sends a visitor who is already signed in straight there", async () => {
    setAuthTokens(token());
    renderLoginAt("/login?next=%2Fwatchlist");
    expect(await screen.findByText("Now at /watchlist")).toBeVisible();
  });

  it("sends a signed-in visitor on when a provider sign-in left no start time", async () => {
    setAuthTokens(token());
    sessionStorage.setItem("oauth_in_progress", "google");
    renderLoginAt("/login?next=%2Fwatchlist");
    expect(await screen.findByText("Now at /watchlist")).toBeVisible();
  });

  it("asks the provider to come back to sign-in with the page", async () => {
    document.cookie = "csrftoken=django-csrf; path=/";
    let submitted: FormData | undefined;
    const submit = vi
      .spyOn(HTMLFormElement.prototype, "submit")
      .mockImplementation(function (this: HTMLFormElement) {
        submitted = new FormData(this);
        this.remove();
      });
    renderLoginAt("/login?next=%2Fwatchlist");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Google" }));
    await vi.waitFor(() => expect(submitted).toBeDefined());
    expect(submitted?.get("callback_url")).toBe(
      `${siteOrigin}/login?next=%2Fwatchlist`,
    );
    submit.mockRestore();
  });
});

describe("signed-out notice", () => {
  afterEach(() => vi.unstubAllGlobals());

  async function renderSignedOut(signedOutUrl = "/login?signed_out=true") {
    window.history.replaceState({}, "", signedOutUrl);
    const { href, pathname, search, hash } = new URL(document.URL);
    vi.stubGlobal("location", {
      ...window.location,
      href,
      pathname,
      search,
      hash,
    });
    const view = renderWithoutRouter(
      <TestProviders>
        <MemoryRouter initialEntries={[signedOutUrl]}>
          <AuthContextProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<h1>Home after sign-in</h1>} />
            </Routes>
            <PriorityToaster />
            <LiveAnnouncer />
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>,
    );
    await settleToastSubscriptions();
    return view;
  }
  it("shows the notice once the reloaded page knows nobody is signed in", async () => {
    const held = gate();
    const entered = gate();
    server.use(
      http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
        entered.release();
        await held.wait;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    await renderSignedOut();
    await entered.wait;
    // the notice region is on the page, empty, before the notice arrives, so screen readers announce the arrival
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    held.release();
    await waitFor(() => expectNotice(signedOut));
    expect(new URL(document.URL).search).toBe("");
  });
  it.each(["stored token", "provider session"])(
    "withholds the notice for a signed-in visitor (%s)",
    async (kind) => {
      const held = gate();
      const entered = gate();
      if (kind === "stored token") setAuthTokens(token());
      else
        server.use(
          http.get(
            `${siteOrigin}/_allauth/browser/v1/auth/session`,
            async () => {
              entered.release();
              await held.wait;
              return HttpResponse.json({
                meta: { is_authenticated: true },
                data: { user: profile },
              });
            },
          ),
        );
      await renderSignedOut();
      if (kind === "provider session") {
        await entered.wait;
        expect(screen.queryByText(signedOut)).not.toBeInTheDocument();
        held.release();
      }
      expect(
        await screen.findByRole("heading", { name: "Home after sign-in" }),
      ).toBeVisible();
      expect(screen.queryByText(signedOut)).not.toBeInTheDocument();
    },
  );

  describe("after a sign-out the server didn't confirm", () => {
    const failed =
      "We couldn't confirm you're signed out. Check your connection, then try again.";
    const sessionUrl = `${siteOrigin}/_allauth/browser/v1/auth/session`;

    it("says so, and signs out again on request", async () => {
      document.cookie = "csrftoken=django-csrf; path=/";
      const attempts = [503, 200].map((status) => ({ status, held: gate() }));
      let requests = 0;
      server.use(
        http.get(sessionUrl, () => HttpResponse.json({}, { status: 401 })),
        http.post(`${apiBaseUrl}/logout/`, async () => {
          const attempt = attempts[requests++];
          await attempt?.held.wait;
          return HttpResponse.json({}, { status: attempt?.status ?? 500 });
        }),
      );
      const user = userEvent.setup();
      await renderSignedOut("/login?signed_out=false");
      await waitFor(() => expectErrorInCard(failed));
      expect(screen.queryByText(signedOut)).not.toBeInTheDocument();
      expect(new URL(document.URL).search).toBe("");
      const { href } = window.location;
      const again = screen.getByRole("button", { name: "Try again" });

      await user.click(again);
      await waitFor(() => expectErrorInCard("Signing you out..."));
      // another press sends nothing more, and signing in waits for the answer
      expect(again).toHaveAttribute("aria-disabled", "true");
      await user.click(again);
      for (const name of ["Sign in", "Google", "GitHub"])
        expect(screen.getByRole("button", { name })).toBeDisabled();
      attempts[0]?.held.release();
      await waitFor(() => expectErrorInCard(failed));
      // the page stays, since it might not load without a connection
      expect(window.location.href).toBe(href);
      expect(again).toHaveFocus();
      expect(again).not.toHaveAttribute("aria-disabled");
      expect(toaster.getVisibleToasts()).toHaveLength(0);

      await user.click(again);
      attempts[1]?.held.release();
      await waitFor(() =>
        expect(window.location.href).toBe("/login?signed_out=true"),
      );
      expect(requests).toBe(2);
      // the next page may be slow to load, and Back may restore this one
      await waitFor(() => expectNotice(signedOut));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("leaves a dismissed alert closed when the repeat fails", async () => {
      document.cookie = "csrftoken=django-csrf; path=/";
      const held = gate();
      server.use(
        http.get(sessionUrl, () => HttpResponse.json({}, { status: 401 })),
        http.post(`${apiBaseUrl}/logout/`, async () => {
          await held.wait;
          return HttpResponse.json({}, { status: 503 });
        }),
      );
      const user = userEvent.setup();
      await renderSignedOut("/login?signed_out=false");
      await user.click(
        await screen.findByRole("button", { name: "Try again" }),
      );
      await user.click(screen.getByRole("button", { name: "Dismiss" }));
      held.release();
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled(),
      );
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("holds the demo until the repeat is answered", async () => {
      document.cookie = "csrftoken=django-csrf; path=/";
      const held = gate();
      let starts = 0;
      server.use(
        http.get(sessionUrl, () => HttpResponse.json({}, { status: 401 })),
        http.post(`${apiBaseUrl}/logout/`, async () => {
          await held.wait;
          return HttpResponse.json({}, { status: 503 });
        }),
        http.post(`${apiBaseUrl}/demo/`, () => {
          starts++;
          return HttpResponse.json({}, { status: 429 });
        }),
      );
      const user = userEvent.setup();
      await renderSignedOut("/login?signed_out=false");
      await user.click(
        await screen.findByRole("button", { name: "Try again" }),
      );
      const demo = screen.getByRole("button", { name: "Try the demo" });
      expect(demo).toHaveAttribute("aria-disabled", "true");
      await user.click(demo);
      held.release();
      await waitFor(() => expect(demo).not.toHaveAttribute("aria-disabled"));
      expectErrorInCard(failed);
      expect(starts).toBe(0);

      await user.click(demo);
      await waitFor(() => expectErrorInCard(demoBusy));
      expect(starts).toBe(1);
    });

    it("tells a visitor who is still signed in, as they leave this page", async () => {
      server.use(
        http.get(sessionUrl, () =>
          HttpResponse.json({
            meta: { is_authenticated: true },
            data: { user: profile },
          }),
        ),
      );
      await renderSignedOut("/login?signed_out=false");
      expect(
        await screen.findByRole("heading", { name: "Home after sign-in" }),
      ).toBeVisible();
      // apart, since only the first sentence is the notice's title
      expect(
        await screen.findByText("We couldn't sign you out."),
      ).toBeInTheDocument();
      expect(screen.getByText("You're still signed in.")).toBeInTheDocument();
    });
  });
});

describe("trying the demo", () => {
  const demo = {
    ...profile,
    username: "demo-user",
    demo_ends_at: "2030-01-02T10:30:00Z",
  };
  /** long enough for the page to send the visitor on, if it is going to */
  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
  /** each page the visitor has been on */
  let trail: string[];
  /** how many starts the server was asked for */
  let starts: number;

  beforeEach(() => {
    trail = [];
    starts = 0;
  });

  /** has the server answer a start once it is let go: with a demo, or with a refusal's status */
  function holdStart(refusal?: number) {
    const held = gate();
    server.use(
      http.post(`${apiBaseUrl}/demo/`, async () => {
        starts++;
        await held.wait;
        return refusal
          ? HttpResponse.json({}, { status: refusal })
          : HttpResponse.json({ access_token: demoToken(), user_id: demo.id });
      }),
      http.get(`${apiBaseUrl}/profile/`, () => HttpResponse.json(demo)),
    );
    return held;
  }

  function Visitor() {
    const auth = useAuthContext();
    const location = useLocation();
    // written as the page shows, so a test that has found the page finds it here too
    useLayoutEffect(() => {
      trail.push(`${location.pathname}${location.search}`);
    }, [location]);
    return <p>Shows {auth?.user?.username ?? auth?.status}</p>;
  }

  async function openSignIn(entry = "/login", home?: React.ReactNode) {
    renderWithoutRouter(
      <TestProviders>
        <MemoryRouter initialEntries={[entry]}>
          <AuthContextProvider>
            <Visitor />
            <Routes>
              <Route path="/login" element={<Login />} />
              {home && <Route path="/" element={home} />}
              <Route path="*" element={<h1>Another page</h1>} />
            </Routes>
          </AuthContextProvider>
        </MemoryRouter>
        <Toaster />
        <PriorityToaster />
        <LiveAnnouncer />
      </TestProviders>,
    );
    await screen.findByText("Shows anonymous");
    return screen.getByRole("button", { name: "Try the demo" });
  }

  it("is offered in a line under the way to create an account", async () => {
    const button = await openSignIn();
    const line = screen.getByText(/^Just looking\?/);
    expect(line).toHaveTextContent(/^Just looking\? Try the demo$/);
    expect(line).toContainElement(button);
    const account = screen.getByText(/^Don't have an account\?/);
    expect(account.compareDocumentPosition(line)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("holds the other ways to sign in while the demo is made", async () => {
    const held = holdStart(429);
    const user = userEvent.setup();
    const button = await openSignIn();
    const others = ["Sign in", "Google", "GitHub"].map((name) =>
      screen.getByRole("button", { name }),
    );
    for (const other of others) expect(other).toBeEnabled();

    await user.click(button);
    expect(button).toHaveAccessibleName("Making your demo…");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveFocus();
    for (const other of others) expect(other).toBeDisabled();
    await user.click(button);

    held.release();
    await waitFor(() => expect(button).toHaveAccessibleName("Try the demo"));
    for (const other of others) expect(other).toBeEnabled();
    expect(starts).toBe(1);
  });

  describe("on Home, with the visitor gone on to this page", () => {
    const signIn = "/login?next=%2F";
    const others = () =>
      ["Sign in", "Google", "GitHub"].map((name) =>
        screen.getByRole("button", { name }),
      );
    /** start on Home and follow its link here, with the start's answer still held */
    async function startOnHome(refusal?: number) {
      const held = holdStart(refusal);
      server.use(
        http.get(`${apiBaseUrl}/movies/featured`, () =>
          HttpResponse.json({}, { status: 404 }),
        ),
      );
      const user = userEvent.setup();
      await user.click(await openSignIn("/", <HomeHero />));
      await user.click(screen.getByRole("link", { name: "Sign in" }));
      await screen.findByRole("heading", { name: "Sign in" });
      return { user, answer: held.release };
    }

    it("holds the ways to sign in, which it would replace, until it is refused", async () => {
      const { user, answer } = await startOnHome(429);
      const button = screen.getByRole("button", { name: "Making your demo…" });
      expect(button).toHaveAttribute("aria-disabled", "true");
      for (const other of others()) expect(other).toBeDisabled();
      await user.click(button);

      answer();
      await waitFor(() => expect(button).toHaveAccessibleName("Try the demo"));
      expect(button).not.toHaveAttribute("aria-disabled");
      for (const other of others()) expect(other).toBeEnabled();
      expect(starts).toBe(1);
      expect(trail).toEqual(["/", signIn]);
    });

    it("sends them back to Home once the demo is theirs", async () => {
      const { answer } = await startOnHome();
      for (const other of others()) expect(other).toBeDisabled();
      answer();
      await screen.findByText("Shows demo-user");
      await waitFor(() => expect(trail).toEqual(["/", signIn, "/"]));
      expect(
        screen.queryByRole("button", { name: /^Making/ }),
      ).not.toBeInTheDocument();
    });
  });

  it("waits while a password sign-in is under way, which it would replace", async () => {
    holdStart(429).release();
    const signingIn = gate();
    server.use(
      http.post(`${apiBaseUrl}/token/`, async () => {
        await signingIn.wait;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    const user = userEvent.setup();
    const button = await openSignIn();
    await user.type(
      screen.getByLabelText("Username or email address"),
      "viewer",
    );
    await user.type(screen.getByLabelText("Password"), "Wrong-pass-42");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(button).toHaveAttribute("aria-disabled", "true"),
    );
    await user.click(button);
    signingIn.release();
    await waitFor(() => expect(button).not.toHaveAttribute("aria-disabled"));
    expect(starts).toBe(0);
  });

  it("says once, above the form, each time the demo can't start", async () => {
    const first = holdStart(429);
    const user = userEvent.setup();
    const button = await openSignIn();
    await user.click(button);
    first.release();
    await waitFor(() => expectErrorInCard(demoBusy));
    const heading = screen.getByRole("heading", { name: "Sign in" });
    expect(screen.getByRole("alert").compareDocumentPosition(heading)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(button).toHaveFocus();

    // a repeat that ends the same way is heard only if the earlier alert has gone
    const second = holdStart(429);
    await user.click(button);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    second.release();
    await waitFor(() => expectErrorInCard(demoBusy));
    expect(button).toHaveFocus();

    // the alert speaks for itself, so the live region, which waits before it speaks, stays empty
    await expect(
      waitFor(
        () => expect(screen.getByRole("status")).not.toBeEmptyDOMElement(),
        { timeout: 500 },
      ),
    ).rejects.toThrow();
    expect(screen.getAllByText(demoBusy)).toHaveLength(1);
    expect(toaster.getVisibleToasts()).toHaveLength(0);
    expect(screen.getByText("Shows anonymous")).toBeInTheDocument();
    expect(trail).toEqual(["/login"]);
  });

  it.each([
    {
      where: "the page asked for",
      entry: "/login?next=%2Fwatchlist%3Fsort%3Dadded",
      page: "/watchlist?sort=added",
    },
    { where: "Home when no page was asked for", entry: "/login", page: "/" },
  ])("goes on to $where", async ({ entry, page }) => {
    holdStart().release();
    const user = userEvent.setup();
    await user.click(await openSignIn(entry));
    await screen.findByRole("heading", { name: "Another page" });
    expect(screen.getByText("Shows demo-user")).toBeInTheDocument();
    expect(trail).toEqual([entry, page]);
  });

  it("sends nobody on until the start is answered", async () => {
    const held = holdStart(429);
    server.use(
      http.get(`${apiBaseUrl}/profile/`, () => HttpResponse.json(profile)),
    );
    const user = userEvent.setup();
    await user.click(await openSignIn("/login?next=%2Fwatchlist"));
    // someone signs in for every tab from another one, which has this page read its session again
    setAuthTokens(token());
    const otherTab = new BroadcastChannel(signOutChannel);
    otherTab.postMessage({ type: "settled" });
    await screen.findByText("Shows viewer");
    otherTab.close();
    await act(settle);
    expect(trail).toEqual(["/login?next=%2Fwatchlist"]);

    held.release();
    await screen.findByRole("heading", { name: "Another page" });
    expect(trail).toEqual(["/login?next=%2Fwatchlist", "/watchlist"]);
  });

  it.each([
    { link: "Create account", page: "/register?next=%2Fwatchlist" },
    { link: "Privacy Policy", page: "/privacy" },
  ])(
    "leaves a visitor who has gone on by $link where they are, in the demo",
    async ({ link, page }) => {
      const held = holdStart();
      const user = userEvent.setup();
      await user.click(await openSignIn("/login?next=%2Fwatchlist"));
      await user.click(screen.getByRole("link", { name: link }));
      await screen.findByRole("heading", { name: "Another page" });
      held.release();
      await screen.findByText("Shows demo-user");
      await act(settle);
      expect(trail).toEqual(["/login?next=%2Fwatchlist", page]);
    },
  );
});

describe("the sign-in page heading", () => {
  function renderSignIn() {
    return renderWithoutRouter(
      <TestProviders>
        <MemoryRouter initialEntries={["/login"]}>
          <AuthContextProvider>
            <Login />
          </AuthContextProvider>
        </MemoryRouter>
      </TestProviders>,
    );
  }

  it("shows one heading at the top of the form", async () => {
    renderSignIn();
    const username = await screen.findByRole<HTMLInputElement>("textbox", {
      name: "Username or email address",
    });
    const heading = screen.getByRole("heading", { level: 1, name: "Sign in" });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(getComputedStyle(heading).position).not.toBe("absolute");
    expect(username.form).toContainElement(heading);
    expect(heading.compareDocumentPosition(username)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("tells a password manager which account the form signs in to", async () => {
    renderSignIn();
    expect(
      await screen.findByRole("textbox", { name: "Username or email address" }),
    ).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password", { exact: true })).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
  });

  it.each(["google", "github"])(
    "shows no heading while completing %s sign-in",
    async (provider) => {
      const held = gate();
      server.use(
        http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
          await held.wait;
          return HttpResponse.json({ status: 401 }, { status: 401 });
        }),
      );
      sessionStorage.setItem("oauth_in_progress", provider);
      renderSignIn();
      expect(
        screen.getByText(
          `Signing in with ${provider === "google" ? "Google" : "GitHub"}...`,
        ),
      ).toBeVisible();
      expect(
        screen.queryByRole("heading", { level: 1 }),
      ).not.toBeInTheDocument();
      held.release();
      await screen.findByRole("textbox", { name: "Username or email address" });
    },
  );
});

it("shows the account creation notice after the sign-in provider buttons", () => {
  render(<Login />);

  const notice = screen.getByText(/^By creating an account, you agree to/);
  expect(notice).toHaveTextContent(
    /^By creating an account, you agree to the Terms of Service and acknowledge the Privacy Policy\.$/,
  );
  expect(
    screen.getByRole("link", { name: "Terms of Service" }),
  ).toHaveAttribute("href", "/terms");
  expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
    "href",
    "/privacy",
  );
  for (const name of ["Google", "GitHub"]) {
    const button = screen.getByRole("button", { name });
    expect(
      button.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  }
});
