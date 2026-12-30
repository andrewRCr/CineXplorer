import { afterEach, beforeEach, describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { siteOrigin } from "@/config/baseUrls";
import {
  PriorityToaster,
  Toaster,
  priorityToaster,
  toaster,
} from "@/components/core/chakra/toaster";
import ForgotPassword from "../ForgotPassword";

const failureMessage =
  "We couldn't send the email. Please try again in a few minutes.";
const noAnswer =
  "We couldn't send the email. Check your connection and try again.";
const tooMany = "Too many tries. Wait a minute, then try again.";
beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});
afterEach(() => {
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
  clearBrowserAuth();
});

describe("password-reset request outcomes", () => {
  async function request(outcome: number | "network", detail?: string) {
    server.use(
      http.post(
        `${siteOrigin}/_allauth/browser/v1/auth/password/request`,
        () =>
          outcome === "network"
            ? HttpResponse.error()
            : HttpResponse.json({ detail }, { status: outcome }),
      ),
    );
    const user = userEvent.setup();
    render(
      <>
        <ForgotPassword />
        <Toaster />
        <PriorityToaster />
      </>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Email address" }),
      "viewer@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
  }

  it.each([
    [503, failureMessage],
    [500, failureMessage],
    [502, failureMessage],
    [429, tooMany],
    ["network", noAnswer],
  ] as const)(
    "says in the form's card that no email was sent after %s",
    async (outcome, message) => {
      await request(outcome, "Internal server error");
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
      expect(screen.queryByText("Internal server error")).toBeNull();
      expect(priorityToaster.getVisibleToasts()).toHaveLength(0);
      expect(screen.queryByText("Something went wrong.")).toBeNull();
    },
  );

  it.each([200, 400, 401, 403])(
    "says to check the email after %s, which could tell whether an account exists",
    async (outcome) => {
      await request(outcome, "No such account.");
      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Check your email",
        }),
      ).toBeVisible();
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.queryByText("No such account.")).not.toBeInTheDocument();
    },
  );
});

it("gives the reset form one page heading and an email field a browser can fill", () => {
  render(<ForgotPassword />);
  expect(
    screen.getByRole("textbox", { name: "Email address" }),
  ).toHaveAttribute("autocomplete", "email");
  expect(
    screen.getByRole("heading", { level: 1, name: "Reset your password" }),
  ).toBeVisible();
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});

it("takes a failure away while it tries again, so the same one is announced again", async () => {
  let answer = () => {};
  let tries = 0;
  server.use(
    http.post(
      `${siteOrigin}/_allauth/browser/v1/auth/password/request`,
      async () => {
        if (++tries === 2)
          await new Promise<void>((resolve) => {
            answer = resolve;
          });
        return HttpResponse.error();
      },
    ),
  );
  const user = userEvent.setup();
  render(<ForgotPassword />);
  await user.type(
    screen.getByRole("textbox", { name: "Email address" }),
    "viewer@example.com{Enter}",
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(noAnswer);

  await user.click(screen.getByRole("button", { name: "Send reset link" }));
  await waitFor(() => expect(tries).toBe(2));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  answer();
  expect(await screen.findByRole("alert")).toHaveTextContent(noAnswer);
});

it("leads to an email address it can't use when the form is sent", async () => {
  const user = userEvent.setup();
  render(<ForgotPassword />);
  const email = screen.getByRole("textbox", { name: "Email address" });
  await user.type(email, "viewer@example");
  await user.click(screen.getByRole("button", { name: "Send reset link" }));
  await waitFor(() => expect(email).toHaveFocus());
  expect(email).toHaveAccessibleDescription("Invalid email address");
});

it("leaves a visitor where they are when an answer comes back to a form they've since changed", async () => {
  let answer: (() => void) | undefined;
  server.use(
    http.post(
      `${siteOrigin}/_allauth/browser/v1/auth/password/request`,
      async () => {
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json({}, { status: 503 });
      },
    ),
  );
  const user = userEvent.setup();
  render(<ForgotPassword />);
  const email = screen.getByRole("textbox", { name: "Email address" });
  await user.type(email, "viewer@example.com{Enter}");
  await user.clear(email);
  const signIn = screen.getByRole("link", { name: "Sign in" });
  act(() => signIn.focus());
  await waitFor(() => expect(email).toBeInvalid());
  await waitFor(() => expect(answer).toBeDefined());
  answer?.();
  expect(await screen.findByRole("alert")).toHaveTextContent(failureMessage);
  expect(signIn).toHaveFocus();
});

it("shows the site's notice when a request fails after its visitor has left the form", async () => {
  const held = gate();
  server.use(
    http.post(
      `${siteOrigin}/_allauth/browser/v1/auth/password/request`,
      async () => {
        await held.wait;
        return HttpResponse.json({}, { status: 503 });
      },
    ),
  );
  const user = userEvent.setup();
  const { rerender } = render(
    <>
      <ForgotPassword />
      <Toaster />
    </>,
  );
  await user.type(
    screen.getByRole("textbox", { name: "Email address" }),
    "viewer@example.com{Enter}",
  );
  rerender(<Toaster />);
  held.release();
  await waitFor(() =>
    expect(screen.getByText("Something went wrong.")).toBeVisible(),
  );
});
