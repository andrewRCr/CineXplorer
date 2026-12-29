import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw/http";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  openLink,
  setupAppTest,
  signInField,
  startAt,
} from "@tests/helpers/app-test";
import { demoToken, profile, token } from "@tests/helpers/auth";
import { render } from "@tests/helpers/test-renderer";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { homeHandlers } from "@/pages/home/__tests__/homeFixtures";

setupAppTest();

describe("Login email links", () => {
  const home = { level: 2, name: "Popular in theaters" };

  function startSignedInAt(path: string) {
    homeHandlers();
    setAuthTokens(token());
    startAt(path);
  }

  async function submitReset(
    user: ReturnType<typeof userEvent.setup>,
    password = "Fresh-pass-42",
  ) {
    const dialog = within(
      await screen.findByRole("dialog", { name: "Set new password" }),
    );
    await user.type(dialog.getByLabelText("New password"), password);
    await user.type(dialog.getByLabelText("Confirm password"), password);
    await user.click(dialog.getByRole("button", { name: "Reset password" }));
    return dialog;
  }

  it.each([
    ["verify", "Verify your email"],
    ["reset", "Set new password"],
  ])(
    "keeps a signed-in visitor on a %s link until Cancel",
    async (action, name) => {
      const path = `/login?${action}=fixture-email-key`;
      startSignedInAt(path);

      const dialog = await screen.findByRole("dialog", { name });
      expect(dialog).toBeVisible();
      expect(window.location.pathname + window.location.search).toBe(path);
      await userEvent
        .setup()
        .click(within(dialog).getByRole("button", { name: "Cancel" }));
      expect(await screen.findByRole("heading", home)).toBeVisible();
      expect(window.location.pathname + window.location.search).toBe("/");
    },
  );

  it.each(["verify", "reset"])(
    "returns a signed-in visitor to the requested page when %s is empty",
    async (action) => {
      startSignedInAt(`/login?${action}=&next=%2Fwatchlist`);

      expect(
        await screen.findByRole("heading", { level: 1, name: "Watchlist" }),
      ).toBeVisible();
      expect(window.location.pathname).toBe("/watchlist");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    },
  );

  it("shows the verification toast and waits for the success dialog before going Home", async () => {
    server.use(
      http.post(`${apiBaseUrl}/verify-email/`, () =>
        HttpResponse.json({
          message: "Verification complete",
          email: profile.email,
        }),
      ),
    );
    startSignedInAt("/login?verify=fixture-email-key");
    await userEvent
      .setup()
      .click(
        await screen.findByRole("button", { name: "Complete verification" }),
      );

    await waitFor(() =>
      expect(screen.getByText("Email verified.")).toBeVisible(),
    );
    const dialog = screen.getByRole("dialog", { name: "Verify your email" });
    expect(within(dialog).getByText("Verification complete")).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe("/login");
    expect(
      screen.queryByText("Email verified. You can now sign in."),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", home, { timeout: 3000 }),
    ).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe("/");
    expect(screen.getByText("Email verified.")).toBeVisible();
  });

  describe("in a demo", () => {
    const next = "Email verified. Sign out of the demo to sign in.";

    function openVerification(answer: Promise<void> = Promise.resolve()) {
      server.use(
        http.get(`${apiBaseUrl}/profile/`, () =>
          HttpResponse.json({
            ...profile,
            demo_ends_at: "2030-01-02T10:30:00Z",
          }),
        ),
        http.post(`${apiBaseUrl}/verify-email/`, async () => {
          await answer;
          return HttpResponse.json({
            message: "Verification complete",
            email: "viewer@example.com",
          });
        }),
      );
      homeHandlers();
      setAuthTokens(demoToken());
      startAt("/login?verify=fixture-email-key");
    }

    it("says after a verification that signing in takes leaving the demo", async () => {
      openVerification();
      await userEvent
        .setup()
        .click(
          await screen.findByRole("button", { name: "Complete verification" }),
        );

      await waitFor(() => expect(screen.getByText(next)).toBeVisible());
      expect(
        await screen.findByRole("heading", home, { timeout: 3000 }),
      ).toBeVisible();
      expect(window.location.pathname).toBe("/");
      expect(screen.getByText(next)).toBeVisible();
    });

    it("says it on a legal page too, to a visitor who went there meanwhile", async () => {
      const answer = gate();
      openVerification(answer.wait);
      await userEvent
        .setup()
        .click(
          await screen.findByRole("button", { name: "Complete verification" }),
        );
      openLink("/privacy");
      await screen.findByRole("heading", {
        level: 1,
        name: "CineXplorer Privacy Policy",
      });
      answer.release();

      await waitFor(() => expect(screen.getByText(next)).toBeVisible());
      expect(window.location.pathname).toBe("/privacy");
    });
  });

  it("keeps the reset form for another try when the new password is refused", async () => {
    const passwords: unknown[] = [];
    server.use(
      http.post(
        `${siteOrigin}/_allauth/browser/v1/auth/password/reset`,
        async ({ request }) => {
          passwords.push(await request.json());
          return passwords.length === 1
            ? HttpResponse.json(
                {
                  status: 400,
                  errors: [
                    {
                      message: "This password is too common.",
                      code: "password_too_common",
                      param: "password",
                    },
                    {
                      message: "This password is entirely numeric.",
                      code: "password_entirely_numeric",
                      param: "password",
                    },
                  ],
                },
                { status: 400 },
              )
            : HttpResponse.json({}, { status: 401 });
        },
      ),
    );
    render(<LiveAnnouncer />);
    startSignedInAt("/login?reset=fixture-email-key");
    const user = userEvent.setup();
    const dialog = await submitReset(user, "12345678");

    const field = await dialog.findByLabelText("New password");
    await waitFor(() =>
      expect(field).toHaveAccessibleDescription(
        "This password is too common. This password is entirely numeric.",
      ),
    );
    expect(field).toHaveFocus();
    expect(field).toHaveValue("12345678");
    // the description arrives after focus does, so the app's live region reads the reasons out
    expect(
      await screen.findByText(
        "This password is too common. This password is entirely numeric.",
        { selector: "[role=status]" },
      ),
    ).toHaveAttribute("aria-live", "polite");
    expect(dialog.getByLabelText("Confirm password")).toHaveValue("12345678");
    expect(
      screen.getByRole("dialog", { name: "Set new password" }),
    ).toBeVisible();

    await user.clear(field);
    await user.clear(dialog.getByLabelText("Confirm password"));
    await submitReset(user);
    expect(
      await dialog.findByText("Password reset successfully!"),
    ).toBeVisible();
    expect(passwords).toEqual([
      { key: "fixture-email-key", password: "12345678" },
      { key: "fixture-email-key", password: "Fresh-pass-42" },
    ]);
  });

  it("ends the reset when its link can't be used", async () => {
    server.use(
      http.post(`${siteOrigin}/_allauth/browser/v1/auth/password/reset`, () =>
        HttpResponse.json(
          {
            status: 400,
            errors: [
              {
                message: "The password reset token was invalid.",
                code: "invalid_password_reset",
                param: "key",
              },
            ],
          },
          { status: 400 },
        ),
      ),
    );
    startSignedInAt("/login?reset=fixture-email-key");
    await submitReset(userEvent.setup());

    const failed = within(
      await screen.findByRole("dialog", { name: "Reset failed" }),
    );
    expect(
      failed.getByText("The password reset token was invalid."),
    ).toBeVisible();
    expect(failed.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("shows the reset toast and waits for the success dialog before going Home", async () => {
    server.use(
      http.post(`${siteOrigin}/_allauth/browser/v1/auth/password/reset`, () =>
        HttpResponse.json({}, { status: 401 }),
      ),
    );
    startSignedInAt("/login?reset=fixture-email-key");
    const dialog = await submitReset(userEvent.setup());

    await waitFor(() =>
      expect(screen.getByText("Password reset.")).toBeVisible(),
    );
    expect(dialog.getByText("Password reset successfully!")).toBeVisible();
    expect(
      dialog.queryByText("You can now sign in with your new password."),
    ).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
    expect(
      screen.queryByText(
        "Password reset. You can now sign in with your new password.",
      ),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", home, { timeout: 3000 }),
    ).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe("/");
    expect(screen.getByText("Password reset.")).toBeVisible();
  });

  it("shows the auto-sign-in toast without leaving the page opened during a reset", async () => {
    const response = gate();
    const received = gate();
    homeHandlers();
    server.use(
      http.post(
        `${siteOrigin}/_allauth/browser/v1/auth/password/reset`,
        async () => {
          received.release();
          await response.wait;
          return HttpResponse.json({
            meta: { is_authenticated: true },
            data: { user: profile },
          });
        },
      ),
    );
    const user = userEvent.setup();
    startAt("/login?reset=fixture-email-key");
    try {
      await submitReset(user);
      await received.wait;
      await user.keyboard("{Escape}");
      await user.click(
        await screen.findByRole("link", { name: "Create account" }),
      );
      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Create an account",
        }),
      ).toBeVisible();
    } finally {
      response.release();
    }

    await waitFor(
      () => expect(screen.getByText("You are now signed in.")).toBeVisible(),
      { timeout: 3000 },
    );
    expect(screen.getByText("Password reset successfully!")).toBeVisible();
    expect(window.location.pathname).toBe("/register");
  });

  it("goes Home after dismissing a reset that signed the visitor in", async () => {
    homeHandlers();
    server.use(
      http.post(`${siteOrigin}/_allauth/browser/v1/auth/password/reset`, () =>
        HttpResponse.json({ meta: { is_authenticated: true } }),
      ),
    );
    const user = userEvent.setup();
    startAt("/login?reset=fixture-email-key&next=%2Fwatchlist");
    const dialog = await submitReset(user);
    await dialog.findByText("Password reset successfully!");
    await user.keyboard("{Escape}");

    expect(
      await screen.findByRole("heading", home, { timeout: 3000 }),
    ).toBeVisible();
    expect(window.location.pathname).toBe("/");
  });

  it("keeps the browser address when it changes before the verification success dialog closes", async () => {
    server.use(
      http.post(`${apiBaseUrl}/verify-email/`, () =>
        HttpResponse.json({
          message: "Verification complete",
          email: profile.email,
        }),
      ),
    );
    startSignedInAt("/login?verify=fixture-email-key");
    await userEvent
      .setup()
      .click(
        await screen.findByRole("button", { name: "Complete verification" }),
      );
    expect(await screen.findByText("Verification complete")).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe("/login");

    window.history.pushState(window.history.state, "", "/watchlist");
    await waitFor(
      () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    expect(window.location.pathname).toBe("/watchlist");
  });

  it("keeps a signed-in visitor on a verification error until Close", async () => {
    server.use(
      http.post(`${apiBaseUrl}/verify-email/`, () =>
        HttpResponse.json({ error: "The link expired." }, { status: 400 }),
      ),
    );
    startSignedInAt("/login?verify=expired-email-key");
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Complete verification" }),
    );

    const dialog = within(
      await screen.findByRole("dialog", { name: "Verification failed" }),
    );
    expect(dialog.getByText("The link expired.")).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe("/login");
    await user.click(dialog.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", home)).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe("/");
  });

  it.each([
    ["verify", "Verify your email"],
    ["reset", "Set new password"],
  ])(
    "opens a %s link in the already-mounted Login page",
    async (action, name) => {
      startAt("/login");
      await screen.findByRole("textbox", signInField);
      openLink(`/login?${action}=new-email-key`);

      expect(await screen.findByRole("dialog", { name })).toBeVisible();
    },
  );

  it("opens a second verification link after completing the first", async () => {
    server.use(
      http.post(`${apiBaseUrl}/verify-email/`, async ({ request }) => {
        const body: unknown = await request.json();
        if (
          body &&
          typeof body === "object" &&
          "key" in body &&
          body.key === "second-key"
        ) {
          return HttpResponse.json({
            message: "Second address verified",
            email: "second@example.com",
          });
        }
        return HttpResponse.json({
          message: "First address verified",
          email: "first@example.com",
        });
      }),
    );
    const user = userEvent.setup();
    startAt("/login?verify=first-key");
    await user.click(
      await screen.findByRole("button", { name: "Complete verification" }),
    );
    expect(await screen.findByText("First address verified")).toBeVisible();
    expect(
      await screen.findByRole("textbox", signInField, { timeout: 3000 }),
    ).toHaveValue("first@example.com");
    openLink("/login?verify=second-key");

    await user.click(
      await screen.findByRole("button", { name: "Complete verification" }),
    );
    expect(await screen.findByText("Second address verified")).toBeVisible();
  });

  it("replaces verification with reset and starts fresh for a different reset key", async () => {
    const user = userEvent.setup();
    startAt("/login?verify=first-key");
    await screen.findByRole("dialog", { name: "Verify your email" });
    openLink("/login?reset=first-reset-key");
    const first = within(
      await screen.findByRole("dialog", { name: "Set new password" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Verify your email" }),
      ).not.toBeInTheDocument(),
    );
    await user.type(first.getByLabelText("New password"), "short");
    await user.click(first.getByRole("button", { name: "Reset password" }));
    expect(
      first.getByText("Password must be at least 8 characters"),
    ).toBeVisible();

    openLink("/login?reset=second-reset-key");
    const second = within(
      await screen.findByRole("dialog", { name: "Set new password" }),
    );
    expect(second.getByLabelText("New password")).toHaveValue("");
    expect(
      second.queryByText("Password must be at least 8 characters"),
    ).not.toBeInTheDocument();
  });
});
